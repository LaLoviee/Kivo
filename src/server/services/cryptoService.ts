import crypto from 'node:crypto';
import { env } from '../config/env.js';

const CROCKFORD_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const AES_ALGO = 'aes-256-gcm';
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

const encryptionKey = Buffer.from(env.CV_ENCRYPTION_KEY, 'hex');

/**
 * Menormalkan kode undangan: huruf besar & hapus spasi/strip.
 */
export function normalizeInviteCode(rawCode: string): string {
  return rawCode.trim().toUpperCase().replace(/[^0-9A-Z]/g, '');
}

/**
 * Menghasilkan kode undangan acak 12 karakter Crockford Base32 (format XXXX-XXXX-XXXX).
 */
export function generateInviteCode(): string {
  const bytes = crypto.randomBytes(12);
  let chars = '';
  for (let i = 0; i < 12; i++) {
    const byte = bytes[i] ?? 0;
    chars += CROCKFORD_ALPHABET[byte % CROCKFORD_ALPHABET.length];
  }
  return `${chars.slice(0, 4)}-${chars.slice(4, 8)}-${chars.slice(8, 12)}`;
}

/**
 * HMAC-SHA256 untuk kode undangan menggunakan INVITE_CODE_PEPPER.
 */
export function hashInviteCode(rawCode: string): string {
  const normalized = normalizeInviteCode(rawCode);
  return crypto
    .createHmac('sha256', env.INVITE_CODE_PEPPER)
    .update(normalized)
    .digest('hex');
}

/**
 * Menghasilkan token perangkat acak untuk cookie httpOnly.
 */
export function generateDeviceToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * HMAC-SHA256 untuk token perangkat sebelum disimpan di tabel participants.
 */
export function hashDeviceToken(token: string): string {
  return crypto
    .createHmac('sha256', env.COOKIE_SECRET)
    .update(token)
    .digest('hex');
}

/**
 * Hash IP dengan garam harian (UTC YYYY-MM-DD) agar tidak menyimpan IP mentah.
 */
export function hashIpDaily(ip: string): string {
  const today = new Date().toISOString().slice(0, 10);
  return crypto
    .createHmac('sha256', `${env.COOKIE_SECRET}:${today}`)
    .update(ip)
    .digest('hex');
}

/**
 * Membersihkan PII dasar (email, nomor telepon, NIK/ID 16 digit) sebelum disimpan/dikirim ke LLM.
 */
export function sanitizePii(text: string): string {
  return text
    .replace(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, '[EMAIL]')
    .replace(/(?:\+62|62|0)8[1-9][0-9\-\s]{6,13}/g, '[TELEPON]')
    .replace(/\b\d{16}\b/g, '[ID_REDACTED]');
}

/**
 * Enkripsi teks (CV/JD) dengan AES-256-GCM.
 * Mengembalikan format hex `\x...` yang kompatibel langsung dengan kolom `bytea` Supabase/PostgREST.
 */
export function encryptText(plainText: string): string {
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(AES_ALGO, encryptionKey, iv);

  const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  const payload = Buffer.concat([iv, authTag, encrypted]);

  return `\\x${payload.toString('hex')}`;
}

/**
 * Dekripsi payload `bytea` (`\x...` atau Buffer) hasil `encryptText`.
 */
export function decryptText(byteaValue: string | Buffer): string {
  let rawBuffer: Buffer;
  if (Buffer.isBuffer(byteaValue)) {
    rawBuffer = byteaValue;
  } else if (byteaValue.startsWith('\\x')) {
    rawBuffer = Buffer.from(byteaValue.slice(2), 'hex');
  } else {
    rawBuffer = Buffer.from(byteaValue, 'hex');
  }

  if (rawBuffer.length < IV_LENGTH + AUTH_TAG_LENGTH) {
    throw new Error('Payload enkripsi tidak valid atau terpotong.');
  }

  const iv = rawBuffer.subarray(0, IV_LENGTH);
  const authTag = rawBuffer.subarray(IV_LENGTH, IV_LENGTH + AUTH_TAG_LENGTH);
  const ciphertext = rawBuffer.subarray(IV_LENGTH + AUTH_TAG_LENGTH);

  const decipher = crypto.createDecipheriv(AES_ALGO, encryptionKey, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}
