import React, { useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, ApiError, type InterviewType } from '../api/client';
import { AppHeader } from '../components/common/AppHeader';
import { AudioWaveVisualizer } from '../components/common/AudioWaveVisualizer';
import { BrandMark } from '../components/common/BrandMark';
import { ConsentModal } from '../components/common/ConsentModal';
import {
  MascotAnimal,
  type MascotExpression,
} from '../components/mascot/MascotAnimal';
import { useAuth } from '../context/AuthContext';

const PREVIEW_EXPRESSIONS: Array<{
  id: MascotExpression;
  label: string;
  line: string;
}> = [
  {
    id: 'greeting',
    label: 'Sapaan',
    line: 'Halo! Ceritakan proyek terakhir yang paling berdampak.',
  },
  {
    id: 'listening',
    label: 'Dengar',
    line: 'Saya catat. Lanjutkan bagian metrik keberhasilannya.',
  },
  {
    id: 'thinking',
    label: 'Pikir',
    line: 'Di CV ada migrasi database. Apa trade-off terbesarnya?',
  },
  {
    id: 'impressed',
    label: 'Apresiasi',
    line: 'Struktur STAR rapi dan angka hasilnya terukur.',
  },
];

const CAPABILITIES: Array<{
  title: string;
  detail: string;
  spec: string;
}> = [
  {
    title: 'Upload file CV langsung',
    detail: 'Unggah PDF, DOCX, TXT, atau MD (maks. 5 MB). Email dan nomor telepon disamarkan otomatis sebelum diproses.',
    spec: 'PDF / DOCX / TXT',
  },
  {
    title: 'Jobdesk preset atau custom',
    detail: 'Pilih posisi umum atau tulis nama role dan deskripsi pekerjaan agar pertanyaan sesuai tanggung jawab target.',
    spec: 'Preset + Custom',
  },
  {
    title: 'Suara dan teks fleksibel',
    detail: 'Jawab lewat mikrofon dengan deteksi jeda atau ketik langsung. Ganti mode kapan saja di tengah sesi.',
    spec: 'Indonesia / English',
  },
  {
    title: 'Latihan ulang tanpa kuota',
    detail: 'Kode undangan aktif bisa dipakai berulang kali untuk mencoba berbagai posisi dan format wawancara.',
    spec: 'Unlimited sesi',
  },
];

const FORMATS: Array<{
  id: InterviewType;
  title: string;
  focus: string;
  prompt: string;
}> = [
  {
    id: 'hr_behavioral',
    title: 'HR Behavioral',
    focus: 'Struktur STAR, penyelesaian konflik tim, dan kepemimpinan pribadi.',
    prompt: 'Saat prioritas tim berubah mendadak, apa langkah pertamamu?',
  },
  {
    id: 'technical',
    title: 'Technical / Role',
    focus: 'Pemahaman konsep inti, arsitektur sistem, dan trade-off teknis.',
    prompt: 'Jika kueri melambat saat data naik 10x, apa yang kamu periksa dulu?',
  },
  {
    id: 'case_study',
    title: 'Case Study',
    focus: 'Kerangka berpikir terstruktur, prioritas metrik, dan analisis akar masalah.',
    prompt: 'Aktivasi pengguna baru turun 15% dalam 2 minggu. Bagaimana investigasinya?',
  },
  {
    id: 'startup_pitching',
    title: 'Startup Pitching',
    focus: 'Ketajaman masalah pasar, validasi traksi awal, dan model bisnis.',
    prompt: 'Mengapa pengguna mau pindah ke produkmu dalam 30 hari pertama?',
  },
];

