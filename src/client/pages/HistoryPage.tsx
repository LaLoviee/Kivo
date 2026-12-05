import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, type SessionListItem } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import {
  PixelCalendarIcon,
  PixelLoaderIcon,
  PixelPlusIcon,
  PixelShieldIcon,
} from '../components/common/PixelIcons';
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

      <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="fluid-page-title font-bold">Riwayat latihan</h1>
          <Link
            to="/mulai"
            className="min-h-[48px] inline-flex items-center gap-2 px-5 studio-btn-volt font-display text-sm font-bold"
          >
            <PixelPlusIcon className="w-4 h-4" />
            Buat sesi baru
          </Link>
        </div>

        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2.5 studio-muted text-sm">
            <PixelLoaderIcon className="w-6 h-6 studio-accent-text" />
            <span>Memuat daftar riwayat sesi latihan...</span>
          </div>
        ) : error ? (
          <div
            role="alert"
            className="p-4 studio-alert-error text-sm font-semibold"
          >
            {error}
          </div>
        ) : sessions.length === 0 ? (
          <div className="studio-surface p-8 text-center space-y-3">
              <p className="font-display text-base font-bold">Belum ada sesi latihan tersimpan.</p>
              <p className="text-xs studio-muted max-w-md mx-auto">
                Mulai satu sesi wawancara dari halaman setup untuk melihat transkrip dan Scorecard Anda di sini.
              </p>
              <div className="pt-2">
                <Link
                  to="/mulai"
                  className="min-h-[48px] inline-flex items-center px-5 py-2.5 studio-btn-volt font-display text-sm font-bold"
                >
                  Mulai sesi pertama
                </Link>
              </div>
          </div>
        ) : (
          <div className="space-y-3.5">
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
                  className="block studio-link-card p-4 sm:p-5"
                >
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0 space-y-2">
                      <h2 className="font-display font-bold text-base truncate">
                        {s.role_title}
                      </h2>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-1 studio-panel text-xs font-bold">
                          {s.interview_type.replace('_', ' ')}
                        </span>
                        <span className="text-xs studio-muted font-medium inline-flex items-center gap-1.5">
                          <PixelCalendarIcon className="w-3.5 h-3.5" />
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
                        <div className="px-4 py-2 studio-badge-volt text-center">
                          <span className="font-mono text-base font-bold tabular-nums">
                            {Math.round(Number(scorecard.overall_score))}
                          </span>
                        </div>
                      ) : (
                        <span className="px-3 py-1.5 studio-badge-coral font-display text-xs font-bold">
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
            className="min-h-[44px] inline-flex items-center gap-2 font-display text-sm font-bold studio-muted hover:text-[var(--text-primary)]"
          >
            <PixelShieldIcon className="w-4 h-4 studio-accent-text" />
            Kelola privasi data
          </Link>
        </div>
      </main>
    </div>
  );
};
