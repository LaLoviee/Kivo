import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BrandMark } from './BrandMark';

interface AppHeaderProps {
  variant?: 'landing' | 'app';
  onFocusInviteInput?: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  variant = 'app',
  onFocusInviteInput,
}) => {
  const { authenticated } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [menuOpen]);

  const isLanding = variant === 'landing';

  const navLinks = authenticated
    ? [
        { to: '/mulai', label: 'Setup' },
        { to: '/riwayat', label: 'Riwayat' },
        { to: '/privasi', label: 'Privasi' },
      ]
    : [];

  const landingAnchors = isLanding
    ? [
        { href: '#alur', label: 'Alur Latihan' },
        { href: '#format', label: 'Format' },
        { href: '#evaluasi', label: 'Evaluasi' },
      ]
    : [];

  return (
    <header className="w-full studio-card border-x-0 border-t-0 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center rounded-lg px-1"
          aria-label="Beranda Kivo"
        >
          <BrandMark />
        </Link>

        {/* Desktop Nav */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-2 text-sm"
        >
          {landingAnchors.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="min-h-[44px] px-3 inline-flex items-center rounded-lg studio-muted hover:text-[var(--text-primary)] font-medium transition-colors duration-150"
            >
              {item.label}
            </a>
          ))}

          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`min-h-[44px] px-3.5 inline-flex items-center rounded-lg font-semibold transition-colors duration-150 ${
                  active
                    ? 'studio-btn-secondary font-bold underline decoration-2 underline-offset-4'
                    : 'studio-muted hover:text-[var(--text-primary)]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
            title={theme === 'dark' ? 'Mode terang' : 'Mode gelap'}
            className="min-h-[44px] min-w-[44px] ml-1 inline-flex items-center justify-center rounded-lg studio-btn-secondary transition-colors duration-150"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {!authenticated && isLanding && onFocusInviteInput && (
            <button
              type="button"
              onClick={onFocusInviteInput}
              className="ml-1 min-h-[44px] px-4 rounded-lg studio-btn-volt text-sm font-bold transition-colors duration-150"
            >
              Masukkan Kode
            </button>
          )}
        </nav>

        {/* Mobile Controls */}
        <div className="flex md:hidden items-center gap-2">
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
            ref={triggerRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 rounded-lg studio-btn-secondary text-xs font-semibold"
          >
            {menuOpen ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Menu className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navigasi seluler"
          className="md:hidden border-t border-[var(--border-divider)] studio-card px-4 py-3 space-y-2"
        >
          {landingAnchors.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="min-h-[44px] px-3 flex items-center rounded-lg text-sm font-medium"
            >
              {item.label}
            </a>
          ))}

          {navLinks.map((item) => {
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                onClick={() => setMenuOpen(false)}
                className={`min-h-[44px] px-3 flex items-center rounded-lg text-sm font-semibold ${
                  active ? 'studio-btn-secondary underline decoration-2 underline-offset-4' : ''
                }`}
              >
                {item.label}
              </Link>
            );
          })}

          {!authenticated && isLanding && onFocusInviteInput && (
            <button
              type="button"
              onClick={() => {
                setMenuOpen(false);
                onFocusInviteInput();
              }}
              className="w-full min-h-[44px] px-4 rounded-lg studio-btn-volt text-sm font-bold"
            >
              Masukkan Kode
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