export const LandingPage: React.FC = () => {
  const navigate = useNavigate();
  const { authenticated, consent, setAuthData, refreshAuth } = useAuth();

  const [inviteCode, setInviteCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showConsent, setShowConsent] = useState(false);

  const [expr, setExpr] = useState<MascotExpression>('greeting');
  const [formatId, setFormatId] = useState<InterviewType>('hr_behavioral');
  const inviteInputRef = useRef<HTMLInputElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const activeExpr =
    PREVIEW_EXPRESSIONS.find((p) => p.id === expr) ?? PREVIEW_EXPRESSIONS[0];
  const activeFormat =
    FORMATS.find((f) => f.id === formatId) ?? FORMATS[0];

  const focusInviteInput = () => {
    inviteInputRef.current?.scrollIntoView({
      behavior: 'smooth',
      block: 'center',
    });
    window.setTimeout(() => inviteInputRef.current?.focus(), 220);
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inviteCode.trim();
    if (!trimmed) {
      setError('Masukkan kode undangan.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await api.verifyInviteCode(trimmed);
      setAuthData(res.quota, res.consent);
      if (!res.consent.dataProcessing) {
        setShowConsent(true);
      } else {
        navigate('/mulai');
      }
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Kode undangan tidak valid.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleContinue = () => {
    if (!consent.dataProcessing) {
      setShowConsent(true);
    } else {
      navigate('/mulai');
    }
  };

  const handleFormatKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const nextIndex = (index + 1) % FORMATS.length;
      setFormatId(FORMATS[nextIndex].id);
      tabRefs.current[nextIndex]?.focus();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prevIndex = (index - 1 + FORMATS.length) % FORMATS.length;
      setFormatId(FORMATS[prevIndex].id);
      tabRefs.current[prevIndex]?.focus();
    }
  };

  return (
    <div className="min-h-screen flex flex-col studio-canvas">
      <a href="#main-content" className="skip-link">
        Lewati ke konten utama
      </a>

      <AppHeader variant="landing" onFocusInviteInput={focusInviteInput} />

      <main id="main-content" className="flex-1">
        {/* 1. Asymmetric Pixel Brick Hero */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 pb-10 sm:pt-14 sm:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
            <div className="lg:col-span-7 space-y-6 min-w-0">
              <h1 className="fluid-hero-title font-bold">
                Latihan wawancara kerja,{' '}
                <span className="inline-block px-2.5 py-0.5 studio-badge-volt">
                  langsung praktik.
                </span>
              </h1>

              <p className="text-base sm:text-lg studio-muted max-w-xl leading-relaxed">
                Unggah file CV, atur posisi target, jawab lewat suara atau teks, dan evaluasi hasil pada Scorecard 3 dimensi tanpa batas sesi.
              </p>

              {/* Invite Code Brick Gate */}
              <div className="max-w-lg studio-card overflow-hidden">
                <div className="brick-stud-bar" aria-hidden="true" />
                <div className="p-5 sm:p-6 space-y-3">
                  {authenticated ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="font-display text-base font-bold">Akses studio aktif</p>
                        <p className="text-xs studio-muted">
                          Sesi latihan unlimited tersedia untuk kode undangan Anda.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleContinue}
                        className="min-h-[48px] px-5 py-2.5 studio-btn-volt font-display text-sm font-bold shrink-0"
                      >
                        Buka Setup Wawancara
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleVerify} className="space-y-3">
                      <label
                        htmlFor="invite-code"
                        className="block font-display text-xs font-bold studio-muted"
                      >
                        Kode undangan akses studio
                      </label>
                      <div className="flex flex-col sm:flex-row gap-3">
                        <input
                          ref={inviteInputRef}
                          id="invite-code"
                          type="text"
                          value={inviteCode}
                          onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                          placeholder="A1B2-C3D4-E5F6"
                          autoComplete="off"
                          className="flex-1 min-h-[48px] px-4 py-2.5 studio-elevated font-mono tracking-wider text-sm"
                        />
                        <button
                          type="submit"
                          disabled={loading}
                          className="min-h-[48px] px-5 py-2.5 studio-btn-volt disabled:opacity-60 font-display text-sm font-bold shrink-0"
                        >
                          {loading ? 'Memeriksa...' : 'Masuk Studio'}
                        </button>
                      </div>
                      {error && (
                        <p
                          role="alert"
                          className="text-xs font-semibold studio-alert-error px-3.5 py-2.5"
                        >
                          {error}
                        </p>
                      )}
                    </form>
                  )}
                </div>
              </div>
            </div>

            {/* Interactive Pixel Mascot Baseplate Stage */}
            <div className="lg:col-span-5 min-w-0">
              <div className="studio-card overflow-hidden">
                <div className="brick-stud-bar" aria-hidden="true" />
                <div className="p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-3 border-b-2 border-[var(--border-divider)]">
                    <span className="font-display text-sm font-bold">
                      Pratinjau Pewawancara
                    </span>
                    <span className="px-2.5 py-1 studio-badge-coral font-display text-xs font-bold">
                      {activeExpr.label}
                    </span>
                  </div>

                  <div className="studio-stage p-4 flex flex-col items-center gap-3">
                    <MascotAnimal
                      expression={expr}
                      mouthShape={expr === 'greeting' ? 'open' : 'closed'}
                      isSpeaking={expr === 'greeting'}
                      className="w-40 h-44 sm:w-44 sm:h-48"
                    />

                    <AudioWaveVisualizer
                      mode={expr === 'greeting' ? 'ai' : expr === 'listening' ? 'user' : 'idle'}
                      level={expr === 'listening' ? 58 : 0}
                      className="w-full max-w-[220px]"
                    />
                  </div>

                  <div className="studio-panel p-3.5 text-sm font-medium leading-relaxed">
                    &ldquo;{activeExpr.line}&rdquo;
                  </div>

                  <div
                    role="group"
                    aria-label="Pilih ekspresi Kivo"
                    className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                  >
                    {PREVIEW_EXPRESSIONS.map((item) => {
                      const active = item.id === expr;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setExpr(item.id)}
                          className={`min-h-[44px] px-2 font-display text-xs font-bold ${
                            active ? 'studio-btn-active' : 'studio-btn-secondary'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 2. Alur & Kemampuan (Stepped Brick Spec Ledger, RHYTHM 3) */}
        <section
          id="alur"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-14"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-4 space-y-3">
              <h2 className="fluid-section-title font-bold">
                Disiapkan untuk latihan terarah
              </h2>
              <p className="text-sm studio-muted leading-relaxed">
                Pengaturan diselesaikan sebelum wawancara dimulai agar sesi berjalan fokus.
              </p>
            </div>

            <div className="lg:col-span-8 studio-surface">
              <div className="divide-y-2 divide-[var(--border-divider)]">
                {CAPABILITIES.map((cap) => (
                  <div
                    key={cap.title}
                    className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-3 sm:gap-4 items-baseline"
                  >
                    <div className="sm:col-span-5 space-y-1.5">
                      <h3 className="font-display text-base sm:text-lg font-bold leading-snug">
                        {cap.title}
                      </h3>
                      <span className="inline-block px-2 py-0.5 studio-panel text-xs font-bold studio-accent-text">
                        {cap.spec}
                      </span>
                    </div>
                    <p className="sm:col-span-7 text-sm studio-muted leading-relaxed">
                      {cap.detail}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* 3. Format Explorer (WAI-ARIA Tabs Brick Panel) */}
        <section id="format" className="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
          <div className="studio-surface p-5 sm:p-8 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="fluid-section-title font-bold">Empat format wawancara</h2>
                <span className="px-3 py-1 studio-panel font-display text-xs font-bold">
                  <span className="font-mono">4</span> atau <span className="font-mono">6</span> soal
                </span>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
                role="tablist"
                aria-label="Format wawancara"
              >
                {FORMATS.map((fmt, idx) => {
                  const active = fmt.id === formatId;
                  return (
                    <button
                      key={fmt.id}
                      ref={(el) => {
                        tabRefs.current[idx] = el;
                      }}
                      id={`tab-${fmt.id}`}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      aria-controls="format-tabpanel"
                      tabIndex={active ? 0 : -1}
                      onClick={() => setFormatId(fmt.id)}
                      onKeyDown={(e) => handleFormatKeyDown(e, idx)}
                      className={`min-h-[48px] px-4 py-2.5 text-left font-display text-xs sm:text-sm font-bold ${
                        active ? 'studio-btn-active' : 'studio-btn-secondary'
                      }`}
                    >
                      {fmt.title}
                    </button>
                  );
                })}
              </div>

              <div
                id="format-tabpanel"
                role="tabpanel"
                aria-labelledby={`tab-${activeFormat.id}`}
                className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center pt-4 border-t-2 border-[var(--border-divider)]"
              >
                <div className="md:col-span-6 space-y-1.5">
                  <p className="font-display text-xs font-bold studio-muted">Fokus penilaian</p>
                  <p className="text-sm sm:text-base font-medium leading-relaxed">
                    {activeFormat.focus}
                  </p>
                </div>
                <div className="md:col-span-6 studio-stage p-4 space-y-1.5">
                  <p className="font-display text-xs font-bold studio-coral-text">Contoh pertanyaan</p>
                  <p className="text-sm font-semibold leading-relaxed">
                    &ldquo;{activeFormat.prompt}&rdquo;
                  </p>
                </div>
              </div>
          </div>
        </section>

        {/* 4. Evaluasi Specimen & Privasi */}
        <section id="evaluasi" className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 pb-14 sm:pt-8 sm:pb-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-7 studio-card overflow-hidden">
              <div className="brick-stud-bar" aria-hidden="true" />
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-[var(--border-divider)] pb-4">
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold studio-muted">
                      Contoh Scorecard (data ilustrasi)
                    </p>
                    <h2 className="font-display text-xl font-bold">
                      Product Analyst
                    </h2>
                  </div>
                  <div className="px-4 py-2 studio-badge-volt font-mono text-base font-bold tabular-nums">
                    78/100
                  </div>
                </div>

                <div className="space-y-4">
                  {[
                    { label: 'Isi jawaban', val: 82, note: 'Relevansi dan struktur jawaban' },
                    { label: 'Gaya bicara', val: 74, note: 'Kecepatan WPM dan kata pengisi' },
                    { label: 'Kesesuaian CV/JD', val: 76, note: 'Keterkaitan pengalaman dengan posisi' },
                  ].map((d) => (
                    <div key={d.label} className="space-y-1.5">
                      <div className="flex flex-wrap justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-bold">
                          {d.label}{' '}
                          <span className="studio-muted font-normal">({d.note})</span>
                        </span>
                        <span className="font-mono text-xs font-bold tabular-nums">{d.val}</span>
                      </div>
                      <div className="h-4 studio-track overflow-hidden">
                        <div
                          className="h-full studio-track-fill"
                          style={{ width: `${d.val}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 studio-surface flex flex-col">
              <div className="p-5 sm:p-6 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <h2 className="font-display text-xl font-bold">Kontrol privasi data</h2>
                  <p className="text-sm studio-muted leading-relaxed">
                    Rekaman suara dan file CV/JD terenkripsi dihapus otomatis dalam 30 hari, transkrip setelah 90 hari. Anda bisa menghapus sesi permanen kapan saja.
                  </p>
                </div>
                {authenticated ? (
                  <Link
                    to="/privasi"
                    className="min-h-[48px] inline-flex items-center justify-center px-5 studio-btn-secondary font-display text-sm font-bold"
                  >
                    Kelola Data Sesi
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={focusInviteInput}
                    className="min-h-[48px] inline-flex items-center justify-center px-5 studio-btn-volt font-display text-sm font-bold"
                  >
                    Isi Kode Undangan di Atas
                  </button>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="studio-footer">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4">
          <BrandMark />
          <div className="flex flex-wrap items-center gap-4 text-xs font-display font-bold studio-muted">
            <a href="#alur" className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)]">
              Alur Latihan
            </a>
            <a href="#format" className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)]">
              Format
            </a>
            <a href="#evaluasi" className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)]">
              Evaluasi
            </a>
            {authenticated && (
              <>
                <Link to="/riwayat" className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)]">
                  Riwayat
                </Link>
                <Link to="/privasi" className="min-h-[44px] inline-flex items-center hover:text-[var(--text-primary)]">
                  Privasi
                </Link>
              </>
            )}
          </div>
        </div>
      </footer>

      <ConsentModal
        isOpen={showConsent}
        onClose={() => setShowConsent(false)}
        onSuccess={async () => {
          setShowConsent(false);
          await refreshAuth();
          navigate('/mulai');
        }}
      />
    </div>
  );
};
