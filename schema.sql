-- ============================================================================
-- AI Mock Interviewer (Zero-Cost AI Stack) - Supabase PostgreSQL Schema
-- ============================================================================
-- Jalankan file ini di Supabase SQL Editor.
-- Mencakup: Enum, Tabel Utama (invite_codes, interview_sessions,
-- interview_turns, tts_cache, dll.), Storage Buckets, dan Row Level Security.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. ENUMS
-- ----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE interview_type AS ENUM (
        'hr_behavioral',
        'technical',
        'case_study',
        'startup_pitching'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE language_code AS ENUM ('id', 'en');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE session_status AS ENUM (
        'draft',
        'active',
        'paused',
        'completed',
        'aborted',
        'expired'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE speaker_role AS ENUM ('ai', 'user');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE input_type AS ENUM ('voice', 'text');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE turn_intent AS ENUM ('question', 'follow_up', 'greeting', 'closing');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE audio_kind AS ENUM ('user_answer', 'ai_tts_cache');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE provider_kind AS ENUM ('llm', 'stt', 'tts');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE consent_type AS ENUM ('data_processing', 'audio_recording');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- ----------------------------------------------------------------------------
-- 2. TABLES
-- ----------------------------------------------------------------------------

-- 2.1 Invite Codes (Kontrol akses & kuota tanpa login)
CREATE TABLE IF NOT EXISTS public.invite_codes (
    id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code_hash           text UNIQUE NOT NULL,          -- HMAC-SHA256 dengan INVITE_CODE_PEPPER
    code_hint           text NOT NULL,                 -- 4 karakter terakhir untuk identifikasi admin
    label               text,                          -- Mis. "Recruiter X", "Demo Portfolio"
    max_sessions        int NOT NULL DEFAULT 3,
    sessions_used       int NOT NULL DEFAULT 0,
    max_devices         int NOT NULL DEFAULT 2,
    max_session_minutes int NOT NULL DEFAULT 20,
    expires_at          timestamptz,
    is_active           boolean NOT NULL DEFAULT true,
    revoked_at          timestamptz,
    created_at          timestamptz NOT NULL DEFAULT now(),
    last_used_at        timestamptz
);

CREATE INDEX IF NOT EXISTS idx_invite_codes_active ON public.invite_codes (is_active, expires_at);

-- 2.2 Participants (Pelacakan perangkat per kode undangan)
CREATE TABLE IF NOT EXISTS public.participants (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invite_code_id    uuid NOT NULL REFERENCES public.invite_codes(id) ON DELETE CASCADE,
    device_token_hash text UNIQUE NOT NULL,            -- Hash dari cookie httpOnly
    ip_hash           text,                            -- Hash dengan salt harian (bukan IP mentah)
    ua_summary        text,
    created_at        timestamptz NOT NULL DEFAULT now(),
    last_seen_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_participants_invite_code ON public.participants (invite_code_id);

-- 2.3 Consent Logs (Persetujuan eksplisit sebelum merekam/memproses data)
CREATE TABLE IF NOT EXISTS public.consent_logs (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invite_code_id uuid NOT NULL REFERENCES public.invite_codes(id) ON DELETE CASCADE,
    participant_id uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    consent_type   consent_type NOT NULL,
    policy_version text NOT NULL,
    granted        boolean NOT NULL,
    created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_consent_logs_participant ON public.consent_logs (participant_id, consent_type);

-- 2.4 Interview Sessions
CREATE TABLE IF NOT EXISTS public.interview_sessions (
    id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invite_code_id     uuid NOT NULL REFERENCES public.invite_codes(id) ON DELETE CASCADE,
    participant_id     uuid NOT NULL REFERENCES public.participants(id) ON DELETE CASCADE,
    interview_type     interview_type NOT NULL,
    role_title         text NOT NULL CHECK (char_length(role_title) <= 120),
    language           language_code NOT NULL DEFAULT 'id',
    length_mode        text NOT NULL DEFAULT 'short' CHECK (length_mode IN ('short', 'standard')),
    input_mode_initial input_type NOT NULL DEFAULT 'voice',
    status             session_status NOT NULL DEFAULT 'draft',
    question_plan      jsonb NOT NULL DEFAULT '[]'::jsonb,
    current_q_index    int NOT NULL DEFAULT 0,
    follow_ups_used    int NOT NULL DEFAULT 0,
    started_at         timestamptz,
    ended_at           timestamptz,
    duration_sec       int NOT NULL DEFAULT 0,
    tts_chars_used     int NOT NULL DEFAULT 0,
    stt_seconds_used   numeric(10,2) NOT NULL DEFAULT 0,
    llm_tokens_in      int NOT NULL DEFAULT 0,
    llm_tokens_out     int NOT NULL DEFAULT 0,
    quota_consumed     boolean NOT NULL DEFAULT false, -- True saat pertanyaan ke-1 terkirim
    retention_until    timestamptz NOT NULL DEFAULT (now() + interval '90 days'),
    deleted_at         timestamptz,
    created_at         timestamptz NOT NULL DEFAULT now(),
    updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_sessions_invite_code ON public.interview_sessions (invite_code_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_status ON public.interview_sessions (status) WHERE deleted_at IS NULL;

-- 2.5 Session Inputs (Teks CV / JD / Pitch Summary, retensi 30 hari)
CREATE TABLE IF NOT EXISTS public.session_inputs (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      uuid UNIQUE NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
    cv_text_enc     bytea,                             -- Terenkripsi AES-256-GCM di server (setelah PII disanitasi)
    jd_text_enc     bytea,                             -- Atau ringkasan ide untuk startup_pitching
    cv_char_count   int NOT NULL DEFAULT 0 CHECK (cv_char_count <= 10000),
    jd_char_count   int NOT NULL DEFAULT 0 CHECK (jd_char_count <= 10000),
    context_summary jsonb,                             -- Ringkasan terstruktur untuk prompt LLM
    purge_at        timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
    created_at      timestamptz NOT NULL DEFAULT now()
);

-- 2.6 Interview Turns (Percakapan AI <-> User)
CREATE TABLE IF NOT EXISTS public.interview_turns (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id        uuid NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
    turn_index        int NOT NULL,
    speaker           speaker_role NOT NULL,
    intent            turn_intent,                     -- Untuk giliran AI
    input_type        input_type,                      -- Untuk giliran User (voice / text)
    text              text NOT NULL,
    word_timings      jsonb,                           -- Opsional: [{w, start, end, conf}]
    stt_confidence    numeric(4,3),
    mascot_expression text,                            -- neutral, smiling, listening, thinking, curious, appreciating
    tts_provider      text,                            -- 'elevenlabs', 'cache', 'browser', 'static', 'none'
    tts_cache_id      uuid,                            -- Referensi opsional ke tts_cache
    duration_ms       int NOT NULL DEFAULT 0,
    word_count        int NOT NULL DEFAULT 0,
    started_at        timestamptz NOT NULL DEFAULT now(),
    ended_at          timestamptz,
    UNIQUE (session_id, turn_index)
);

CREATE INDEX IF NOT EXISTS idx_interview_turns_session ON public.interview_turns (session_id, turn_index);

-- 2.7 TTS Cache (Hash teks -> URL audio ElevenLabs di Supabase Storage)
CREATE TABLE IF NOT EXISTS public.tts_cache (
    id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    text_hash        text NOT NULL,                    -- SHA-256(normalized_text + voice_id + model_id + language)
    voice_id         text NOT NULL,
    model_id         text NOT NULL DEFAULT 'eleven_flash_v2_5',
    language         language_code NOT NULL DEFAULT 'id',
    text_preview     text,                             -- 120 karakter pertama untuk debugging
    char_count       int NOT NULL,
    storage_path     text NOT NULL,                    -- Path di bucket 'tts-cache'
    audio_url        text NOT NULL,                    -- Public/CDN URL dari Supabase Storage
    mime_type        text NOT NULL DEFAULT 'audio/mpeg',
    hit_count        int NOT NULL DEFAULT 1,
    created_at       timestamptz NOT NULL DEFAULT now(),
    last_accessed_at timestamptz NOT NULL DEFAULT now(),
    UNIQUE (text_hash, voice_id, model_id)
);

CREATE INDEX IF NOT EXISTS idx_tts_cache_lookup ON public.tts_cache (text_hash, voice_id, model_id);

-- 2.8 Audio Assets (Rekaman suara jawaban user, bucket privat, retensi 30 hari)
CREATE TABLE IF NOT EXISTS public.audio_assets (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      uuid NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
    turn_id         uuid REFERENCES public.interview_turns(id) ON DELETE SET NULL,
    kind            audio_kind NOT NULL DEFAULT 'user_answer',
    storage_path    text NOT NULL,                     -- Path di bucket privat 'interview-audio'
    mime_type       text NOT NULL,
    size_bytes      int NOT NULL DEFAULT 0,
    duration_ms     int NOT NULL DEFAULT 0,
    retention_until timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
    deleted_at      timestamptz,
    created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audio_assets_session ON public.audio_assets (session_id);

-- 2.9 Scorecards
CREATE TABLE IF NOT EXISTS public.scorecards (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id      uuid UNIQUE NOT NULL REFERENCES public.interview_sessions(id) ON DELETE CASCADE,
    overall_score   numeric(5,2) NOT NULL CHECK (overall_score >= 0 AND overall_score <= 100),
    content_score   numeric(5,2) CHECK (content_score >= 0 AND content_score <= 100),
    delivery_score  numeric(5,2) CHECK (delivery_score >= 0 AND delivery_score <= 100),
    fit_score       numeric(5,2) CHECK (fit_score >= 0 AND fit_score <= 100),
    weights         jsonb NOT NULL,                    -- Mis. {"content": 0.4, "delivery": 0.3, "fit": 0.3}
    summary         text NOT NULL,
    strengths       jsonb NOT NULL DEFAULT '[]'::jsonb,
    improvements    jsonb NOT NULL DEFAULT '[]'::jsonb,
    rubric_version  text NOT NULL DEFAULT 'v1.0',
    model_name      text NOT NULL,
    confidence_note text,
    created_at      timestamptz NOT NULL DEFAULT now()
);

-- 2.10 Turn Feedback (Umpan balik & improved_answer per jawaban user)
CREATE TABLE IF NOT EXISTS public.turn_feedback (
    id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    scorecard_id    uuid NOT NULL REFERENCES public.scorecards(id) ON DELETE CASCADE,
    turn_id         uuid NOT NULL REFERENCES public.interview_turns(id) ON DELETE CASCADE,
    content_score   numeric(5,2),
    delivery_score  numeric(5,2),
    fit_score       numeric(5,2),
    feedback        text NOT NULL,
    improved_answer text NOT NULL,
    metrics         jsonb NOT NULL DEFAULT '{}'::jsonb -- {wpm, filler_per_100w, long_pauses, answer_sec, star_coverage}
);

CREATE INDEX IF NOT EXISTS idx_turn_feedback_scorecard ON public.turn_feedback (scorecard_id);

-- 2.11 Usage Events (Monitoring kuota & kill-switch tanpa menyimpan isi percakapan)
CREATE TABLE IF NOT EXISTS public.usage_events (
    id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    session_id   uuid REFERENCES public.interview_sessions(id) ON DELETE SET NULL,
    provider     provider_kind NOT NULL,
    metric       text NOT NULL,                        -- 'tokens_in', 'tokens_out', 'tts_chars', 'stt_seconds'
    quantity     numeric NOT NULL,
    est_cost_usd numeric(10,5) NOT NULL DEFAULT 0,
    created_at   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_usage_events_created ON public.usage_events (created_at);

-- 2.12 Auth Attempts (Brute-force protection kode undangan)
CREATE TABLE IF NOT EXISTS public.auth_attempts (
    id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    ip_hash           text NOT NULL,
    device_token_hash text,
    success           boolean NOT NULL,
    created_at        timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip ON public.auth_attempts (ip_hash, created_at DESC);

-- 2.13 Deletion Requests (Audit hak hapus data user)
CREATE TABLE IF NOT EXISTS public.deletion_requests (
    id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    invite_code_id uuid NOT NULL REFERENCES public.invite_codes(id) ON DELETE CASCADE,
    scope          text NOT NULL CHECK (scope IN ('session', 'all')),
    session_id     uuid,
    requested_at   timestamptz NOT NULL DEFAULT now(),
    completed_at   timestamptz
);

-- 2.14 System Settings (Kill-switch & konfigurasi global)
CREATE TABLE IF NOT EXISTS public.system_settings (
    key        text PRIMARY KEY,
    value      jsonb NOT NULL,
    updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.system_settings (key, value) VALUES
    ('kill_switch', '{"enabled": false, "reason": null}'::jsonb),
    ('daily_tts_char_limit', '{"limit": 10000}'::jsonb),
    ('daily_llm_token_limit', '{"limit": 500000}'::jsonb),
    ('policy_version', '{"version": "2026-12-03"}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. STORAGE BUCKETS & POLICIES
-- ----------------------------------------------------------------------------

-- Bucket 1: 'tts-cache' (Public read untuk audio AI yang sudah di-cache agar cepat & hemat kuota)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'tts-cache',
    'tts-cache',
    true,
    5242880, -- 5 MB max per file
    ARRAY['audio/mpeg', 'audio/mp3', 'audio/wav']
)
ON CONFLICT (id) DO NOTHING;

-- Bucket 2: 'interview-audio' (Privat untuk rekaman suara user, akses hanya via signed URL backend)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'interview-audio',
    'interview-audio',
    false,
    15728640, -- 15 MB max per file
    ARRAY['audio/webm', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/wav']
)
ON CONFLICT (id) DO NOTHING;

-- Storage RLS Policies
DROP POLICY IF EXISTS "Public read tts-cache" ON storage.objects;
CREATE POLICY "Public read tts-cache"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'tts-cache');

DROP POLICY IF EXISTS "Service role manage tts-cache" ON storage.objects;
CREATE POLICY "Service role manage tts-cache"
    ON storage.objects FOR ALL
    TO service_role
    USING (bucket_id = 'tts-cache')
    WITH CHECK (bucket_id = 'tts-cache');

DROP POLICY IF EXISTS "Service role manage interview-audio" ON storage.objects;
CREATE POLICY "Service role manage interview-audio"
    ON storage.objects FOR ALL
    TO service_role
    USING (bucket_id = 'interview-audio')
    WITH CHECK (bucket_id = 'interview-audio');

-- ----------------------------------------------------------------------------
-- 4. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------
-- Semua akses database dari aplikasi dilakukan oleh Express Backend menggunakan
-- SUPABASE_SERVICE_ROLE_KEY (yang mem-bypass RLS secara aman di server).
-- Mengaktifkan RLS di semua tabel tanpa policy terbuka untuk role 'anon'
-- memastikan data sensitif (kode undangan, CV, transkrip, scorecard) tidak
-- pernah bisa diakses langsung dari browser menggunakan anon key.

ALTER TABLE public.invite_codes       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.participants       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_logs       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.session_inputs     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_turns    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tts_cache          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audio_assets       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.scorecards         ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.turn_feedback      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usage_events       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.auth_attempts      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_requests  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.system_settings    ENABLE ROW LEVEL SECURITY;

-- Policy eksplisit untuk service_role (backend)
DO $$
DECLARE
    tbl text;
BEGIN
    FOREACH tbl IN ARRAY ARRAY[
        'invite_codes', 'participants', 'consent_logs', 'interview_sessions',
        'session_inputs', 'interview_turns', 'tts_cache', 'audio_assets',
        'scorecards', 'turn_feedback', 'usage_events', 'auth_attempts',
        'deletion_requests', 'system_settings'
    ]
    LOOP
        EXECUTE format('DROP POLICY IF EXISTS "service_role_all_%s" ON public.%I;', tbl, tbl);
        EXECUTE format(
            'CREATE POLICY "service_role_all_%s" ON public.%I FOR ALL TO service_role USING (true) WITH CHECK (true);',
            tbl, tbl
        );
    END LOOP;
END $$;

-- tts_cache boleh dibaca publik (hanya berisi hash + URL audio frasa pewawancara)
DROP POLICY IF EXISTS "anon_read_tts_cache" ON public.tts_cache;
CREATE POLICY "anon_read_tts_cache"
    ON public.tts_cache FOR SELECT
    TO anon, authenticated
    USING (true);
