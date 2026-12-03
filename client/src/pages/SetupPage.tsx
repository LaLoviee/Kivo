import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  FileText,
  FileUp,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  PenLine,
  Trash2,
  Volume2,
} from 'lucide-react';
import { api, ApiError, type InterviewType } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { ConsentModal } from '../components/common/ConsentModal';
import { MascotAnimal } from '../components/mascot/MascotAnimal';
import { useAuth } from '../context/AuthContext';
import { useLipSyncPlayer } from '../hooks/useLipSyncPlayer';

const INTERVIEW_TYPES: Array<{
  id: InterviewType;
  title: string;
  desc: string;
}> = [
  { id: 'hr_behavioral', title: 'HR Behavioral', desc: 'Pengalaman & STAR' },
  { id: 'technical', title: 'Technical / Role', desc: 'Konsep & trade-off' },
  { id: 'case_study', title: 'Case Study', desc: 'Analisis & metrik' },
  { id: 'startup_pitching', title: 'Startup Pitching', desc: 'Masalah & traksi' },
];

const ROLE_PRESETS = [
  'Software Engineer',
  'Product Manager',
  'Data Analyst',
  'UI/UX Designer',
  'Business Development',
];

const EXPERIENCE_LEVELS = [
  { id: 'Fresh Graduate', label: 'Fresh Grad' },
  { id: 'Junior (1-2 thn)', label: 'Junior (1-2 thn)' },
  { id: 'Mid-Level (3-5 thn)', label: 'Mid-Level (3-5 thn)' },
  { id: 'Senior (5+ thn)', label: 'Senior (5+ thn)' },
];

