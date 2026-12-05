import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, ApiError, type SessionDetailResponse } from '../api/client';
import { AudioWaveVisualizer } from '../components/common/AudioWaveVisualizer';
import { BrandMark } from '../components/common/BrandMark';
import {
  PixelAlertIcon,
  PixelCheckIcon,
  PixelClockIcon,
  PixelEyeIcon,
  PixelEyeOffIcon,
  PixelFlagIcon,
  PixelHandIcon,
  PixelLoaderIcon,
  PixelMessageIcon,
  PixelMicIcon,
  PixelMoonIcon,
  PixelPauseIcon,
  PixelPlayIcon,
  PixelSendIcon,
  PixelSunIcon,
  PixelVolumeIcon,
} from '../components/common/PixelIcons';
import { MascotAnimal } from '../components/mascot/MascotAnimal';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useInterviewTurn } from '../hooks/useInterviewTurn';

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const InterviewRoomPage: React.FC = () => {
  const { id: sessionId = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { loading: authLoading, authenticated, consent } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [sessionMeta, setSessionMeta] = useState<SessionDetailResponse['session'] | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [metaError, setMetaError] = useState<string | null>(null);

  const [showSubtitle, setShowSubtitle] = useState(true);
  const [manualText, setManualText] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);

  const startedOnceRef = useRef(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      navigate('/');
    }
  }, [authLoading, authenticated, navigate]);

  useEffect(() => {
    if (!sessionId || !authenticated) return;
    let cancelled = false;

    const load = async () => {
      setLoadingMeta(true);
      try {
        const detail = await api.getSessionDetail(sessionId);
        if (cancelled) return;
        if (detail.scorecard) {
          navigate(`/sesi/${sessionId}/hasil`, { replace: true });
          return;
        }
        setSessionMeta(detail.session);
      } catch (err) {
        if (!cancelled) {
          setMetaError(
            err instanceof ApiError ? err.message : 'Gagal memuat sesi wawancara.',
          );
        }
      } finally {
        if (!cancelled) setLoadingMeta(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authenticated, navigate, sessionId]);

  const interview = useInterviewTurn({
    sessionId,
    language: sessionMeta?.language ?? 'id',
    initialInputMode: sessionMeta?.input_mode_initial ?? 'voice',
    audioConsentGranted: consent.audioRecording,
    onFinished: () => {
      navigate(`/sesi/${sessionId}/hasil`, { replace: true });
    },
  });

  useEffect(() => {
    if (sessionMeta && !startedOnceRef.current && interview.turnState === 'IDLE') {
      startedOnceRef.current = true;
      void interview.startSession();
    }
  }, [interview, sessionMeta]);

  useEffect(() => {
    if (interview.turnState === 'IDLE' || interview.turnState === 'ENDED') return;
    const timer = window.setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [interview.turnState]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [interview.turns]);

  if (authLoading || loadingMeta) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center studio-canvas gap-3 studio-muted text-sm p-6">
        <PixelLoaderIcon className="w-6 h-6 studio-accent-text" />
        <span>Menyiapkan ruang wawancara dan pertanyaan pertama...</span>
      </div>
    );
  }

  if (metaError || !sessionMeta) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center studio-canvas p-6 text-center space-y-4">
        <PixelAlertIcon className="w-10 h-10 studio-coral-text" />
        <p className="font-bold">{metaError ?? 'Sesi tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={() => navigate('/mulai')}
          className="min-h-[44px] px-5 py-2.5 studio-btn-volt font-display text-sm font-bold"
        >
          Kembali ke setup
        </button>
      </div>
    );
  }

  const latestAiTurn = [...interview.turns].reverse().find((t) => t.speaker === 'ai');
  const userAnswerCount = interview.turns.filter((t) => t.speaker === 'user').length;

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    const text = manualText.trim();
    setManualText('');
    void interview.submitAnswer(text, 'text');
  };

  const stateLabel = (() => {
    switch (interview.turnState) {
      case 'AI_SPEAKING':
        return 'Kivo berbicara';
      case 'USER_LISTENING':
        return 'Giliran Anda menjawab';
      case 'PROCESSING':
        return interview.isFinishing ? 'Menyusun Scorecard' : 'Memproses jawaban';
      case 'ENDED':
        return 'Sesi selesai';
      default:
        return 'Memulai sesi';
    }
  })();

  const stageWaveMode: 'ai' | 'user' | 'idle' =
    interview.isSpeaking
      ? 'ai'
      : interview.turnState === 'USER_LISTENING' && interview.inputMode === 'voice'
        ? 'user'
        : 'idle';

  return (
    <div className="min-h-[100dvh] flex flex-col studio-canvas overflow-x-hidden">
      <a href="#main-content" className="skip-link">
        Lewati ke ruang wawancara
      </a>

      <header className="studio-header sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block shrink-0">
              <BrandMark />
            </div>
            <span className="hidden sm:inline studio-muted font-bold" aria-hidden="true">
              /
            </span>
            <h1 className="font-display text-sm sm:text-base font-bold truncate min-w-0">
              {sessionMeta.role_title}
            </h1>
          </div>

          <nav aria-label="Kontrol ruang wawancara" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 studio-panel text-xs font-mono font-bold tabular-nums">
              <PixelClockIcon className="w-3.5 h-3.5 studio-muted" />
              {formatElapsed(elapsedSec)}
            </span>

            <span className="px-3 py-1.5 studio-badge-volt text-xs font-mono font-bold tabular-nums">
              {interview.currentQuestion}/{interview.totalQuestions}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center studio-btn-secondary"
            >
              {theme === 'dark' ? (
                <PixelSunIcon className="w-4 h-4" />
              ) : (
                <PixelMoonIcon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitle((v) => !v)}
              aria-label={showSubtitle ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              title={showSubtitle ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center studio-btn-secondary"
            >
              {showSubtitle ? (
                <PixelEyeOffIcon className="w-4 h-4" />
              ) : (
                <PixelEyeIcon className="w-4 h-4" />
              )}
            </button>

            {userAnswerCount >= 1 && (
              <button
                type="button"
                disabled={interview.isFinishing}
                onClick={() => void interview.finishEarly()}
                aria-label="Akhiri sesi dan buat Scorecard"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 studio-btn-coral font-display text-xs font-bold disabled:opacity-50"
              >
                <PixelFlagIcon className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Akhiri</span>
              </button>
            )}
          </nav>
        </div>

        {interview.usingBrowserFallback && (
          <div className="studio-alert-warn border-t-2 border-[var(--border-ink)] px-4 py-1.5 text-center text-xs font-semibold flex items-center justify-center gap-1.5">
            <PixelVolumeIcon className="w-3.5 h-3.5" />
            Suara cadangan browser aktif untuk sesi ini.
          </div>
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
      >
        {/* Pixel Mascot & Lip-Sync Baseplate Stage */}
        <section className="lg:col-span-5 flex flex-col studio-card overflow-hidden min-w-0">
          <div className="brick-stud-bar" aria-hidden="true" />
          <div className="p-4 sm:p-6 flex-1 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-2">
              <span
                role="status"
                aria-live="polite"
                className={`inline-flex items-center gap-2 px-3 py-1 font-display text-xs font-bold ${
                  interview.turnState === 'USER_LISTENING'
                    ? 'studio-badge-volt'
                    : interview.turnState === 'AI_SPEAKING'
                      ? 'studio-badge-coral'
                      : 'studio-panel'
                }`}
              >
                {stateLabel}
              </span>
              <span className="font-mono text-xs font-bold studio-muted">
                {sessionMeta.language === 'id' ? 'ID' : 'EN'}
              </span>
            </div>

            <div className="studio-stage p-4 flex flex-col items-center gap-3">
              <MascotAnimal
                expression={interview.mascotExpression}
                mouthShape={interview.mouthShape}
                isSpeaking={interview.isSpeaking}
                className="w-40 h-44 sm:w-48 sm:h-52 lg:w-56 lg:h-60"
              />

              <AudioWaveVisualizer
                mode={stageWaveMode}
                level={interview.recorder.micLevel}
                className="w-full max-w-[240px]"
              />
            </div>

            <div className="w-full">
              {showSubtitle && latestAiTurn ? (
                <div className="p-3.5 sm:p-4 studio-panel text-sm font-medium leading-relaxed">
                  {latestAiTurn.text}
                </div>
              ) : (
                <div className="p-3 studio-panel studio-muted text-xs font-semibold text-center">
                  Subtitle disembunyikan
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Transcript & Controls */}
        <section className="lg:col-span-7 flex flex-col studio-card overflow-hidden min-h-80 lg:max-h-[78dvh] min-w-0">
          <div className="brick-stud-bar" aria-hidden="true" />
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3.5">
            {interview.turns.length === 0 ? (
              <p className="text-sm studio-muted font-medium">
                Menunggu pewawancara memulai percakapan...
              </p>
            ) : (
              interview.turns.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex ${
                    turn.speaker === 'user' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-[88%] sm:max-w-[82%] px-4 py-3 text-sm leading-relaxed break-words ${
                      turn.speaker === 'user'
                        ? 'studio-badge-volt font-semibold'
                        : 'studio-panel'
                    }`}
                  >
                    <p className="font-display text-xs font-bold opacity-80 mb-0.5">
                      {turn.speaker === 'user' ? 'Kamu' : 'Kivo'}
                    </p>
                    <p>{turn.text}</p>
                  </div>
                </div>
              ))
            )}
            <div ref={chatEndRef} />
          </div>

          {(interview.error ||
            interview.speech.speechError ||
            interview.recorder.recorderError) && (
            <div
              role="alert"
              className="mx-4 mb-2 px-4 py-2.5 studio-alert-error text-xs font-semibold"
            >
              {interview.error ||
                interview.speech.speechError ||
                interview.recorder.recorderError}
            </div>
          )}

          {/* Thumb-Zone Controls */}
          <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t-2 border-[var(--border-ink)] bg-[var(--bg-elevated)] space-y-3">
            {interview.turnState === 'AI_SPEAKING' && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => void interview.interruptAi()}
                  className="min-h-[48px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 studio-btn-secondary font-display text-xs sm:text-sm font-bold"
                >
                  <PixelHandIcon className="w-4 h-4 studio-accent-text" />
                  Interupsi &amp; jawab
                </button>
              </div>
            )}

            {interview.turnState === 'PROCESSING' && (
              <div className="min-h-[48px] flex items-center justify-center gap-2 text-sm studio-muted font-bold">
                <PixelLoaderIcon className="w-4 h-4 studio-accent-text" />
                <span>
                  {interview.isFinishing ? 'Menyusun Scorecard...' : 'Memproses jawaban...'}
                </span>
              </div>
            )}

            {interview.turnState === 'USER_LISTENING' && (
              <>
                {interview.inputMode === 'voice' ? (
                  <div className="space-y-3">
                    <div className="p-3.5 bg-[var(--bg-card)] border-2 border-[var(--border-ink)] space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex items-center gap-1.5 font-display font-bold studio-accent-text">
                          <PixelMicIcon className="w-4 h-4" />
                          {interview.speech.isHoldPaused
                            ? 'Deteksi jeda ditahan'
                            : 'Mendengarkan suara Anda'}
                        </span>
                        <span className="font-mono text-xs font-bold studio-muted tabular-nums">
                          {interview.recorder.micLevel}%
                        </span>
                      </div>

                      <AudioWaveVisualizer
                        mode={interview.speech.isHoldPaused ? 'idle' : 'user'}
                        level={interview.recorder.micLevel}
                      />

                      <p className="text-sm min-h-7 font-medium">
                        {interview.speech.transcript || 'Mulai bicara sekarang...'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void interview.submitAnswer()}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 px-5 py-2.5 studio-btn-volt font-display text-sm font-bold"
                      >
                        <PixelCheckIcon className="w-4 h-4" />
                        Selesai menjawab
                      </button>

                      <div className="grid grid-cols-2 sm:flex gap-2.5">
                        <button
                          type="button"
                          aria-pressed={interview.speech.isHoldPaused}
                          onClick={() =>
                            interview.speech.setHoldPaused(!interview.speech.isHoldPaused)
                          }
                          className={`min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-2 font-display text-xs font-bold ${
                            interview.speech.isHoldPaused
                              ? 'studio-btn-coral'
                              : 'studio-btn-secondary'
                          }`}
                        >
                          {interview.speech.isHoldPaused ? (
                            <>
                              <PixelPlayIcon className="w-3.5 h-3.5" />
                              Lanjutkan
                            </>
                          ) : (
                            <>
                              <PixelPauseIcon className="w-3.5 h-3.5" />
                              Tahan jeda
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => void interview.switchInputMode('text')}
                          className="min-h-[48px] inline-flex items-center justify-center gap-1.5 px-4 py-2 studio-btn-secondary font-display text-xs font-bold"
                        >
                          <PixelMessageIcon className="w-3.5 h-3.5" />
                          Mode teks
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleManualSubmit} className="space-y-3">
                    <label htmlFor="manual-answer" className="block font-display text-xs font-bold studio-muted">
                      Jawaban teks
                    </label>
                    <textarea
                      id="manual-answer"
                      rows={3}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="Ketik jawabanmu..."
                      className="w-full px-3.5 py-2.5 bg-[var(--bg-card)] border-2 border-[var(--border-ink)] text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      {interview.speech.isSupported ? (
                        <button
                          type="button"
                          onClick={() => void interview.switchInputMode('voice')}
                          className="min-h-[48px] inline-flex items-center gap-1.5 px-4 py-2 studio-btn-secondary font-display text-xs font-bold"
                        >
                          <PixelMicIcon className="w-3.5 h-3.5" />
                          Mode suara
                        </button>
                      ) : (
                        <span className="text-xs font-semibold studio-muted">
                          Speech API tidak didukung di browser ini.
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={!manualText.trim()}
                        className="min-h-[48px] ml-auto inline-flex items-center gap-2 px-5 py-2.5 studio-btn-volt disabled:opacity-50 font-display text-sm font-bold"
                      >
                        <PixelSendIcon className="w-4 h-4" />
                        Kirim Jawaban
                      </button>
                    </div>
                  </form>
                )}
              </>
            )}
          </div>
        </section>
      </main>
    </div>
  );
};
