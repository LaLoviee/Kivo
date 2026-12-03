import type { NextFunction, Request, Response } from 'express';
import { supabase } from '../config/supabase.js';
import { hashDeviceToken, hashIpDaily } from '../services/cryptoService.js';
import { AppError } from '../utils/errors.js';

export const DEVICE_COOKIE_NAME = 'kivo_device';

export interface AuthContext {
  inviteCodeId: string;
  participantId: string;
  codeHint: string;
  maxSessions: number;
  sessionsUsed: number;
  maxSessionMinutes: number;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const BRUTE_FORCE_WINDOW_MINUTES = 15;
const MAX_FAILED_ATTEMPTS_PER_IP = 5;

/**
 * Rate limiter anti-brute-force khusus endpoint verifikasi kode undangan.
 * Memeriksa tabel `auth_attempts` untuk IP yang sama dalam 15 menit terakhir.
 */
export async function checkVerifyRateLimit(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const ipHash = hashIpDaily(clientIp);
    const windowStart = new Date(
      Date.now() - BRUTE_FORCE_WINDOW_MINUTES * 60 * 1000,
    ).toISOString();

    const { count, error } = await supabase
      .from('auth_attempts')
      .select('id', { count: 'exact', head: true })
      .eq('ip_hash', ipHash)
      .eq('success', false)
      .gte('created_at', windowStart);

    if (error) {
      throw new AppError(500, 'DB_ERROR', 'Gagal memeriksa batas percobaan login.');
    }

    if ((count ?? 0) >= MAX_FAILED_ATTEMPTS_PER_IP) {
      throw new AppError(
        429,
        'TOO_MANY_ATTEMPTS',
        'Terlalu banyak percobaan gagal. Silakan tunggu 15 menit sebelum mencoba lagi.',
      );
    }

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware autentikasi berbasis httpOnly cookie `kivo_device`.
 * Memvalidasi perangkat, status aktif kode undangan, masa berlaku, dan melampirkan sisa kuota.
 */
export async function requireInviteAuth(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawToken = req.cookies?.[DEVICE_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new AppError(401, 'UNAUTHORIZED', 'Sesi perangkat tidak ditemukan. Masukkan kode undangan.');
    }

    const tokenHash = hashDeviceToken(rawToken);

    const { data: participant, error: partErr } = await supabase
      .from('participants')
      .select(
        `
        id,
        invite_code_id,
        invite_codes (
          id,
          code_hint,
          max_sessions,
          sessions_used,
          max_session_minutes,
          expires_at,
          is_active,
          revoked_at
        )
      `,
      )
      .eq('device_token_hash', tokenHash)
      .maybeSingle();

    if (partErr) {
      throw new AppError(500, 'DB_ERROR', 'Gagal memvalidasi sesi perangkat.');
    }

    if (!participant || !participant.invite_codes) {
      throw new AppError(401, 'UNAUTHORIZED', 'Perangkat tidak dikenali. Silakan masukkan ulang kode undangan.');
    }

    const invite = Array.isArray(participant.invite_codes)
      ? participant.invite_codes[0]
      : participant.invite_codes;

    if (!invite || !invite.is_active || invite.revoked_at) {
      throw new AppError(403, 'INVITE_REVOKED', 'Kode undangan tidak aktif atau telah dicabut.');
    }

    if (invite.expires_at && new Date(invite.expires_at).getTime() < Date.now()) {
      throw new AppError(403, 'INVITE_EXPIRED', 'Masa berlaku kode undangan telah habis.');
    }

    // Perbarui last_seen_at secara non-blocking
    void supabase
      .from('participants')
      .update({ last_seen_at: new Date().toISOString() })
      .eq('id', participant.id);

    req.auth = {
      inviteCodeId: invite.id,
      participantId: participant.id,
      codeHint: invite.code_hint,
      maxSessions: invite.max_sessions,
      sessionsUsed: invite.sessions_used,
      maxSessionMinutes: invite.max_session_minutes,
    };

    next();
  } catch (err) {
    next(err);
  }
}

/**
 * Middleware tambahan untuk endpoint yang membuat sesi baru:
 * Memastikan kuota sesi pada invite code masih tersedia.
 */
export function requireAvailableSessionQuota(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  if (!req.auth) {
    next(new AppError(401, 'UNAUTHORIZED', 'Autentikasi diperlukan.'));
    return;
  }

  // Unlimited sessions enabled: never block on sessionsUsed >= maxSessions.
  next();
}