export const SetupPage: React.FC = () => {
  const navigate = useNavigate();
  const { loading: authLoading, authenticated, consent, refreshAuth } = useAuth();
  const { isSpeaking, mouthShape, playAudio, stopPlayback, unlockAudio } =
    useLipSyncPlayer();

  const [interviewType, setInterviewType] = useState<InterviewType>('hr_behavioral');
  const [roleTitle, setRoleTitle] = useState('');
  const [isCustomRole, setIsCustomRole] = useState(false);
  const [expLevel, setExpLevel] = useState('Fresh Graduate');
  const [language, setLanguage] = useState<'id' | 'en'>('id');
  const [lengthMode, setLengthMode] = useState<'short' | 'standard'>('short');
  const [inputMode, setInputMode] = useState<'voice' | 'text'>('voice');

  const [cvText, setCvText] = useState('');
  const [cvFileInfo, setCvFileInfo] = useState<{
    fileName: string;
    charCount: number;
  } | null>(null);
  const [cvParsing, setCvParsing] = useState(false);
  const [cvError, setCvError] = useState<string | null>(null);
  const cvInputRef = useRef<HTMLInputElement | null>(null);

  const [jdText, setJdText] = useState('');

  const [micStatus, setMicStatus] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [micLevel, setMicLevel] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const micRafRef = useRef<number | null>(null);
  const micCtxRef = useRef<AudioContext | null>(null);
  const roleInputRef = useRef<HTMLInputElement | null>(null);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConsentModal, setShowConsentModal] = useState(false);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      navigate('/');
    } else if (!authLoading && authenticated && !consent.dataProcessing) {
      setShowConsentModal(true);
    }
  }, [authLoading, authenticated, consent.dataProcessing, navigate]);

  useEffect(() => {
    if (!consent.audioRecording && inputMode === 'voice') {
      setInputMode('text');
    }
  }, [consent.audioRecording, inputMode]);

  const stopMicTest = () => {
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (micCtxRef.current) {
      void micCtxRef.current.close();
      micCtxRef.current = null;
    }
    setMicLevel(0);
  };

  useEffect(() => {
    return () => {
      stopMicTest();
      stopPlayback();
    };
  }, [stopPlayback]);

  const handleSelectPreset = (preset: string) => {
    setIsCustomRole(false);
    setRoleTitle(preset);
    setError(null);
  };

  const handleSelectCustomRole = () => {
    setIsCustomRole(true);
    if (ROLE_PRESETS.includes(roleTitle)) {
      setRoleTitle('');
    }
    window.setTimeout(() => roleInputRef.current?.focus(), 30);
  };

  const handleCvFileChange = async (file: File | undefined) => {
    if (!file) return;
    setCvError(null);
    setCvParsing(true);
    try {
      const res = await api.parseCvFile(file);
      setCvText(res.text);
      setCvFileInfo({ fileName: res.fileName, charCount: res.charCount });
    } catch (err) {
      setCvFileInfo(null);
      setCvText('');
      setCvError(
        err instanceof ApiError
          ? err.message
          : 'Gagal membaca file CV. Gunakan PDF, DOCX, atau TXT.',
      );
    } finally {
      setCvParsing(false);
    }
  };

  const handleRemoveCv = () => {
    setCvText('');
    setCvFileInfo(null);
    setCvError(null);
    if (cvInputRef.current) {
      cvInputRef.current.value = '';
    }
  };

  const handleStartMicTest = async () => {
    if (micStatus === 'testing') {
      stopMicTest();
      setMicStatus('ok');
      return;
    }

    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      micStreamRef.current = stream;

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      micCtxRef.current = ctx;

      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicStatus('testing');

      const tick = () => {
        analyser.getByteFrequencyData(data);
        const avg = data.reduce((a, b) => a + b, 0) / Math.max(1, data.length);
        setMicLevel(Math.min(100, Math.round(avg * 1.8)));
        micRafRef.current = requestAnimationFrame(tick);
      };
      micRafRef.current = requestAnimationFrame(tick);
    } catch (err) {
      setMicStatus('error');
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Izin mikrofon ditolak. Lanjutkan dengan mode teks.'
          : 'Mikrofon tidak ditemukan.';
      setMicError(msg);
      setInputMode('text');
    }
  };

  const handleTestSpeaker = async () => {
    await unlockAudio();
    const text =
      language === 'id'
        ? 'Halo! Suara dan mikrofon siap untuk latihan.'
        : 'Hello! Audio and microphone are ready.';
    await playAudio(null, text, language);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanRole = roleTitle.trim();
    if (cleanRole.length < 2) {
      setError('Masukkan posisi / jobdesk minimal 2 karakter.');
      return;
    }

    if (inputMode === 'voice' && !consent.audioRecording) {
      setError('Perekaman audio belum disetujui. Pilih mode teks.');
      return;
    }

    stopMicTest();
    stopPlayback();
    setSubmitting(true);
    setError(null);

    const combinedRole = `${cleanRole} (${expLevel})`.slice(0, 120);

    try {
      const { session } = await api.createSession({
        interview_type: interviewType,
        role_title: combinedRole,
        language,
        length_mode: lengthMode,
        input_mode_initial: inputMode,
        cv_text: cvText.trim() || undefined,
        jd_text: jdText.trim() || undefined,
      });

      navigate(`/sesi/${session.id}`);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Gagal membuat sesi wawancara.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 studio-canvas text-sm studio-muted">
        <Loader2 className="w-5 h-5 animate-spin studio-accent-text" aria-hidden="true" />
        <span>Memeriksa status akses studio...</span>
      </div>
    );
  }

  const selectedTypeObj = INTERVIEW_TYPES.find((t) => t.id === interviewType);
  const activePreset = !isCustomRole && ROLE_PRESETS.includes(roleTitle) ? roleTitle : null;

  return (
    <div className="min-h-screen studio-canvas pb-16">
      <a href="#main-content" className="skip-link">
        Lewati ke pengaturan wawancara
      </a>

      <AppHeader variant="app" />

      <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-5">
        <h1 className="fluid-page-title font-bold">Setup wawancara</h1>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* 1. Format */}
            <section className="studio-card rounded-xl p-5 space-y-3.5">
              <h2 className="text-sm font-bold">1. Format wawancara</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {INTERVIEW_TYPES.map((item) => {
                  const active = interviewType === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setInterviewType(item.id)}
                      className={`text-left p-3.5 min-h-[44px] rounded-lg transition-colors duration-150 ${
                        active
                          ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                          : 'studio-btn-secondary'
                      }`}
                    >
                      <div className="font-bold text-sm">{item.title}</div>
                      <p className={`text-xs mt-0.5 ${active ? 'opacity-85' : 'studio-muted'}`}>
                        {item.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* 2. Jobdesk & Pengaturan */}
            <section className="studio-card rounded-xl p-5 space-y-4">
              <h2 className="text-sm font-bold">2. Posisi / jobdesk & pengaturan</h2>

              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {ROLE_PRESETS.map((preset) => {
                    const selected = activePreset === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => handleSelectPreset(preset)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-bold transition-colors duration-150 ${
                          selected
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                            : 'studio-btn-secondary'
                        }`}
                      >
                        {preset}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    aria-pressed={isCustomRole || (roleTitle.trim().length > 0 && !activePreset)}
                    onClick={handleSelectCustomRole}
                    className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold transition-colors duration-150 ${
                      isCustomRole || (roleTitle.trim().length > 0 && !activePreset)
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                        : 'studio-btn-secondary'
                    }`}
                  >
                    <PenLine className="w-3.5 h-3.5" aria-hidden="true" />
                    Custom jobdesk
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="role-title"
                    className="block text-xs font-semibold studio-muted mb-1.5"
                  >
                    Nama posisi / jobdesk
                  </label>
                  <input
                    ref={roleInputRef}
                    id="role-title"
                    type="text"
                    value={roleTitle}
                    onChange={(e) => {
                      const val = e.target.value;
                      setRoleTitle(val);
                      setIsCustomRole(!ROLE_PRESETS.includes(val));
                    }}
                    maxLength={90}
                    placeholder="Ketik jobdesk custom (mis. QA Engineer, HR Generalist)"
                    className="w-full min-h-[44px] px-3.5 py-2.5 rounded-lg studio-elevated text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 pt-1">
                <div>
                  <label
                    htmlFor="exp-level"
                    className="block text-xs font-semibold studio-muted mb-1.5"
                  >
                    Level
                  </label>
                  <select
                    id="exp-level"
                    value={expLevel}
                    onChange={(e) => setExpLevel(e.target.value)}
                    className="w-full min-h-[44px] px-3 py-2 rounded-lg studio-elevated text-sm"
                  >
                    {EXPERIENCE_LEVELS.map((lvl) => (
                      <option key={lvl.id} value={lvl.id}>
                        {lvl.label}
                      </option>
                    ))}
                  </select>
                </div>

                <fieldset>
                  <legend className="block text-xs font-semibold studio-muted mb-1.5">
                    Bahasa
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'id' as const, label: 'Indonesia' },
                      { id: 'en' as const, label: 'English' },
                    ].map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        aria-pressed={language === lang.id}
                        onClick={() => setLanguage(lang.id)}
                        className={`min-h-[44px] px-2 rounded-lg text-xs font-bold transition-colors duration-150 ${
                          language === lang.id
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                            : 'studio-btn-secondary'
                        }`}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </fieldset>

                <fieldset>
                  <legend className="block text-xs font-semibold studio-muted mb-1.5">
                    Durasi
                  </legend>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { id: 'short' as const, label: '4 soal' },
                      { id: 'standard' as const, label: '6 soal' },
                    ].map((len) => (
                      <button
                        key={len.id}
                        type="button"
                        aria-pressed={lengthMode === len.id}
                        onClick={() => setLengthMode(len.id)}
                        className={`min-h-[44px] px-2 rounded-lg text-xs font-bold transition-colors duration-150 ${
                          lengthMode === len.id
                            ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                            : 'studio-btn-secondary'
                        }`}
                      >
                        {len.label}
                      </button>
                    ))}
                  </div>
                </fieldset>
              </div>
            </section>

            {/* 3. Upload File CV & Jobdesk Opsional */}
            <section className="studio-card rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold">3. Upload CV & detail jobdesk (opsional)</h2>
                <span className="text-xs font-semibold studio-muted">PDF, DOCX, TXT, MD</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label
                    htmlFor="cv-file-input"
                    className="block text-xs font-semibold studio-muted"
                  >
                    File CV (maks. 5 MB)
                  </label>

                  <input
                    ref={cvInputRef}
                    id="cv-file-input"
                    type="file"
                    accept=".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                    onChange={(e) => void handleCvFileChange(e.target.files?.[0])}
                    className="sr-only"
                  />

                  {cvFileInfo ? (
                    <div className="studio-panel rounded-lg p-3.5 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-5 h-5 studio-accent-text shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{cvFileInfo.fileName}</p>
                          <p className="text-xs font-mono studio-muted tabular-nums">
                            {cvFileInfo.charCount} karakter siap
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={handleRemoveCv}
                        aria-label="Hapus file CV"
                        className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg studio-alert-error shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={cvParsing}
                      onClick={() => cvInputRef.current?.click()}
                      className="w-full min-h-[108px] rounded-lg border-dashed studio-btn-secondary p-4 flex flex-col items-center justify-center gap-1.5 text-center transition-colors duration-150"
                    >
                      {cvParsing ? (
                        <>
                          <Loader2 className="w-5 h-5 animate-spin studio-accent-text" aria-hidden="true" />
                          <span className="text-xs font-semibold">Mengekstrak teks CV...</span>
                        </>
                      ) : (
                        <>
                          <FileUp className="w-5 h-5 studio-accent-text" aria-hidden="true" />
                          <span className="text-xs font-bold">Pilih file CV</span>
                          <span className="text-xs studio-muted">PDF, DOCX, atau TXT</span>
                        </>
                      )}
                    </button>
                  )}

                  {cvError && (
                    <p
                      role="alert"
                      className="text-xs studio-alert-error rounded-lg p-2.5"
                    >
                      {cvError}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <label
                    htmlFor="jd-text"
                    className="block text-xs font-semibold studio-muted"
                  >
                    {interviewType === 'startup_pitching'
                      ? `Ringkasan ide (${jdText.length}/10.000)`
                      : `Detail jobdesk / JD (${jdText.length}/10.000)`}
                  </label>
                  <textarea
                    id="jd-text"
                    rows={4}
                    maxLength={10000}
                    value={jdText}
                    onChange={(e) => setJdText(e.target.value)}
                    placeholder={
                      interviewType === 'startup_pitching'
                        ? 'Masalah, solusi, dan target pengguna...'
                        : 'Tulis tanggung jawab atau requirement khusus...'
                    }
                    className="w-full px-3 py-2.5 rounded-lg studio-elevated text-sm"
                  />
                </div>
              </div>
            </section>
          </div>

          {/* Sticky Hardware Check & Launch */}
          <div className="lg:col-span-4 min-w-0">
            <section className="studio-card rounded-xl p-5 space-y-4 lg:sticky lg:top-20">
              <div className="flex items-center justify-between border-b border-[var(--border-divider)] pb-2.5">
                <h2 className="text-sm font-bold">Cek perangkat</h2>
                <span className="text-xs font-semibold studio-muted">
                  {selectedTypeObj?.title}
                </span>
              </div>

              <div className="flex flex-col items-center studio-panel rounded-lg py-2.5">
                <MascotAnimal
                  expression={
                    isSpeaking
                      ? 'greeting'
                      : micStatus === 'testing'
                        ? 'listening'
                        : 'neutral'
                  }
                  mouthShape={mouthShape}
                  isSpeaking={isSpeaking}
                  className="w-32 h-36"
                />
              </div>

              <fieldset>
                <legend className="block text-xs font-semibold studio-muted mb-1.5">
                  Mode jawab awal
                </legend>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={inputMode === 'voice'}
                    disabled={!consent.audioRecording}
                    onClick={() => setInputMode('voice')}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors duration-150 disabled:opacity-50 ${
                      inputMode === 'voice'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                        : 'studio-btn-secondary'
                    }`}
                  >
                    <Mic className="w-4 h-4" aria-hidden="true" />
                    Mikrofon
                  </button>
                  <button
                    type="button"
                    aria-pressed={inputMode === 'text'}
                    onClick={() => setInputMode('text')}
                    className={`min-h-[44px] flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors duration-150 ${
                      inputMode === 'text'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                        : 'studio-btn-secondary'
                    }`}
                  >
                    <MessageSquare className="w-4 h-4" aria-hidden="true" />
                    Teks
                  </button>
                </div>
              </fieldset>

              <div className="space-y-2.5 pt-2 border-t border-[var(--border-divider)]">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={handleStartMicTest}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg studio-btn-secondary text-xs font-semibold"
                  >
                    {micStatus === 'testing' ? (
                      <>
                        <MicOff className="w-4 h-4" aria-hidden="true" />
                        Stop mic
                      </>
                    ) : (
                      <>
                        <Mic className="w-4 h-4 studio-accent-text" aria-hidden="true" />
                        Tes mic
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleTestSpeaker}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg studio-btn-secondary text-xs font-semibold"
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                    Tes suara
                  </button>
                </div>

                {micStatus === 'testing' && (
                  <div className="h-2 w-full rounded-md studio-track overflow-hidden">
                    <div
                      className="h-full studio-track-fill transition-[width] duration-75"
                      style={{ width: `${micLevel}%` }}
                    />
                  </div>
                )}

                {micStatus === 'ok' && (
                  <p className="inline-flex items-center gap-1.5 text-xs studio-accent-text font-semibold">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> Mikrofon siap digunakan.
                  </p>
                )}

                {micError && (
                  <p
                    role="alert"
                    className="text-xs studio-alert-error rounded-lg p-2.5"
                  >
                    {micError}
                  </p>
                )}
              </div>

              {error && (
                <p
                  role="alert"
                  className="text-xs font-medium studio-alert-error rounded-lg p-3"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || cvParsing}
                className="w-full min-h-[44px] py-3 rounded-lg studio-btn-volt disabled:opacity-60 font-bold text-sm transition-colors duration-150"
              >
                {submitting ? 'Menyiapkan sesi...' : 'Mulai Wawancara'}
              </button>
            </section>
          </div>
        </form>
      </main>

      <ConsentModal
        isOpen={showConsentModal}
        onSuccess={async () => {
          setShowConsentModal(false);
          await refreshAuth();
        }}
      />
    </div>
  );
};
