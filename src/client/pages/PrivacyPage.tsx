import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Loader2, Trash2 } from 'lucide-react';
import { api, ApiError, type SessionListItem } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { useAuth } from '../context/AuthContext';

export const PrivacyPage: React.FC = () => {
  const navigate = useNavigate();
  const { loading: authLoading, authenticated } = useAuth();

  const [sessions, setSessions] = useState<SessionListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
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
        setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar sesi.');
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, [authenticated]);

  const handleDelete = async (sessionId: string, roleTitle: string) => {
    const confirmed = window.confirm(
      `Hapus permanen seluruh data sesi "${roleTitle}"? Tindakan ini tidak dapat dibatalkan.`,
    );
    if (!confirmed) return;

    setDeletingId(sessionId);
    setError(null);
    setMessage(null);
    try {
      await api.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      setMessage(`Data sesi "${roleTitle}" dihapus permanen.`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal menghapus data sesi.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="min-h-screen studio-canvas pb-16">
      <a href="#main-content" className="skip-link">
        Lewati ke pengelolaan privasi
      </a>

      <AppHeader variant="app" />

      <main id="main-content" className="max-w-4xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-5">
        <h1 className="fluid-page-title font-bold">Privasi & retensi data</h1>

        <section className="studio-card rounded-xl p-5">
          <dl className="divide-y divide-[var(--border-divider)] text-xs sm:text-sm">
            <div className="py-2.5 first:pt-0 flex flex-wrap justify-between gap-2">
              <dt className="font-bold">Rekaman audio jawaban</dt>
              <dd className="studio-muted">Dihapus otomatis setelah 30 hari.</dd>
            </div>
            <div className="py-2.5 flex flex-wrap justify-between gap-2">
              <dt className="font-bold">File CV & detail jobdesk</dt>
              <dd className="studio-muted">Disimpan terenkripsi, dihapus otomatis setelah 30 hari.</dd>
            </div>
            <div className="py-2.5 last:pb-0 flex flex-wrap justify-between gap-2">
              <dt className="font-bold">Transkrip & Scorecard</dt>
              <dd className="studio-muted">Disimpan 90 hari atau hapus manual di bawah.</dd>
            </div>
          </dl>
        </section>

        {message && (
          <div
            role="status"
            className="p-3.5 rounded-lg studio-alert-success text-sm flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{message}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3.5 rounded-lg studio-alert-error text-sm"
          >
            {error}
          </div>
        )}

        <section className="studio-card rounded-xl p-5 space-y-4">
          <h2 className="font-bold text-sm">Hapus data sesi</h2>

          {loading ? (
            <div className="py-8 flex flex-col items-center justify-center gap-2 studio-muted text-sm">
              <Loader2 className="w-5 h-5 animate-spin studio-accent-text" aria-hidden="true" />
              <span>Memuat daftar sesi tersimpan...</span>
            </div>
          ) : sessions.length === 0 ? (
            <p className="text-sm studio-muted">
              Tidak ada data sesi tersimpan. Sesi yang Anda mulai akan muncul di sini untuk dikelola.
            </p>
          ) : (
            <div className="divide-y divide-[var(--border-divider)]">
              {sessions.map((s) => (
                <div
                  key={s.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-sm truncate">{s.role_title}</p>
                    <p className="text-xs studio-muted">
                      {s.interview_type.replace('_', ' ')} ·{' '}
                      {new Date(s.created_at).toLocaleDateString('id-ID')}
                    </p>
                  </div>

                  <button
                    type="button"
                    disabled={deletingId === s.id}
                    onClick={() => void handleDelete(s.id, s.role_title)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 rounded-lg studio-alert-error text-xs font-semibold shrink-0 disabled:opacity-50"
                  >
                    {deletingId === s.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    Hapus permanen
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
