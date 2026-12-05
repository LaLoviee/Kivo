import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  api,
  ApiError,
  type InterviewTurnRecord,
  type ScorecardRecord,
  type SessionDetailResponse,
  type TurnFeedbackRecord,
} from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import {
  PixelAlertIcon,
  PixelCheckIcon,
  PixelHistoryIcon,
  PixelLoaderIcon,
  PixelRotateIcon,
  PixelShieldIcon,
  PixelTrendIcon,
} from '../components/common/PixelIcons';
import { useAuth } from '../context/AuthContext';

function getScoreVerdict(score: number): string {
  if (score >= 85) return 'Sangat baik';
  if (score >= 70) return 'Baik';
  if (score >= 55) return 'Cukup';
  return 'Perlu latihan';
}

export const ScorecardPage: React.FC = () => {
  const { id: sessionId = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { loading: authLoading, authenticated } = useAuth();

  const [session, setSession] = useState<SessionDetailResponse['session'] | null>(null);
  const [turns, setTurns] = useState<InterviewTurnRecord[]>([]);
  const [scorecard, setScorecard] = useState<ScorecardRecord | null>(null);
  const [turnFeedback, setTurnFeedback] = useState<TurnFeedbackRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      navigate('/');
    }
  }, [authLoading, authenticated, navigate]);

  useEffect(() => {
    if (!sessionId || !authenticated) return;
    let cancelled = false;

    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const detail = await api.getSessionDetail(sessionId);
        if (cancelled) return;

        setSession(detail.session);
        setTurns(detail.turns);

        if (detail.scorecard) {
          setScorecard(detail.scorecard);
          setTurnFeedback(detail.turnFeedback);
        } else {
          const generated = await api.finishInterview(sessionId);
          if (cancelled) return;
          setScorecard(generated.scorecard);
          setTurnFeedback(generated.turnFeedback);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof ApiError ? err.message : 'Gagal memuat Scorecard.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [authenticated, sessionId]);

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex flex-col studio-canvas">
        <AppHeader variant="app" />
        <div className="flex-1 flex flex-col items-center justify-center gap-3 studio-muted text-sm p-6">
          <PixelLoaderIcon className="w-6 h-6 studio-accent-text" />
          <span>Menyusun dan memuat Scorecard hasil latihan...</span>
        </div>
      </div>
    );
  }

  if (error || !scorecard || !session) {
    return (
      <div className="min-h-screen flex flex-col studio-canvas">
        <AppHeader variant="app" />
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-4">
          <PixelAlertIcon className="w-10 h-10 studio-coral-text" />
          <p className="font-bold">{error ?? 'Scorecard tidak tersedia.'}</p>
          <Link
            to="/mulai"
            className="min-h-[48px] inline-flex items-center px-5 py-2.5 studio-btn-volt font-display text-sm font-bold"
          >
            Mulai sesi baru
          </Link>
        </div>
      </div>
    );
  }

  const overall = Math.round(Number(scorecard.overall_score));
  const verdict = getScoreVerdict(overall);
  const feedbackByTurnId = new Map(turnFeedback.map((fb) => [fb.turn_id, fb]));

  const qaItems: Array<{
    question: string;
    answer: InterviewTurnRecord;
    feedback?: TurnFeedbackRecord;
  }> = [];

  let lastAi = '';
  for (const t of turns) {
    if (t.speaker === 'ai') {
      lastAi = t.text;
    } else if (t.speaker === 'user') {
      qaItems.push({
        question: lastAi || 'Pertanyaan wawancara',
        answer: t,
        feedback: feedbackByTurnId.get(t.id),
      });
    }
  }

  const voiceMetrics = turnFeedback
    .map((f) => f.metrics)
    .filter((m) => typeof m?.wpm === 'number');
  const avgWpm =
    voiceMetrics.length > 0
      ? Math.round(
          voiceMetrics.reduce((s, m) => s + (m.wpm ?? 0), 0) / voiceMetrics.length,
        )
      : null;
  const avgFillers =
    voiceMetrics.length > 0
      ? Math.round(
          (voiceMetrics.reduce((s, m) => s + (m.filler_per_100w ?? 0), 0) /
            voiceMetrics.length) *
            10,
        ) / 10
      : null;

  const dimensions = [
    {
      title: 'Isi jawaban',
      score: scorecard.content_score,
      weight: scorecard.weights.content,
      subtitle: 'Relevansi & struktur STAR',
    },
    {
      title: 'Gaya bicara',
      score: scorecard.delivery_score,
      weight: scorecard.weights.delivery,
      subtitle:
        scorecard.delivery_score !== null
          ? `${avgWpm ?? '-'} WPM, ${avgFillers ?? 0} filler/100 kata`
          : 'Butuh min. 3 jawaban suara',
    },
    {
      title: 'Kesesuaian CV/JD',
      score: scorecard.fit_score,
      weight: scorecard.weights.fit,
      subtitle:
        scorecard.fit_score !== null
          ? 'Selaras pengalaman & target posisi'
          : 'CV/JD tidak dilampirkan',
    },
  ];

  return (
    <div className="min-h-screen studio-canvas pb-16">
      <a href="#main-content" className="skip-link">
        Lewati ke hasil Scorecard
      </a>

      <AppHeader variant="app" />

      <main id="main-content" className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/riwayat"
            className="min-h-[44px] inline-flex items-center gap-2 font-display text-sm font-bold studio-muted hover:text-[var(--text-primary)]"
          >
            <PixelHistoryIcon className="w-4 h-4" />
            Kembali ke riwayat
          </Link>

          <Link
            to="/mulai"
            className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 studio-btn-volt font-display text-sm font-bold"
          >
            <PixelRotateIcon className="w-4 h-4" />
            Latihan lagi
          </Link>
        </div>

        {/* Arcade Pixel Brick Scoreboard */}
        <section className="studio-card overflow-hidden">
          <div className="brick-stud-bar" aria-hidden="true" />
          <div className="p-5 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-center gap-6">
              <div className="w-28 h-28 studio-badge-volt flex flex-col items-center justify-center shrink-0">
                <span className="font-mono text-3xl font-bold tabular-nums leading-none">
                  {overall}
                </span>
                <span className="font-mono text-[11px] font-bold mt-1.5">/ 100</span>
              </div>

              <div className="flex-1 text-center sm:text-left space-y-2.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
                  <span className="px-3 py-1 studio-badge-coral font-display text-xs font-bold">
                    {verdict}
                  </span>
                  <span className="px-3 py-1 studio-panel text-xs font-bold">
                    {session.interview_type.replace('_', ' ')}
                  </span>
                </div>
                <h1 className="fluid-page-title font-bold">
                  Scorecard: {session.role_title}
                </h1>
                <p className="text-sm studio-muted leading-relaxed">
                  {scorecard.summary}
                </p>
                {scorecard.confidence_note && (
                  <p className="text-xs font-semibold studio-panel px-3.5 py-2 inline-block">
                    {scorecard.confidence_note}
                  </p>
                )}
              </div>
            </div>

            <div className="border-t-2 border-[var(--border-divider)] pt-5 divide-y-2 divide-[var(--border-divider)]">
              {dimensions.map((dim) => {
                const val = dim.score !== null ? Math.round(Number(dim.score)) : null;
                return (
                  <div
                    key={dim.title}
                    className="py-3.5 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-2.5 sm:gap-4 items-center"
                  >
                    <div className="sm:col-span-4">
                      <div className="flex items-center gap-2">
                        <span className="font-display font-bold text-sm">{dim.title}</span>
                        {dim.weight !== null && (
                          <span className="text-xs font-mono font-bold studio-muted tabular-nums">
                            ({Math.round(dim.weight * 100)}%)
                          </span>
                        )}
                      </div>
                      <p className="text-xs studio-muted">{dim.subtitle}</p>
                    </div>

                    <div className="sm:col-span-6">
                      <div className="h-4 w-full studio-track overflow-hidden">
                        <div
                          className="h-full studio-track-fill"
                          style={{ width: `${val ?? 0}%` }}
                        />
                      </div>
                    </div>

                    <div className="sm:col-span-2 sm:text-right font-mono text-sm font-bold tabular-nums">
                      {val !== null ? `${val}/100` : '-'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Strengths & Improvements */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="studio-surface p-5 sm:p-6 space-y-4">
              <h2 className="flex items-center gap-2 font-display font-bold studio-accent-text text-base">
                <PixelCheckIcon className="w-5 h-5" />
                Kekuatan utama
              </h2>
              {(scorecard.strengths ?? []).length === 0 ? (
                <p className="text-xs studio-muted">Tidak ada catatan kekuatan pada sesi ini.</p>
              ) : (
                <ul className="space-y-3.5">
                  {(scorecard.strengths ?? []).map((s, idx) => (
                    <li key={idx} className="text-sm space-y-2">
                      <p className="font-bold">{s.point}</p>
                      {s.evidence_quote && (
                        <p className="text-xs studio-muted italic studio-panel px-3.5 py-2.5">
                          &ldquo;{s.evidence_quote}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
          </div>

          <div className="studio-surface p-5 sm:p-6 space-y-4">
              <h2 className="flex items-center gap-2 font-display font-bold studio-coral-text text-base">
                <PixelTrendIcon className="w-5 h-5" />
                Prioritas perbaikan
              </h2>
              {(scorecard.improvements ?? []).length === 0 ? (
                <p className="text-xs studio-muted">Tidak ada catatan perbaikan pada sesi ini.</p>
              ) : (
                <ul className="space-y-3.5">
                  {(scorecard.improvements ?? []).map((imp, idx) => (
                    <li key={idx} className="text-sm space-y-2">
                      <p className="font-bold">{imp.point}</p>
                      {imp.evidence_quote && (
                        <p className="text-xs studio-muted italic studio-panel px-3.5 py-2.5">
                          &ldquo;{imp.evidence_quote}&rdquo;
                        </p>
                      )}
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </section>

        {/* Per-question Breakdown */}
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold">
            Rincian per pertanyaan
          </h2>

          {qaItems.length === 0 ? (
            <div className="studio-surface p-5 text-sm studio-muted">
              Belum ada jawaban kandidat yang terekam pada sesi ini.
            </div>
          ) : (
            qaItems.map((item, idx) => (
              <div key={item.answer.id} className="studio-surface p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--border-divider)] pb-3">
                    <span className="px-3 py-1 studio-badge-coral font-display text-xs font-bold">
                      Pertanyaan {idx + 1}
                    </span>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {item.feedback?.content_score !== null &&
                        item.feedback?.content_score !== undefined && (
                          <span className="px-3 py-1 studio-badge-volt font-display font-bold tabular-nums">
                            Isi{' '}
                            <span className="font-mono">
                              {Math.round(Number(item.feedback.content_score))}
                            </span>
                          </span>
                        )}
                      {item.feedback?.metrics?.wpm && (
                        <span className="px-3 py-1 studio-panel font-mono font-bold tabular-nums">
                          {item.feedback.metrics.wpm} WPM
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="text-sm sm:text-base font-bold">{item.question}</p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 studio-panel space-y-1.5">
                      <p className="font-display text-xs font-bold studio-muted">
                        Jawabanmu ({item.answer.input_type === 'voice' ? 'Suara' : 'Teks'})
                      </p>
                      <p className="text-sm leading-relaxed">{item.answer.text}</p>
                    </div>

                    {item.feedback && (
                      <div className="p-4 studio-stage space-y-1.5">
                        <p className="font-display text-xs font-bold studio-accent-text">
                          Saran jawaban
                        </p>
                        <p className="text-sm leading-relaxed">
                          {item.feedback.improved_answer}
                        </p>
                      </div>
                    )}
                  </div>

                  {item.feedback?.feedback && (
                    <p className="text-xs sm:text-sm studio-muted font-medium">{item.feedback.feedback}</p>
                  )}
              </div>
            ))
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            to="/riwayat"
            className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 studio-btn-secondary font-display text-sm font-bold"
          >
            <PixelHistoryIcon className="w-4 h-4" />
            Lihat riwayat
          </Link>
          <Link
            to="/privasi"
            className="min-h-[48px] inline-flex items-center gap-2 px-5 py-2.5 studio-btn-coral font-display text-sm font-bold"
          >
            <PixelShieldIcon className="w-4 h-4" />
            Kelola &amp; hapus data
          </Link>
        </div>
      </main>
    </div>
  );
};
