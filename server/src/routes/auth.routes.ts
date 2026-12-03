import { Router } from 'express';
import { z } from 'zod';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import {
  checkVerifyRateLimit,
  DEVICE_COOKIE_NAME,
  requireInviteAuth,
} from '../middleware/inviteAuth.js';
import {
  generateDeviceToken,
  hashDeviceToken,
  hashInviteCode,
  hashIpDaily,
  normalizeInviteCode,
} from '../services/cryptoService.js';
import { AppError } from '../utils/errors.js';

export const authRouter = Router();

const verifyCodeSchema = z.object({
  code: z
    .string()
    .trim()
    .min(6, 'Kode undangan terlalu pendek.')
    .max(32, 'Kode undangan terlalu panjang.'),
});

const consentSchema = z.object({
  data_processing: z.literal(true, {
    errorMap: () => ({ message: 'Persetujuan pemrosesan data wajib dicentang.' }),
  }),
  audio_recording: z.boolean(),
});

/**
 * POST /api/auth/verify-code
 * Memvalidasi kode undangan, memeriksa batas perangkat, dan menerbitkan cookie httpOnly.
 */
authRouter.post('/verify-code', checkVerifyRateLimit, async (req, res, next) => {
  try {
    const { code } = verifyCodeSchema.parse(req.body);
    const normalized = normalizeInviteCode(code);
    const codeHash = hashInviteCode(normalized);

    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const ipHash = hashIpDaily(clientIp);
    const uaSummary = (req.get('user-agent') || 'unknown').slice(0, 120);

    const { data: invite, error: inviteErr } = await supabase
      .from('invite_codes')
      .select(
        'id, code_hint, max_sessions, sessions_used, max_devices, max_session_minutes, expires_at, is_active, revoked_at',
      )
      .eq('code_hash', codeHash)
      .maybeSingle();

    if (inviteErr) {
      throw new AppError(500, 'DB_ERROR', 'Gagal memverifikasi kode undangan.');
    }

    const isExpired = invite?.expires_at
      ? new Date(invite.expires_at).getTime() < Date.now()
      : false;

    if (!invite || !invite.is_active || invite.revoked_at || isExpired) {
      await supabase.from('auth_attempts').insert({
        ip_hash: ipHash,
        success: false,
      });
      throw new AppError(
        401,
        'INVALID_INVITE_CODE',
        'Kode undangan tidak valid atau sudah kedaluwarsa.',
      );
    }

    // Cek apakah cookie perangkat saat ini sudah terdaftar untuk invite_code_id yang sama
    const existingRawToken = req.cookies?.[DEVICE_COOKIE_NAME] as string | undefined;
    let participantId: string | null = null;
    let deviceTokenToSet = existingRawToken ?? '';

    if (existingRawToken) {
      const existingHash = hashDeviceToken(existingRawToken);
      const { data: existingParticipant } = await supabase
        .from('participants')
        .select('id, invite_code_id')
        .eq('device_token_hash', existingHash)
        .eq('invite_code_id', invite.id)
        .maybeSingle();

      if (existingParticipant) {
        participantId = existingParticipant.id;
      }
    }

    if (!participantId) {
      // Hitung perangkat terdaftar untuk kode undangan ini
      const { count: deviceCount, error: countErr } = await supabase
        .from('participants')
        .select('id', { count: 'exact', head: true })
        .eq('invite_code_id', invite.id);

      if (countErr) {
        throw new AppError(500, 'DB_ERROR', 'Gagal memeriksa batas perangkat.');
      }

      if ((deviceCount ?? 0) >= invite.max_devices) {
        throw new AppError(
          403,
          'DEVICE_LIMIT_REACHED',
          `Kode undangan ini sudah mencapai batas maksimal ${invite.max_devices} perangkat.`,
        );
      }

      deviceTokenToSet = generateDeviceToken();
      const newTokenHash = hashDeviceToken(deviceTokenToSet);

      const { data: newParticipant, error: insertPartErr } = await supabase
        .from('participants')
        .insert({
          invite_code_id: invite.id,
          device_token_hash: newTokenHash,
          ip_hash: ipHash,
          ua_summary: uaSummary,
        })
        .select('id')
        .single();

      if (insertPartErr || !newParticipant) {
        throw new AppError(500, 'DB_ERROR', 'Gagal mendaftarkan perangkat.');
      }

      participantId = newParticipant.id;
    }

    // Catat percobaan berhasil & update last_used_at
    const tokenHashForLog = hashDeviceToken(deviceTokenToSet);
    await Promise.all([
      supabase.from('auth_attempts').insert({
        ip_hash: ipHash,
        device_token_hash: tokenHashForLog,
        success: true,
      }),
      supabase
        .from('invite_codes')
        .update({ last_used_at: new Date().toISOString() })
        .eq('id', invite.id),
    ]);

    // Cek status consent terbaru untuk participant ini
    const { data: consents } = await supabase
      .from('consent_logs')
      .select('consent_type, granted')
      .eq('participant_id', participantId)
      .order('created_at', { ascending: false });

    const consentMap = new Map<string, boolean>();
    for (const c of consents ?? []) {
      if (!consentMap.has(c.consent_type)) {
        consentMap.set(c.consent_type, c.granted);
      }
    }

    res.cookie(DEVICE_COOKIE_NAME, deviceTokenToSet, {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
      maxAge: 14 * 24 * 60 * 60 * 1000, // 14 hari
      path: '/',
    });

    res.status(200).json({
      authenticated: true,
      quota: {
        codeHint: invite.code_hint,
        unlimited: true,
        maxSessions: invite.max_sessions,
        sessionsUsed: invite.sessions_used,
        remainingSessions: 9999,
        maxSessionMinutes: invite.max_session_minutes,
      },
      consent: {
        dataProcessing: consentMap.get('data_processing') ?? false,
        audioRecording: consentMap.get('audio_recording') ?? false,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * POST /api/auth/consent
 * Mencatat persetujuan eksplisit user sebelum merekam audio & memproses data CV/JD.
 */
authRouter.post('/consent', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;
    const body = consentSchema.parse(req.body);

    const { data: setting } = await supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'policy_version')
      .maybeSingle();

    const policyVersion =
      (setting?.value as { version?: string } | null)?.version ?? '2026-12-03';

    const { error: insertErr } = await supabase.from('consent_logs').insert([
      {
        invite_code_id: auth.inviteCodeId,
        participant_id: auth.participantId,
        consent_type: 'data_processing',
        policy_version: policyVersion,
        granted: body.data_processing,
      },
      {
        invite_code_id: auth.inviteCodeId,
        participant_id: auth.participantId,
        consent_type: 'audio_recording',
        policy_version: policyVersion,
        granted: body.audio_recording,
      },
    ]);

    if (insertErr) {
      throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan persetujuan.');
    }

    res.status(200).json({
      ok: true,
      policyVersion,
      consent: {
        dataProcessing: body.data_processing,
        audioRecording: body.audio_recording,
      },
    });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/auth/me
 * Mengembalikan status autentikasi, sisa kuota, dan status consent perangkat saat ini.
 */
authRouter.get('/me', requireInviteAuth, async (req, res, next) => {
  try {
    const auth = req.auth!;

    const { data: consents } = await supabase
      .from('consent_logs')
      .select('consent_type, granted')
      .eq('participant_id', auth.participantId)
      .order('created_at', { ascending: false });

    const consentMap = new Map<string, boolean>();
    for (const c of consents ?? []) {
      if (!consentMap.has(c.consent_type)) {
        consentMap.set(c.consent_type, c.granted);
      }
    }

    res.status(200).json({
      authenticated: true,
      quota: {
        codeHint: auth.codeHint,
        unlimited: true,
        maxSessions: auth.maxSessions,
        sessionsUsed: auth.sessionsUsed,
        remainingSessions: 9999,
        maxSessionMinutes: auth.maxSessionMinutes,
      },
      consent: {
        dataProcessing: consentMap.get('data_processing') ?? false,
        audioRecording: consentMap.get('audio_recording') ?? false,
      },
    });
  } catch (err) {
    next(err);
  }
});
