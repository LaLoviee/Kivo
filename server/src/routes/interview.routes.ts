import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import { supabase } from '../config/supabase.js';
import { requireInviteAuth } from '../middleware/inviteAuth.js';
import { decryptText } from '../services/cryptoService.js';
import { generateNextInterviewTurn } from '../services/llmService.js';
import { generateAndSaveScorecard } from '../services/scorecardService.js';
import { synthesizeSpeech } from '../services/ttsService.js';
import { AppError } from '../utils/errors.js';

export const interviewRouter = Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 }, // 15 MB sesuai bucket interview-audio
});

const turnBodySchema = z.object({
  text: z.string().trim().min(1, 'Teks jawaban tidak boleh kosong.').max(5000),
  input_type: z.enum(['voice', 'text']).default('voice'),
  duration_ms: z.coerce.number().int().nonnegative().default(0),
});

function getTotalQuestions(lengthMode: string): number {
  return lengthMode === 'standard' ? 6 : 4;
}

function getExtensionFromMime(mimeType: string): string {
  if (mimeType.includes('mp4') || mimeType.includes('aac')) return 'm4a';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  return 'webm';
}

/**
 * POST /api/interview/:id/start
 * Memulai putaran ke-1 wawancara: menghasilkan sapaan + pertanyaan pertama,
 * menyintesis TTS (dengan cache), dan mengurangi kuota sesi saat berhasil.
 */
