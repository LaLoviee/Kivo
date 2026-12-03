import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  History,
  Loader2,
  RotateCcw,
  Shield,
  TrendingUp,
} from 'lucide-react';
import {
  api,
  ApiError,
  type InterviewTurnRecord,
  type ScorecardRecord,
  type SessionDetailResponse,
  type TurnFeedbackRecord,
} from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { useAuth } from '../context/AuthContext';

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
          <Loader2 className="w-6 h-6 animate-spin studio-accent-text" aria-hidden="true" />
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
          <AlertCircle className="w-10 h-10" aria-hidden="true" />
          <p className="font-semibold">{error ?? 'Scorecard tidak tersedia.'}</p>
          <Link
            to="/mulai"
            className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-lg studio-btn-volt text-sm font-bold"
          >
            Mulai sesi baru
          </Link>
        </div>
      </div>
    );
  }

  const overall = Math.round(Number(scorecard.overall_score));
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
            className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-semibold studio-muted hover:text-[var(--text-primary)]"
          >
            <History className="w-4 h-4" aria-hidden="true" />
            Kembali ke riwayat
          </Link>

          <Link
            to="/mulai"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg studio-btn-volt text-sm font-bold"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Latihan lagi
          </Link>
        </div>

        {/* Hero Score + Weighted Breakdown (Hierarchical, non-uniform R-14) */}
        <section className="studio-card rounded-xl p-5 sm:p-7 space-y-6">
          <div className="flex flex-col sm:flex-row items-center gap-6">
            <div className="w-24 h-24 rounded-xl studio-btn-volt flex flex-col items-center justify-center shrink-0">
              <span className="font-mono text-3xl font-extrabold tabular-nums">
                {overall}
              </span>
              <span className="text-xs font-bold opacity-85">/ 100</span>
            </div>

            <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
              <h1 className="fluid-page-title font-bold">
                Scorecard: {session.role_title}
              </h1>
              <p className="text-sm studio-muted leading-relaxed">
                {scorecard.summary}
              </p>
              {scorecard.confidence_note && (
                <p className="text-xs studio-panel rounded-md px-3 py-1.5 inline-block">
                  {scorecard.confidence_note}
                </p>
              )}
            </div>
          </div>

          <div className="border-t border-[var(--border-divider)] pt-5 divide-y divide-[var(--border-divider)]">
            {dimensions.map((dim) => {
              const val = dim.score !== null ? Math.round(Number(dim.score)) : null;
              return (
                <div
                  key={dim.title}
                  className="py-3 first:pt-0 last:pb-0 grid grid-cols-1 sm:grid-cols-12 gap-2 sm:gap-4 items-center"
                >
                  <div className="sm:col-span-4">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm">{dim.title}</span>
                      {dim.weight !== null && (
                        <span className="text-xs font-mono studio-muted tabular-nums">
                          ({Math.round(dim.weight * 100)}%)
                        </span>
                      )}
                    </div>
                    <p className="text-xs studio-muted">{dim.subtitle}</p>
                  </div>

                  <div className="sm:col-span-6">
                    <div className="h-2 w-full rounded-md studio-track overflow-hidden">
                      <div
                        className="h-full studio-track-fill"
                        style={{ width: `${val ?? 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-2 sm:text-right font-mono text-base font-bold tabular-nums">
                    {val !== null ? `${val}/100` : '-'}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Strengths & Improvements */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="studio-card rounded-xl p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-bold studio-accent-text text-sm">
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
              Kekuatan utama
            </h2>
            {(scorecard.strengths ?? []).length === 0 ? (
              <p className="text-xs studio-muted">Tidak ada catatan kekuatan pada sesi ini.</p>
            ) : (
              <ul className="space-y-3">
                {(scorecard.strengths ?? []).map((s, idx) => (
                  <li key={idx} className="text-sm space-y-1">
                    <p className="font-semibold">{s.point}</p>
                    {s.evidence_quote && (
                      <p className="text-xs studio-muted italic border-l-2 border-[var(--border-divider)] pl-3">
                        &ldquo;{s.evidence_quote}&rdquo;
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="studio-card rounded-xl p-5 space-y-3">
            <h2 className="flex items-center gap-2 font-bold text-sm">
              <TrendingUp className="w-4 h-4 studio-accent-text" aria-hidden="true" />
              Prioritas perbaikan
            </h2>
            {(scorecard.improvements ?? []).length === 0 ? (
              <p className="text-xs studio-muted">Tidak ada catatan perbaikan pada sesi ini.</p>
            ) : (
              <ul className="space-y-3">
                {(scorecard.improvements ?? []).map((imp, idx) => (
                  <li key={idx} className="text-sm space-y-1">
                    <p className="font-semibold">{imp.point}</p>
                    {imp.evidence_quote && (
                      <p className="text-xs studio-muted italic border-l-2 border-[var(--border-divider)] pl-3">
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
        <section className="space-y-3.5">
          <h2 className="font-display text-lg font-bold">
            Rincian per pertanyaan
          </h2>

          {qaItems.length === 0 ? (
            <div className="studio-card rounded-xl p-5 text-sm studio-muted">
              Belum ada jawaban kandidat yang terekam pada sesi ini.
            </div>
          ) : (
            qaItems.map((item, idx) => (
              <div key={item.answer.id} className="studio-card rounded-xl p-5 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-divider)] pb-2.5">
                  <span className="text-xs font-bold studio-accent-text">
                    Pertanyaan {idx + 1}
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {item.feedback?.content_score !== null &&
                      item.feedback?.content_score !== undefined && (
                        <span className="px-2.5 py-0.5 rounded-md studio-panel font-mono font-bold tabular-nums">
                          Isi {Math.round(Number(item.feedback.content_score))}
                        </span>
                      )}
                    {item.feedback?.metrics?.wpm && (
                      <span className="px-2.5 py-0.5 rounded-md studio-panel font-mono tabular-nums">
                        {item.feedback.metrics.wpm} WPM
                      </span>
                    )}
                  </div>
                </div>

                <p className="text-sm font-semibold">{item.question}</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  <div className="p-3.5 rounded-lg studio-panel space-y-1">
                    <p className="text-xs font-semibold studio-muted">
                      Jawabanmu ({item.answer.input_type === 'voice' ? 'Suara' : 'Teks'})
                    </p>
                    <p className="text-sm leading-relaxed">{item.answer.text}</p>
                  </div>

                  {item.feedback && (
                    <div className="p-3.5 rounded-lg studio-panel space-y-1">
                      <p className="text-xs font-semibold studio-accent-text">
                        Saran jawaban
                      </p>
                      <p className="text-sm leading-relaxed">
                        {item.feedback.improved_answer}
                      </p>
                    </div>
                  )}
                </div>

                {item.feedback?.feedback && (
                  <p className="text-xs sm:text-sm studio-muted">{item.feedback.feedback}</p>
                )}
              </div>
            ))
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <Link
            to="/riwayat"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg studio-btn-secondary text-sm font-semibold"
          >
            <History className="w-4 h-4" aria-hidden="true" />
            Lihat riwayat
          </Link>
          <Link
            to="/privasi"
            className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg studio-alert-error text-sm font-semibold"
          >
            <Shield className="w-4 h-4" aria-hidden="true" />
            Kelola & hapus data
          </Link>
        </div>
      </main>
    </div>
  );
};
