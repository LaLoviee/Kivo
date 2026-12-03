import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Calendar, Loader2, PlusCircle, Shield } from 'lucide-react';
import { api, ApiError, type SessionListItem } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { useAuth } from '../context/AuthContext';

export const HistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { loading: authLoading, authenticated } = useAuth();
  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!authLoading && !authenticated) {
      navigate('/');
    }
  }, [authLoading, authenticated, navigate]);

  useEffect(() => {
    if (!authenticated) return;
    const load = async () => {
      setLoading(true);
      try {
        const res = await api.listSessions();
        setSessions(res.sessions);
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Gagal memuat riwayat sesi.',
        );
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authenticated]);

  return (
    <div className="min-h-screen studio-canvas pb-16">
      <a href="#main-content" className="skip-link">
        Lewati ke riwayat latihan
      </a>

      <AppHeader variant="app" />

      <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="fluid-page-title font-bold">Riwayat latihan</h1>
          <Link
            to="/mulai"
            className="min-h-[44px] inline-flex items-center gap-1.5 px-4 rounded-lg studio-btn-volt text-sm font-bold"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            Buat sesi baru
          </Link>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2.5 studio-muted text-sm">
            <Loader2 className="w-6 h-6 animate-spin studio-accent-text" aria-hidden="true" />
            <span>Memuat daftar riwayat sesi latihan...</span>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="p-4 rounded-xl studio-alert-error text-sm"
          >
            {error}
          </div>
        ) : sessions.length === 0 ? (
          <div className="studio-card rounded-xl p-8 text-center space-y-3">
            <p className="text-sm font-semibold">Belum ada sesi latihan tersimpan.</p>
            <p className="text-xs studio-muted max-w-md mx-auto">
              Mulai satu sesi wawancara dari halaman setup untuk melihat transkrip dan Scorecard Anda di sini.
            </p>
            <div className="pt-2">
              <Link
                to="/mulai"
                className="min-h-[44px] inline-flex items-center px-5 py-2.5 rounded-lg studio-btn-volt text-sm font-bold"
              >
                Mulai sesi pertama
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {sessions.map((s) => {
              const scorecard = Array.isArray(s.scorecards)
                ? s.scorecards[0]
                : s.scorecards;
              const targetUrl =
                s.status === 'completed' || scorecard
                  ? `/sesi/${s.id}/hasil`
                  : `/sesi/${s.id}`;

              return (
                <Link
                  key={s.id}
                  to={targetUrl}
                  className="block studio-card hover:border-[var(--text-primary)] rounded-xl p-4 sm:p-5 transition-colors duration-150"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-1.5">
                      <h2 className="font-semibold text-base truncate">
                        {s.role_title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md studio-panel text-xs font-medium">
                          {s.interview_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs studio-muted inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                          {new Date(s.created_at).toLocaleDateString('id-ID', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {scorecard ? (
                        <div className="px-3.5 py-2 rounded-lg studio-btn-volt text-center">
                          <span className="font-mono text-lg font-extrabold tabular-nums">
                            {Math.round(Number(scorecard.overall_score))}
                          </span>
                        </div>
                      ) : (
                        <span className="px-3 py-1 rounded-md studio-panel text-xs font-medium">
                          {s.status}
                        </span>
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        <div className="pt-2">
          <Link
            to="/privasi"
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-semibold studio-muted hover:text-[var(--text-primary)]"
          >
            <Shield className="w-4 h-4 studio-accent-text" aria-hidden="true" />
            Kelola privasi data
          </Link>
        </div>
      </main>
    </div>
  );
};
