import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  Clock,
  Eye,
  EyeOff,
  Flag,
  Hand,
  Loader2,
  MessageSquare,
  Mic,
  Moon,
  Pause,
  Play,
  Send,
  Sun,
  Volume2,
} from 'lucide-react';
import { api, ApiError, type SessionDetailResponse } from '../api/client';
import { BrandMark } from '../components/common/BrandMark';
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
        <Loader2 className="w-6 h-6 animate-spin studio-accent-text" aria-hidden="true" />
        <span>Menyiapkan ruang wawancara dan pertanyaan pertama...</span>
      </div>
    );
  }

  if (metaError || !sessionMeta) {
    return (
      <div className="min-h-[100dvh] flex flex-col items-center justify-center studio-canvas p-6 text-center space-y-4">
        <AlertCircle className="w-10 h-10" aria-hidden="true" />
        <p className="font-semibold">{metaError ?? 'Sesi tidak ditemukan.'}</p>
        <button
          type="button"
          onClick={() => navigate('/mulai')}
          className="min-h-[44px] px-5 py-2.5 rounded-lg studio-btn-volt text-sm font-bold"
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
        return 'Status: Kivo berbicara';
      case 'USER_LISTENING':
        return 'Status: Giliran Anda menjawab';
      case 'PROCESSING':
        return interview.isFinishing ? 'Status: Menyusun Scorecard' : 'Status: Memproses jawaban';
      case 'ENDED':
        return 'Status: Sesi selesai';
      default:
        return 'Status: Memulai sesi';
    }
  })();

  return (
    <div className="min-h-[100dvh] flex flex-col studio-canvas overflow-x-hidden">
      <a href="#main-content" className="skip-link">
        Lewati ke ruang wawancara
      </a>

      <header className="studio-card border-x-0 border-t-0 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="hidden sm:block shrink-0">
              <BrandMark />
            </div>
            <span className="hidden sm:inline studio-muted" aria-hidden="true">
              /
            </span>
            <h1 className="text-sm sm:text-base font-semibold truncate min-w-0">
              {sessionMeta.role_title}
            </h1>
          </div>

          <nav aria-label="Kontrol ruang wawancara" className="flex items-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md studio-panel text-xs font-mono font-medium tabular-nums">
              <Clock className="w-3.5 h-3.5 studio-muted" aria-hidden="true" />
              {formatElapsed(elapsedSec)}
            </span>

            <span className="px-2.5 py-1 rounded-md studio-btn-volt text-xs font-mono font-bold tabular-nums">
              {interview.currentQuestion}/{interview.totalQuestions}
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg studio-btn-secondary"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Moon className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowSubtitle((v) => !v)}
              aria-label={showSubtitle ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              title={showSubtitle ? 'Sembunyikan subtitle' : 'Tampilkan subtitle'}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg studio-btn-secondary"
            >
              {showSubtitle ? (
                <EyeOff className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Eye className="w-4 h-4" aria-hidden="true" />
              )}
            </button>

            {userAnswerCount >= 1 && (
              <button
                type="button"
                disabled={interview.isFinishing}
                onClick={() => void interview.finishEarly()}
                aria-label="Akhiri sesi dan buat Scorecard"
                className="min-h-[44px] inline-flex items-center gap-1.5 px-3 rounded-lg studio-alert-error text-xs font-semibold transition-colors duration-150 disabled:opacity-50"
              >
                <Flag className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Akhiri</span>
              </button>
            )}
          </nav>
        </div>

        {interview.usingBrowserFallback && (
          <div className="studio-alert-warn border-x-0 border-b-0 px-4 py-1.5 text-center text-xs flex items-center justify-center gap-1.5">
            <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
            Suara cadangan browser aktif untuk sesi ini.
          </div>
        )}
      </header>

      <main
        id="main-content"
        className="flex-1 max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5"
      >
        {/* Mascot Stage */}
        <section className="lg:col-span-5 flex flex-col justify-between studio-card rounded-xl p-4 sm:p-6 min-w-0">
          <div className="flex items-center justify-between">
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-md text-xs font-semibold ${
                interview.turnState === 'USER_LISTENING'
                  ? 'studio-btn-volt'
                  : 'studio-panel'
              }`}
            >
              {stateLabel}
            </span>
          </div>

          <div className="my-2 sm:my-4 flex flex-col items-center">
            <MascotAnimal
              expression={interview.mascotExpression}
              mouthShape={interview.mouthShape}
              isSpeaking={interview.isSpeaking}
              className="w-36 h-40 sm:w-48 sm:h-52 lg:w-56 lg:h-64"
            />
          </div>

          <div className="w-full">
            {showSubtitle && latestAiTurn ? (
              <div className="p-3.5 sm:p-4 rounded-lg studio-panel text-sm leading-relaxed">
                {latestAiTurn.text}
              </div>
            ) : (
              <div className="p-3 rounded-lg studio-panel studio-muted text-xs text-center">
                Subtitle disembunyikan
              </div>
            )}
          </div>
        </section>

        {/* Transcript & Controls */}
        <section className="lg:col-span-7 flex flex-col studio-card rounded-xl overflow-hidden min-h-80 lg:max-h-[78dvh] min-w-0">
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3">
            {interview.turns.length === 0 ? (
              <p className="text-sm studio-muted">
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
                    className={`max-w-[88%] sm:max-w-[82%] rounded-xl px-4 py-2.5 text-sm leading-relaxed break-words ${
                      turn.speaker === 'user'
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] font-medium'
                        : 'studio-panel'
                    }`}
                  >
                    <p className="text-xs font-bold opacity-75 mb-0.5">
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
              className="px-4 py-2.5 studio-alert-error border-x-0 border-b-0 text-xs font-medium"
            >
              {interview.error ||
                interview.speech.speechError ||
                interview.recorder.recorderError}
            </div>
          )}

          {/* Thumb-Zone Controls */}
          <div className="p-4 sm:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] border-t border-[var(--border-divider)] studio-card border-x-0 border-b-0 space-y-3">
            {interview.turnState === 'AI_SPEAKING' && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => void interview.interruptAi()}
                  className="min-h-[44px] w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg studio-btn-secondary text-xs sm:text-sm font-semibold"
                >
                  <Hand className="w-4 h-4 studio-accent-text" aria-hidden="true" />
                  Interupsi & jawab
                </button>
              </div>
            )}

            {interview.turnState === 'PROCESSING' && (
              <div className="min-h-[44px] flex items-center justify-center gap-2 text-sm studio-muted font-medium">
                <Loader2 className="w-4 h-4 animate-spin studio-accent-text" aria-hidden="true" />
                <span>
                  {interview.isFinishing ? 'Menyusun Scorecard...' : 'Memproses jawaban...'}
                </span>
              </div>
            )}

            {interview.turnState === 'USER_LISTENING' && (
              <>
                {interview.inputMode === 'voice' ? (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-lg studio-panel space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="inline-flex items-center gap-1.5 font-semibold studio-accent-text">
                          <Mic className="w-4 h-4" aria-hidden="true" />
                          {interview.speech.isHoldPaused
                            ? 'Deteksi jeda ditahan'
                            : 'Mendengarkan suara Anda'}
                        </span>
                      </div>

                      <div className="h-2 w-full rounded-md studio-track overflow-hidden">
                        <div
                          className="h-full studio-track-fill transition-[width] duration-75"
                          style={{ width: `${interview.recorder.micLevel}%` }}
                        />
                      </div>

                      <p className="text-sm min-h-7">
                        {interview.speech.transcript || 'Mulai bicara sekarang...'}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:flex sm:flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void interview.submitAnswer()}
                        className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg studio-btn-volt text-sm font-bold"
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        Selesai menjawab
                      </button>

                      <div className="grid grid-cols-2 sm:flex gap-2.5">
                        <button
                          type="button"
                          aria-pressed={interview.speech.isHoldPaused}
                          onClick={() =>
                            interview.speech.setHoldPaused(!interview.speech.isHoldPaused)
                          }
                          className={`min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors duration-150 ${
                            interview.speech.isHoldPaused
                              ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)] border border-[var(--text-primary)]'
                              : 'studio-btn-secondary'
                          }`}
                        >
                          {interview.speech.isHoldPaused ? (
                            <>
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              Lanjutkan
                            </>
                          ) : (
                            <>
                              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                              Tahan jeda
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => void interview.switchInputMode('text')}
                          className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg studio-btn-secondary text-xs font-semibold"
                        >
                          <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                          Mode teks
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleManualSubmit} className="space-y-3">
                    <label htmlFor="manual-answer" className="block text-xs font-semibold studio-muted">
                      Jawaban teks
                    </label>
                    <textarea
                      id="manual-answer"
                      rows={3}
                      value={manualText}
                      onChange={(e) => setManualText(e.target.value)}
                      placeholder="Ketik jawabanmu..."
                      className="w-full px-3.5 py-2.5 rounded-lg studio-elevated text-sm"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      {interview.speech.isSupported ? (
                        <button
                          type="button"
                          onClick={() => void interview.switchInputMode('voice')}
                          className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg studio-btn-secondary text-xs font-semibold"
                        >
                          <Mic className="w-3.5 h-3.5" aria-hidden="true" />
                          Mode suara
                        </button>
                      ) : (
                        <span className="text-xs studio-muted">
                          Speech API tidak didukung di browser ini.
                        </span>
                      )}

                      <button
                        type="submit"
                        disabled={!manualText.trim()}
                        className="min-h-[44px] ml-auto inline-flex items-center gap-2 px-5 py-2.5 rounded-lg studio-btn-volt disabled:opacity-50 text-sm font-bold"
                      >
                        <Send className="w-4 h-4" aria-hidden="true" />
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
