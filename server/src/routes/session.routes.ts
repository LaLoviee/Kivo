import { Router, type RequestHandler } from 'express';
import multer from 'multer';
import mammoth from 'mammoth';
import { PDFParse } from 'pdf-parse';
import { z } from 'zod';
import { supabase } from '../config/supabase.js';
import {
  requireAvailableSessionQuota,
  requireInviteAuth,
} from '../middleware/inviteAuth.js';
import { encryptText, sanitizePii } from '../services/cryptoService.js';
import { AppError } from '../utils/errors.js';

const cvUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

const handleCvUpload: RequestHandler = (req, res, next) => {
  cvUpload.single('cv_file')(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new AppError(400, 'FILE_TOO_LARGE', 'Ukuran file CV maksimal 5 MB.'));
        return;
      }
      next(new AppError(400, 'UPLOAD_ERROR', 'Gagal mengunggah file CV.'));
      return;
    }
    if (err) {
      next(err);
      return;
    }
    next();
  });
};

export const sessionRouter = Router();

/**
 * POST /api/sessions/parse-cv
 * Mengekstrak teks dari file CV (.pdf, .docx, .txt, .md) dan menyamarkan PII.
 */
sessionRouter.post(
  '/parse-cv',
  requireInviteAuth,
  handleCvUpload,
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) {
        throw new AppError(400, 'VALIDATION_ERROR', 'File CV tidak ditemukan.');
      }

      const ext = file.originalname.toLowerCase().split('.').pop() ?? '';
      let rawText = '';

      if (ext === 'pdf' || file.mimetype === 'application/pdf') {
        const parser = new PDFParse({ data: file.buffer });
        try {
          const parsed = await parser.getText();
          rawText = parsed.text || '';
        } finally {
          await parser.destroy();
        }
      } else if (
        ext === 'docx' ||
        file.mimetype ===
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      ) {
        const parsed = await mammoth.extractRawText({ buffer: file.buffer });
        rawText = parsed.value || '';
      } else if (ext === 'txt' || ext === 'md' || file.mimetype.startsWith('text/')) {
        rawText = file.buffer.toString('utf8');
      } else {
        throw new AppError(
          400,
          'UNSUPPORTED_FILE',
          'Format file tidak didukung. Unggah PDF, DOCX, atau TXT.',
        );
      }

      const normalized = rawText.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (!normalized) {
        throw new AppError(
          400,
          'EMPTY_CV',
          'Teks tidak dapat dibaca dari file ini. Pastikan PDF bukan hasil scan gambar.',
        );
      }

      const clipped = normalized.slice(0, 10000);
      const cleanText = sanitizePii(clipped);

      res.status(200).json({
        fileName: file.originalname,
        charCount: cleanText.length,
        text: cleanText,
      });
    } catch (err) {
      next(err);
    }
  },
);

const createSessionSchema = z.object({
  interview_type: z.enum([
    'hr_behavioral',
    'technical',
    'case_study',
    'startup_pitching',
  ]),
  role_title: z
    .string()
    .trim()
    .min(2, 'Role minimal 2 karakter.')
    .max(120, 'Role maksimal 120 karakter.'),
  language: z.enum(['id', 'en']).default('id'),
  length_mode: z.enum(['short', 'standard']).default('short'),
  input_mode_initial: z.enum(['voice', 'text']).default('voice'),
  cv_text: z
    .string()
    .max(10000, 'Teks CV maksimal 10.000 karakter.')
    .optional()
    .default(''),
  jd_text: z
    .string()
    .max(10000, 'Teks JD/Ringkasan ide maksimal 10.000 karakter.')
    .optional()
    .default(''),
});

/**
 * POST /api/sessions
 * Membuat sesi wawancara baru (status: draft) beserta input CV/JD terenkripsi.
 */
