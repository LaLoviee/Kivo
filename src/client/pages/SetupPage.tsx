import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, ApiError, type InterviewType } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { AudioWaveVisualizer } from '../components/common/AudioWaveVisualizer';
import { ConsentModal } from '../components/common/ConsentModal';
import {
  PixelCheckIcon,
  PixelFileIcon,
  PixelLoaderIcon,
  PixelMessageIcon,
  PixelMicIcon,
  PixelMicOffIcon,
  PixelPenIcon,
  PixelTrashIcon,
  PixelUploadIcon,
  PixelVolumeIcon,
} from '../components/common/PixelIcons';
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
      setError('Masukkan posisi atau jobdesk minimal 2 karakter.');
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
        <PixelLoaderIcon className="w-5 h-5 studio-accent-text" />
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

      <main id="main-content" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <h1 className="fluid-page-title font-bold">Setup wawancara</h1>

        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-5 min-w-0">
            {/* Format */}
            <section className="studio-surface p-5 sm:p-6 space-y-4">
              <h2 className="font-display text-base font-bold">Format wawancara</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INTERVIEW_TYPES.map((item) => {
                    const active = interviewType === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setInterviewType(item.id)}
                        className={`text-left p-4 min-h-[48px] ${
                          active ? 'studio-btn-active' : 'studio-btn-secondary'
                        }`}
                      >
                        <div className="font-display font-bold text-sm">{item.title}</div>
                        <p className={`text-xs mt-0.5 ${active ? 'opacity-90 font-medium' : 'studio-muted'}`}>
                          {item.desc}
                        </p>
                      </button>
                    );
                  })}
              </div>
            </section>

            {/* Jobdesk & Pengaturan */}
            <section className="studio-surface p-5 sm:p-6 space-y-5">
              <h2 className="font-display text-base font-bold">Posisi &amp; pengaturan</h2>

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
                          className={`min-h-[44px] px-3.5 py-2 font-display text-xs font-bold ${
                            selected ? 'studio-btn-active' : 'studio-btn-secondary'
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
                      className={`min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 font-display text-xs font-bold ${
                        isCustomRole || (roleTitle.trim().length > 0 && !activePreset)
                          ? 'studio-btn-active'
                          : 'studio-btn-secondary'
                      }`}
                    >
                      <PixelPenIcon className="w-3.5 h-3.5" />
                      Custom jobdesk
                    </button>
                  </div>

                  <div>
                    <label
                      htmlFor="role-title"
                      className="block font-display text-xs font-bold studio-muted mb-1.5"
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
                      placeholder="QA Engineer, HR Generalist"
                      className="w-full min-h-[48px] px-4 py-2.5 studio-elevated text-sm font-medium"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  <div>
                    <label
                      htmlFor="exp-level"
                      className="block font-display text-xs font-bold studio-muted mb-1.5"
                    >
                      Level
                    </label>
                    <select
                      id="exp-level"
                      value={expLevel}
                      onChange={(e) => setExpLevel(e.target.value)}
                      className="w-full min-h-[48px] px-3.5 py-2 studio-elevated text-sm font-semibold"
                    >
                      {EXPERIENCE_LEVELS.map((lvl) => (
                        <option key={lvl.id} value={lvl.id}>
                          {lvl.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <fieldset>
                    <legend className="block font-display text-xs font-bold studio-muted mb-1.5">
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
                          className={`min-h-[48px] px-2 font-display text-xs font-bold ${
                            language === lang.id ? 'studio-btn-active' : 'studio-btn-secondary'
                          }`}
                        >
                          {lang.label}
                        </button>
                      ))}
                    </div>
                  </fieldset>

                  <fieldset>
                    <legend className="block font-display text-xs font-bold studio-muted mb-1.5">
                      Durasi
                    </legend>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'short' as const, count: 4 },
                        { id: 'standard' as const, count: 6 },
                      ].map((len) => (
                        <button
                          key={len.id}
                          type="button"
                          aria-pressed={lengthMode === len.id}
                          onClick={() => setLengthMode(len.id)}
                          className={`min-h-[48px] px-2 font-display text-xs font-bold ${
                            lengthMode === len.id ? 'studio-btn-active' : 'studio-btn-secondary'
                          }`}
                        >
                          <span className="font-mono">{len.count}</span> soal
                        </button>
                      ))}
                    </div>
                  </fieldset>
                </div>
            </section>

            {/* Upload File CV & Jobdesk Opsional */}
            <section className="studio-surface p-5 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-bold">CV &amp; detail jobdesk (opsional)</h2>
                  <span className="px-2.5 py-1 studio-panel text-xs font-bold studio-muted">
                    PDF / DOCX / TXT / MD
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label
                      htmlFor="cv-file-input"
                      className="block font-display text-xs font-bold studio-muted"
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
                      <div className="studio-panel p-3.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <PixelFileIcon className="w-5 h-5 studio-accent-text" />
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate">{cvFileInfo.fileName}</p>
                            <p className="text-xs studio-muted">
                              <span className="font-mono tabular-nums">{cvFileInfo.charCount}</span> karakter
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={handleRemoveCv}
                          aria-label="Hapus file CV"
                          className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center studio-btn-coral shrink-0"
                        >
                          <PixelTrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={cvParsing}
                        onClick={() => cvInputRef.current?.click()}
                        className="w-full min-h-[116px] border-dashed studio-btn-secondary p-4 flex flex-col items-center justify-center gap-2 text-center"
                      >
                        {cvParsing ? (
                          <>
                            <PixelLoaderIcon className="w-5 h-5 studio-accent-text" />
                            <span className="font-display text-xs font-bold">Mengekstrak teks CV...</span>
                          </>
                        ) : (
                          <>
                            <PixelUploadIcon className="w-5 h-5 studio-accent-text" />
                            <span className="font-display text-xs font-bold">Pilih file CV</span>
                            <span className="text-xs studio-muted">PDF, DOCX, TXT, MD</span>
                          </>
                        )}
                      </button>
                    )}

                    {cvError && (
                      <p
                        role="alert"
                        className="text-xs font-semibold studio-alert-error p-3"
                      >
                        {cvError}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor="jd-text"
                      className="block font-display text-xs font-bold studio-muted"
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
                          ? 'Masalah, solusi, dan target pengguna'
                          : 'Tanggung jawab atau requirement khusus'
                      }
                      className="w-full px-3.5 py-2.5 studio-elevated text-sm"
                    />
                  </div>
                </div>
            </section>
          </div>

          {/* Sticky Hardware Check & Launch */}
          <div className="lg:col-span-4 min-w-0">
            <section className="studio-card overflow-hidden lg:sticky lg:top-24">
              <div className="brick-stud-bar" aria-hidden="true" />
              <div className="p-5 space-y-4">
                <div className="flex items-center justify-between border-b-2 border-[var(--border-divider)] pb-3">
                  <h2 className="font-display text-base font-bold">Cek perangkat</h2>
                  <span className="px-2.5 py-1 studio-badge-coral font-display text-xs font-bold">
                    {selectedTypeObj?.title}
                  </span>
                </div>

                <div className="flex flex-col items-center studio-stage py-3 px-3 gap-2">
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

                  {(isSpeaking || micStatus === 'testing') && (
                    <AudioWaveVisualizer
                      mode={isSpeaking ? 'ai' : 'user'}
                      level={micLevel}
                      className="w-full max-w-[200px]"
                    />
                  )}
                </div>

                <fieldset>
                  <legend className="block font-display text-xs font-bold studio-muted mb-1.5">
                    Mode jawab awal
                  </legend>
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      aria-pressed={inputMode === 'voice'}
                      disabled={!consent.audioRecording}
                      onClick={() => setInputMode('voice')}
                      className={`min-h-[44px] flex items-center justify-center gap-1.5 font-display text-xs font-bold disabled:opacity-50 ${
                        inputMode === 'voice' ? 'studio-btn-active' : 'studio-btn-secondary'
                      }`}
                    >
                      <PixelMicIcon className="w-4 h-4" />
                      Mikrofon
                    </button>
                    <button
                      type="button"
                      aria-pressed={inputMode === 'text'}
                      onClick={() => setInputMode('text')}
                      className={`min-h-[44px] flex items-center justify-center gap-1.5 font-display text-xs font-bold ${
                        inputMode === 'text' ? 'studio-btn-active' : 'studio-btn-secondary'
                      }`}
                    >
                      <PixelMessageIcon className="w-4 h-4" />
                      Teks
                    </button>
                  </div>
                </fieldset>

                <div className="space-y-3 pt-2 border-t-2 border-[var(--border-divider)]">
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handleStartMicTest}
                      className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 font-display text-xs font-bold ${
                        micStatus === 'testing' ? 'studio-btn-coral' : 'studio-btn-secondary'
                      }`}
                    >
                      {micStatus === 'testing' ? (
                        <>
                          <PixelMicOffIcon className="w-4 h-4" />
                          Stop mic
                        </>
                      ) : (
                        <>
                          <PixelMicIcon className="w-4 h-4 studio-accent-text" />
                          Tes mic
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={handleTestSpeaker}
                      className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3 py-2 studio-btn-secondary font-display text-xs font-bold"
                    >
                      <PixelVolumeIcon className="w-4 h-4" />
                      Tes suara
                    </button>
                  </div>

                  {micStatus === 'ok' && (
                    <p className="inline-flex items-center gap-1.5 text-xs studio-accent-text font-bold">
                      <PixelCheckIcon className="w-4 h-4" /> Mikrofon siap digunakan.
                    </p>
                  )}

                  {micError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold studio-alert-error p-2.5"
                    >
                      {micError}
                    </p>
                  )}
                </div>

                {error && (
                  <p
                    role="alert"
                    className="text-xs font-semibold studio-alert-error p-3"
                  >
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting || cvParsing}
                  className="w-full min-h-[48px] py-3 studio-btn-volt disabled:opacity-60 font-display font-bold text-sm"
                >
                  {submitting ? 'Menyiapkan sesi...' : 'Mulai Wawancara'}
                </button>
              </div>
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