interviewRouter.post('/:id/start', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const rawId = req.params.id;
    const sessionId = typeof rawId === 'string' ? rawId : rawId?.[0];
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
      throw new AppError(404, 'SESSION_NOT_FOUND', 'Sesi wawancara tidak ditemukan.');
    }

    const totalQuestions = getTotalQuestions(session.length_mode);

    // Idempoten: jika sudah dimulai dan ada turn pertama, kembalikan turn tersebut
    if (session.status !== 'draft') {
      const { data: existingTurns } = await supabase
        .from('interview_turns')
        .select('*')
        .eq('session_id', sessionId)
        .order('turn_index', { ascending: true });

      const firstTurn = existingTurns?.[0];
      if (firstTurn) {
        const tts = await synthesizeSpeech(firstTurn.text, session.language, sessionId);
        res.status(200).json({
          sessionStatus: session.status,
          turn: firstTurn,
          tts,
          progress: {
            currentQuestion: session.current_q_index,
            totalQuestions,
            shouldEndSession: false,
          },
        });
        return;
      }
    }

    // Unlimited sessions enabled: skip quota limit check.

    // Ambil & dekripsi CV/JD jika ada
    const { data: inputs } = await supabase
      .from('session_inputs')
      .select('cv_text_enc, jd_text_enc')
      .eq('session_id', sessionId)
      .maybeSingle();

    const cvText = inputs?.cv_text_enc ? decryptText(inputs.cv_text_enc) : '';
    const jdText = inputs?.jd_text_enc ? decryptText(inputs.jd_text_enc) : '';

    // Generate pertanyaan ke-1 dari LLM
    const llmResult = await generateNextInterviewTurn({
      interviewType: session.interview_type,
      roleTitle: session.role_title,
      language: session.language,
      lengthMode: session.length_mode,
      cvText,
      jdText,
      history: [],
      currentQuestionIndex: 0,
      totalQuestions,
      followUpsUsed: 0,
      canFollowUp: false,
      mustCloseNow: false,
    });

    const tts = await synthesizeSpeech(
      llmResult.data.next_text,
      session.language,
      sessionId,
    );

    const { data: aiTurn, error: turnErr } = await supabase
      .from('interview_turns')
      .insert({
        session_id: sessionId,
        turn_index: 0,
        speaker: 'ai',
        intent: llmResult.data.intent,
        text: llmResult.data.next_text,
        mascot_expression: llmResult.data.mascot_expression,
        tts_provider: tts.ttsProvider,
        tts_cache_id: tts.ttsCacheId,
        word_count: llmResult.data.next_text.split(/\s+/).filter(Boolean).length,
      })
      .select('*')
      .single();

    if (turnErr || !aiTurn) {
      throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan pertanyaan pertama.');
    }

    const nowIso = new Date().toISOString();

    // Update status sesi -> active & konsumsi kuota (PRD 1.5)
    await supabase
      .from('interview_sessions')
      .update({
        status: 'active',
        started_at: nowIso,
        current_q_index: 1,
        quota_consumed: true,
        llm_tokens_in: llmResult.tokensIn,
        llm_tokens_out: llmResult.tokensOut,
        tts_chars_used: tts.ttsProvider === 'elevenlabs' ? tts.charCount : 0,
        updated_at: nowIso,
      })
      .eq('id', sessionId);

    if (!session.quota_consumed) {
      await supabase
        .from('invite_codes')
        .update({ sessions_used: auth.sessionsUsed + 1 })
        .eq('id', auth.inviteCodeId);
    }

    if (llmResult.tokensIn > 0 || llmResult.tokensOut > 0) {
      void supabase.from('usage_events').insert([
        { session_id: sessionId, provider: 'llm', metric: 'tokens_in', quantity: llmResult.tokensIn },
        { session_id: sessionId, provider: 'llm', metric: 'tokens_out', quantity: llmResult.tokensOut },
      ]);
    }

    res.status(200).json({
      sessionStatus: 'active',
      turn: aiTurn,
      tts,
      progress: {
        currentQuestion: 1,
        totalQuestions,
        shouldEndSession: false,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/interview/:id/turn
 * Menyimpan jawaban kandidat (teks + opsional file rekaman audio), lalu memanggil
 * LLM + TTS untuk pertanyaan/follow-up/penutup berikutnya.
 */
interviewRouter.post(
  '/:id/turn',
  requireInviteAuth,
  upload.single('audio'),
  async (req, res, next) => {
    try {
      const auth = req.auth!;
      const rawId = req.params.id;
      const sessionId = typeof rawId === 'string' ? rawId : rawId?.[0];
      if (!sessionId) {
        throw new AppError(400, 'INVALID_ID', 'ID sesi tidak valid.');
      }

      const body = turnBodySchema.parse(req.body);

      const { data: session, error: sessErr } = await supabase
        .from('interview_sessions')
        .select('*')
        .eq('id', sessionId)
        .eq('invite_code_id', auth.inviteCodeId)
        .is('deleted_at', null)
        .maybeSingle();

      if (sessErr || !session) {
        throw new AppError(404, 'SESSION_NOT_FOUND', 'Sesi wawancara tidak ditemukan.');
      }

      if (session.status !== 'active' && session.status !== 'paused') {
        throw new AppError(
          400,
          'INVALID_SESSION_STATE',
          `Sesi berada pada status "${session.status}" dan tidak dapat menerima giliran baru.`,
        );
      }

      // Ambil riwayat turn untuk menentukan turn_index & konteks LLM
      const { data: existingTurns } = await supabase
        .from('interview_turns')
        .select('*')
        .eq('session_id', sessionId)
        .order('turn_index', { ascending: true });

      const historyTurns = existingTurns ?? [];
      const nextTurnIndex =
        historyTurns.length > 0
          ? (historyTurns[historyTurns.length - 1]?.turn_index ?? 0) + 1
          : 0;

      // 1. Simpan jawaban user
      const userWordCount = body.text.split(/\s+/).filter(Boolean).length;
      const { data: userTurn, error: userTurnErr } = await supabase
        .from('interview_turns')
        .insert({
          session_id: sessionId,
          turn_index: nextTurnIndex,
          speaker: 'user',
          input_type: body.input_type,
          text: body.text,
          duration_ms: body.duration_ms,
          word_count: userWordCount,
          ended_at: new Date().toISOString(),
        })
        .select('*')
        .single();

      if (userTurnErr || !userTurn) {
        throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan jawaban Anda.');
      }

      // 2. Upload audio rekaman user ke bucket privat `interview-audio` jika ada
      if (req.file) {
        const ext = getExtensionFromMime(req.file.mimetype);
        const storagePath = `${auth.inviteCodeId}/${sessionId}/${userTurn.id}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('interview-audio')
          .upload(storagePath, req.file.buffer, {
            contentType: req.file.mimetype,
            upsert: false,
          });

        if (!uploadErr) {
          await supabase.from('audio_assets').insert({
            session_id: sessionId,
            turn_id: userTurn.id,
            kind: 'user_answer',
            storage_path: storagePath,
            mime_type: req.file.mimetype,
            size_bytes: req.file.size,
            duration_ms: body.duration_ms,
          });
        } else {
          console.warn('[AudioUpload] Gagal upload ke interview-audio:', uploadErr.message);
        }
      }

      // 3. Tentukan aturan giliran (PRD 1.5: max 1 follow-up per pertanyaan, max 3 per sesi)
      const totalQuestions = getTotalQuestions(session.length_mode);
      const lastAiTurn = [...historyTurns].reverse().find((t) => t.speaker === 'ai');
      const lastAiWasFollowUp = lastAiTurn?.intent === 'follow_up';
      const canFollowUp =
        !lastAiWasFollowUp &&
        (session.follow_ups_used ?? 0) < 3 &&
        session.current_q_index < totalQuestions;
      const mustCloseNow = session.current_q_index >= totalQuestions && !canFollowUp;

      const { data: inputs } = await supabase
        .from('session_inputs')
        .select('cv_text_enc, jd_text_enc')
        .eq('session_id', sessionId)
        .maybeSingle();

      const cvText = inputs?.cv_text_enc ? decryptText(inputs.cv_text_enc) : '';
      const jdText = inputs?.jd_text_enc ? decryptText(inputs.jd_text_enc) : '';

      const updatedHistory = [
        ...historyTurns.map((t) => ({
          speaker: t.speaker as 'ai' | 'user',
          intent: t.intent,
          text: t.text,
        })),
        { speaker: 'user' as const, intent: null, text: body.text },
      ];

      // 4. Panggil LLM + TTS Cache
      const llmResult = await generateNextInterviewTurn({
        interviewType: session.interview_type,
        roleTitle: session.role_title,
        language: session.language,
        lengthMode: session.length_mode,
        cvText,
        jdText,
        history: updatedHistory,
        currentQuestionIndex: session.current_q_index,
        totalQuestions,
        followUpsUsed: session.follow_ups_used ?? 0,
        canFollowUp,
        mustCloseNow,
      });

      const tts = await synthesizeSpeech(
        llmResult.data.next_text,
        session.language,
        sessionId,
      );

      // 5. Simpan AI turn berikutnya
      const { data: aiTurn, error: aiTurnErr } = await supabase
        .from('interview_turns')
        .insert({
          session_id: sessionId,
          turn_index: nextTurnIndex + 1,
          speaker: 'ai',
          intent: llmResult.data.intent,
          text: llmResult.data.next_text,
          mascot_expression: llmResult.data.mascot_expression,
          tts_provider: tts.ttsProvider,
          tts_cache_id: tts.ttsCacheId,
          word_count: llmResult.data.next_text.split(/\s+/).filter(Boolean).length,
        })
        .select('*')
        .single();

      if (aiTurnErr || !aiTurn) {
        throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan respons pewawancara.');
      }

      const nextQIndex =
        llmResult.data.intent === 'question'
          ? Math.min(totalQuestions, (session.current_q_index ?? 1) + 1)
          : session.current_q_index;
      const nextFollowUps =
        llmResult.data.intent === 'follow_up'
          ? (session.follow_ups_used ?? 0) + 1
          : session.follow_ups_used;

      await supabase
        .from('interview_sessions')
        .update({
          status: 'active',
          current_q_index: nextQIndex,
          follow_ups_used: nextFollowUps,
          llm_tokens_in: (session.llm_tokens_in ?? 0) + llmResult.tokensIn,
          llm_tokens_out: (session.llm_tokens_out ?? 0) + llmResult.tokensOut,
          tts_chars_used:
            (session.tts_chars_used ?? 0) +
            (tts.ttsProvider === 'elevenlabs' ? tts.charCount : 0),
          updated_at: new Date().toISOString(),
        })
        .eq('id', sessionId);

      if (llmResult.tokensIn > 0 || llmResult.tokensOut > 0) {
        void supabase.from('usage_events').insert([
          { session_id: sessionId, provider: 'llm', metric: 'tokens_in', quantity: llmResult.tokensIn },
          { session_id: sessionId, provider: 'llm', metric: 'tokens_out', quantity: llmResult.tokensOut },
        ]);
      }

      res.status(200).json({
        userTurn,
        aiTurn,
        tts,
        progress: {
          currentQuestion: nextQIndex,
          totalQuestions,
          shouldEndSession: llmResult.data.should_end_session || mustCloseNow,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/interview/:id/finish
 * Menyelesaikan sesi & menyusun Scorecard 3 dimensi (Isi, Gaya Bicara, Kesesuaian CV/JD).
 */
interviewRouter.post('/:id/finish', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const rawId = req.params.id;
    const sessionId = typeof rawId === 'string' ? rawId : rawId?.[0];
    if (!sessionId) {
      throw new AppError(400, 'INVALID_ID', 'ID sesi tidak valid.');
    }

    const result = await generateAndSaveScorecard(sessionId, auth.inviteCodeId);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
});