sessionRouter.post(
  '/',
  requireInviteAuth,
  requireAvailableSessionQuota,
  async (req, res, next) => {
    try {
      const auth = req.auth!;
      const body = createSessionSchema.parse(req.body);

      // 1. Cek kill-switch global
      const { data: killSwitchSetting } = await supabase
        .from('system_settings')
        .select('value')
        .eq('key', 'kill_switch')
        .maybeSingle();

      const killSwitch = killSwitchSetting?.value as
        | { enabled?: boolean; reason?: string }
        | undefined;
      if (killSwitch?.enabled) {
        throw new AppError(
          503,
          'SERVICE_PAUSED',
          killSwitch.reason ||
            'Layanan sedang dijeda sementara karena batas kuota harian tercapai.',
        );
      }

      // 2. Pastikan consent sudah diberikan
      const { data: consents, error: consentErr } = await supabase
        .from('consent_logs')
        .select('consent_type, granted')
        .eq('participant_id', auth.participantId)
        .order('created_at', { ascending: false });

      if (consentErr) {
        throw new AppError(500, 'DB_ERROR', 'Gagal memeriksa status persetujuan.');
      }

      const consentMap = new Map<string, boolean>();
      for (const c of consents ?? []) {
        if (!consentMap.has(c.consent_type)) {
          consentMap.set(c.consent_type, c.granted);
        }
      }

      if (!consentMap.get('data_processing')) {
        throw new AppError(
          403,
          'CONSENT_REQUIRED',
          'Persetujuan pemrosesan data diperlukan sebelum memulai sesi.',
        );
      }

      if (body.input_mode_initial === 'voice' && !consentMap.get('audio_recording')) {
        throw new AppError(
          403,
          'AUDIO_CONSENT_REQUIRED',
          'Persetujuan perekaman suara diperlukan untuk mode mikrofon, atau gunakan mode teks.',
        );
      }

      // 3. Buat sesi baru di tabel interview_sessions
      const { data: session, error: sessionErr } = await supabase
        .from('interview_sessions')
        .insert({
          invite_code_id: auth.inviteCodeId,
          participant_id: auth.participantId,
          interview_type: body.interview_type,
          role_title: body.role_title,
          language: body.language,
          length_mode: body.length_mode,
          input_mode_initial: body.input_mode_initial,
          status: 'draft',
          quota_consumed: false,
        })
        .select(
          'id, interview_type, role_title, language, length_mode, input_mode_initial, status, created_at',
        )
        .single();

      if (sessionErr || !session) {
        throw new AppError(500, 'DB_ERROR', 'Gagal membuat sesi wawancara.');
      }

      // 4. Sanitasi PII & enkripsi AES-256-GCM untuk CV / JD jika diisi
      const cleanCv = body.cv_text.trim() ? sanitizePii(body.cv_text.trim()) : '';
      const cleanJd = body.jd_text.trim() ? sanitizePii(body.jd_text.trim()) : '';

      if (cleanCv.length > 0 || cleanJd.length > 0) {
        const { error: inputErr } = await supabase.from('session_inputs').insert({
          session_id: session.id,
          cv_text_enc: cleanCv ? encryptText(cleanCv) : null,
          jd_text_enc: cleanJd ? encryptText(cleanJd) : null,
          cv_char_count: cleanCv.length,
          jd_char_count: cleanJd.length,
        });

        if (inputErr) {
          // Rollback draft session agar tidak ada sesi yatim
          await supabase.from('interview_sessions').delete().eq('id', session.id);
          throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan dokumen CV/JD secara aman.');
        }
      }

      res.status(201).json({
        session: {
          id: session.id,
          interviewType: session.interview_type,
          roleTitle: session.role_title,
          language: session.language,
          lengthMode: session.length_mode,
          inputModeInitial: session.input_mode_initial,
          status: session.status,
          hasCv: cleanCv.length > 0,
          hasJd: cleanJd.length > 0,
          maxSessionMinutes: auth.maxSessionMinutes,
          createdAt: session.created_at,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/sessions
 * Mengembalikan daftar riwayat sesi untuk invite_code_id saat ini.
 */
sessionRouter.get('/', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;

    const { data: sessions, error } = await supabase
      .from('interview_sessions')
      .select(
        `
        id,
        interview_type,
        role_title,
        language,
        length_mode,
        status,
        duration_sec,
        started_at,
        ended_at,
        created_at,
        scorecards (
          overall_score,
          content_score,
          delivery_score,
          fit_score
        )
      `,
      )
      .eq('invite_code_id', auth.inviteCodeId)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });

    if (error) {
      throw new AppError(500, 'DB_ERROR', 'Gagal memuat riwayat sesi.');
    }

    res.status(200).json({ sessions: sessions ?? [] });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/sessions/:id
 * Mengembalikan detail sesi, transkrip interview_turns, dan scorecard (jika ada).
 */
sessionRouter.get('/:id', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sessionId = req.params.id;
    if (!sessionId) {
      throw new AppError(400, 'INVALID_ID', 'ID sesi tidak valid.');
    }

    const { data: session, error: sessErr } = await supabase
      .from('interview_sessions')
      .select('*')
      .eq('id', sessionId)
      .eq('invite_code_id', auth.inviteCodeId)
      .is('deleted_at', null)
      .maybeSingle();

    if (sessErr || !session) {
      throw new AppError(404, 'SESSION_NOT_FOUND', 'Sesi tidak ditemukan.');
    }

    const [{ data: turns }, { data: scorecard }] = await Promise.all([
      supabase
        .from('interview_turns')
        .select('*')
        .eq('session_id', sessionId)
        .order('turn_index', { ascending: true }),
      supabase
        .from('scorecards')
        .select('*')
        .eq('session_id', sessionId)
        .maybeSingle(),
    ]);

    let turnFeedback: unknown[] = [];
    if (scorecard) {
      const { data: fb } = await supabase
        .from('turn_feedback')
        .select('*')
        .eq('scorecard_id', scorecard.id);
      turnFeedback = fb ?? [];
    }

    res.status(200).json({
      session: {
        ...session,
        max_session_minutes: auth.maxSessionMinutes,
      },
      turns: turns ?? [],
      scorecard: scorecard ?? null,
      turnFeedback,
    });
  } catch (err) {
    next(err);
  }
});

/**
 * DELETE /api/sessions/:id
 * Menghapus permanen sesi beserta audio di Supabase Storage, CV/JD, transkrip, dan Scorecard (PRD 5.2).
 */
sessionRouter.delete('/:id', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const sessionId = req.params.id;
    if (!sessionId) {
      throw new AppError(400, 'INVALID_ID', 'ID sesi tidak valid.');
    }

    const { data: session, error: sessErr } = await supabase
      .from('interview_sessions')
      .select('id')
      .eq('id', sessionId)
      .eq('invite_code_id', auth.inviteCodeId)
      .maybeSingle();

    if (sessErr || !session) {
      throw new AppError(404, 'SESSION_NOT_FOUND', 'Sesi tidak ditemukan.');
    }

    // 1. Hapus seluruh file rekaman user di bucket privat `interview-audio`
    const { data: audioAssets } = await supabase
      .from('audio_assets')
      .select('storage_path')
      .eq('session_id', sessionId);

    const paths = (audioAssets ?? []).map((a) => a.storage_path).filter(Boolean);
    if (paths.length > 0) {
      const { error: storageErr } = await supabase.storage
        .from('interview-audio')
        .remove(paths);
      if (storageErr) {
        console.warn('[DeleteSession] Gagal menghapus file storage:', storageErr.message);
      }
    }

    // 2. Hapus baris sesi (ON DELETE CASCADE menghapus session_inputs, turns, audio_assets, scorecards, turn_feedback)
    const { error: deleteErr } = await supabase
      .from('interview_sessions')
      .delete()
      .eq('id', sessionId)
      .eq('invite_code_id', auth.inviteCodeId);

    if (deleteErr) {
      throw new AppError(500, 'DB_ERROR', 'Gagal menghapus data sesi.');
    }

    // 3. Catat audit deletion_requests sesuai PRD 4.4 & 5.2
    await supabase.from('deletion_requests').insert({
      invite_code_id: auth.inviteCodeId,
      scope: 'session',
      session_id: sessionId,
      completed_at: new Date().toISOString(),
    });

    res.status(200).json({
      deleted: true,
      sessionId,
      removedAudioCount: paths.length,
    });
  } catch (err) {
    next(err);
  }
});
