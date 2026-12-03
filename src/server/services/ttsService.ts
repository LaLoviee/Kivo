import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';

export type TtsProvider = 'elevenlabs' | 'cache' | 'browser' | 'static' | 'none';

export interface TtsResult {
  audioUrl: string | null;
  ttsProvider: TtsProvider;
  ttsCacheId: string | null;
  charCount: number;
}

const ELEVENLABS_TIMEOUT_MS = 12_000;

function normalizeTtsText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function hashTtsKey(
  normalizedText: string,
  voiceId: string,
  modelId: string,
  language: 'id' | 'en',
): string {
  return crypto
    .createHash('sha256')
    .update(`${normalizedText}|${voiceId}|${modelId}|${language}`)
    .digest('hex');
}

async function isDailyTtsQuotaExceeded(nextChars: number): Promise<boolean> {
  if (env.DAILY_TTS_CHAR_LIMIT <= 0) return false;

  const startOfUtcDay = new Date();
  startOfUtcDay.setUTCHours(0, 0, 0, 0);

  const { data, error } = await supabase
    .from('usage_events')
    .select('quantity')
    .eq('provider', 'tts')
    .eq('metric', 'tts_chars')
    .gte('created_at', startOfUtcDay.toISOString());

  if (error) {
    console.warn('[TTS] Gagal mengecek kuota harian TTS:', error.message);
    return false;
  }

  const usedToday = (data ?? []).reduce((sum, row) => sum + Number(row.quantity ?? 0), 0);
  return usedToday + nextChars > env.DAILY_TTS_CHAR_LIMIT;
}

async function fetchElevenLabsAudio(
  text: string,
  voiceId: string,
  modelId: string,
): Promise<Buffer> {
  const url = `https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(
    voiceId,
  )}?output_format=mp3_44100_64`;

  let lastError: unknown;

  // 1 percobaan utama + 1 retry (jeda 800 ms) sesuai PRD 5.1.A
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt > 0) {
      await new Promise((r) => setTimeout(r, 800));
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), ELEVENLABS_TIMEOUT_MS);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'xi-api-key': env.ELEVENLABS_API_KEY,
          Accept: 'audio/mpeg',
        },
        signal: controller.signal,
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
          },
        }),
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => '');
        throw new Error(`ElevenLabs HTTP ${res.status}: ${errBody.slice(0, 200)}`);
      }

      const arrayBuffer = await res.arrayBuffer();
      return Buffer.from(arrayBuffer);
    } catch (err) {
      lastError = err;
      console.warn(`[TTS] ElevenLabs attempt ${attempt + 1} gagal:`, err);
    } finally {
      clearTimeout(timer);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('ElevenLabs gagal.');
}

/**
 * Menghasilkan audio TTS dengan strategi Cache-First:
 * 1. Cek `tts_cache` berdasarkan SHA-256 (text + voice_id + model_id + language)
 * 2. Jika belum ada & MOCK_ELEVENLABS=false -> panggil ElevenLabs (`eleven_flash_v2_5`),
 *    upload ke Supabase Storage bucket `tts-cache`, dan simpan metadata ke `tts_cache`.
 * 3. Jika MOCK_ELEVENLABS=true / kuota habis / API error -> fallback ke `ttsProvider: 'browser'`.
 */
export async function synthesizeSpeech(
  text: string,
  language: 'id' | 'en',
  sessionId?: string,
): Promise<TtsResult> {
  const normalized = normalizeTtsText(text);
  const charCount = normalized.length;
  const voiceId =
    language === 'id' ? env.ELEVENLABS_VOICE_ID_ID : env.ELEVENLABS_VOICE_ID_EN;
  const modelId = env.ELEVENLABS_MODEL_ID;
  const textHash = hashTtsKey(normalized, voiceId, modelId, language);

  // 1. Cek tts_cache terlebih dahulu (0 karakter ElevenLabs terpakai)
  const { data: cached } = await supabase
    .from('tts_cache')
    .select('id, audio_url, hit_count')
    .eq('text_hash', textHash)
    .eq('voice_id', voiceId)
    .eq('model_id', modelId)
    .maybeSingle();

  if (cached?.audio_url) {
    void supabase
      .from('tts_cache')
      .update({
        hit_count: (cached.hit_count ?? 0) + 1,
        last_accessed_at: new Date().toISOString(),
      })
      .eq('id', cached.id);

    return {
      audioUrl: cached.audio_url,
      ttsProvider: 'cache',
      ttsCacheId: cached.id,
      charCount,
    };
  }

  // 2. Fallback langsung ke browser SpeechSynthesis jika mode mock atau API key kosong
  if (env.MOCK_ELEVENLABS || !env.ELEVENLABS_API_KEY) {
    return {
      audioUrl: null,
      ttsProvider: 'browser',
      ttsCacheId: null,
      charCount,
    };
  }

  // 3. Cek batas kuota karakter harian
  if (await isDailyTtsQuotaExceeded(charCount)) {
    console.warn('[TTS] Batas karakter ElevenLabs harian tercapai, fallback ke browser.');
    return {
      audioUrl: null,
      ttsProvider: 'browser',
      ttsCacheId: null,
      charCount,
    };
  }

  // 4. Panggil ElevenLabs & simpan ke Supabase Storage + tts_cache
  try {
    const audioBuffer = await fetchElevenLabsAudio(normalized, voiceId, modelId);
    const storagePath = `${language}/${textHash}.mp3`;

    const { error: uploadErr } = await supabase.storage
      .from('tts-cache')
      .upload(storagePath, audioBuffer, {
        contentType: 'audio/mpeg',
        upsert: true,
      });

    if (uploadErr) {
      throw new Error(`Upload tts-cache gagal: ${uploadErr.message}`);
    }

    const { data: publicUrlData } = supabase.storage
      .from('tts-cache')
      .getPublicUrl(storagePath);

    const audioUrl = publicUrlData.publicUrl;

    const { data: cacheRow, error: cacheInsertErr } = await supabase
      .from('tts_cache')
      .upsert(
        {
          text_hash: textHash,
          voice_id: voiceId,
          model_id: modelId,
          language,
          text_preview: normalized.slice(0, 120),
          char_count: charCount,
          storage_path: storagePath,
          audio_url: audioUrl,
          mime_type: 'audio/mpeg',
          hit_count: 1,
          last_accessed_at: new Date().toISOString(),
        },
        { onConflict: 'text_hash,voice_id,model_id' },
      )
      .select('id')
      .single();

    if (cacheInsertErr) {
      console.warn('[TTS] Gagal menyimpan metadata tts_cache:', cacheInsertErr.message);
    }

    // Catat penggunaan karakter ElevenLabs ke usage_events
    void supabase.from('usage_events').insert({
      session_id: sessionId ?? null,
      provider: 'tts',
      metric: 'tts_chars',
      quantity: charCount,
      est_cost_usd: 0,
    });

    return {
      audioUrl,
      ttsProvider: 'elevenlabs',
      ttsCacheId: cacheRow?.id ?? null,
      charCount,
    };
  } catch (err) {
    console.error('[TTS] Fallback ke browser SpeechSynthesis karena error:', err);
    return {
      audioUrl: null,
      ttsProvider: 'browser',
      ttsCacheId: null,
      charCount,
    };
  }
}
