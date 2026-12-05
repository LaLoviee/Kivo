import React, { useEffect, useRef, useState } from 'react';
import { api, ApiError } from '../../api/client';
import { PixelCheckIcon, PixelCloseIcon, PixelShieldIcon } from './PixelIcons';

interface ConsentModalProps {
  isOpen: boolean;
  onClose?: () => void;
  onSuccess: (audioRecordingGranted: boolean) => void;
}

export const ConsentModal: React.FC<ConsentModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [dataProcessing, setDataProcessing] = useState(false);
  const [audioRecording, setAudioRecording] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    previousFocusRef.current = document.activeElement as HTMLElement | null;

    const getFocusable = () => {
      if (!dialogRef.current) return [] as HTMLElement[];
      return Array.from(
        dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        ),
      );
    };

    const timer = window.setTimeout(() => {
      const items = getFocusable();
      items[0]?.focus();
    }, 10);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) {
        e.preventDefault();
        onClose();
        return;
      }

      if (e.key === 'Tab') {
        const items = getFocusable();
        if (items.length === 0) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', onKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dataProcessing) {
      setError('Centang persetujuan pemrosesan data untuk melanjutkan.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await api.submitConsent(true, audioRecording);
      onSuccess(audioRecording);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Gagal menyimpan persetujuan. Coba lagi.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="consent-title"
    >
      <div
        ref={dialogRef}
        className="w-full max-w-lg studio-card overflow-hidden max-h-[90dvh] flex flex-col"
      >
        <div className="brick-stud-bar" aria-hidden="true" />
        <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-[var(--bg-elevated)] border-b-2 border-[var(--border-ink)]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 studio-badge-volt inline-flex items-center justify-center">
              <PixelShieldIcon className="w-5 h-5" />
            </span>
            <h2 id="consent-title" className="font-display text-lg font-bold">
              Persetujuan data
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center studio-btn-secondary"
              aria-label="Tutup dialog persetujuan"
            >
              <PixelCloseIcon className="w-4 h-4" />
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto text-sm">
          <p className="text-xs sm:text-sm studio-muted leading-relaxed">
            File CV, detail jobdesk, dan transkrip diproses untuk menyusun pertanyaan dan Scorecard. Data terenkripsi dan dihapus otomatis setelah 30 hari.
          </p>

          <div className="space-y-3">
            <label
              htmlFor="consent-data"
              className="flex items-start gap-3 p-4 min-h-[44px] studio-elevated"
            >
              <span className="relative mt-0.5 shrink-0">
                <input
                  id="consent-data"
                  type="checkbox"
                  checked={dataProcessing}
                  onChange={(e) => setDataProcessing(e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 inline-flex items-center justify-center border-2 border-[var(--border-pop)] peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--text-primary)] ${
                    dataProcessing
                      ? 'bg-[var(--accent-volt)] text-[var(--accent-volt-ink)]'
                      : 'bg-[var(--bg-card)] text-transparent'
                  }`}
                >
                  <PixelCheckIcon className="w-3.5 h-3.5" />
                </span>
              </span>
              <span className="text-xs sm:text-sm leading-snug">
                <strong>Wajib:</strong> Setuju pemrosesan CV/JD dan transkrip wawancara.
              </span>
            </label>

            <label
              htmlFor="consent-audio"
              className="flex items-start gap-3 p-4 min-h-[44px] studio-elevated"
            >
              <span className="relative mt-0.5 shrink-0">
                <input
                  id="consent-audio"
                  type="checkbox"
                  checked={audioRecording}
                  onChange={(e) => setAudioRecording(e.target.checked)}
                  className="peer sr-only"
                />
                <span
                  aria-hidden="true"
                  className={`w-5 h-5 inline-flex items-center justify-center border-2 border-[var(--border-pop)] peer-focus-visible:outline peer-focus-visible:outline-[3px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--text-primary)] ${
                    audioRecording
                      ? 'bg-[var(--accent-volt)] text-[var(--accent-volt-ink)]'
                      : 'bg-[var(--bg-card)] text-transparent'
                  }`}
                >
                  <PixelCheckIcon className="w-3.5 h-3.5" />
                </span>
              </span>
              <span className="text-xs sm:text-sm leading-snug">
                <strong>Opsional:</strong> Izinkan perekaman suara untuk mode mikrofon.
              </span>
            </label>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3.5 studio-alert-error text-xs font-semibold"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[48px] px-5 py-3 studio-btn-volt disabled:opacity-60 font-display font-bold text-sm"
          >
            {submitting ? 'Menyimpan...' : 'Setuju & Lanjutkan'}
          </button>
        </form>
      </div>
    </div>
  );
};
