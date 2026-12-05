import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTheme } from '../../context/ThemeContext';
import { BrandMark } from './BrandMark';
import {
  PixelCloseIcon,
  PixelMenuIcon,
  PixelMoonIcon,
  PixelSunIcon,
} from './PixelIcons';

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
    <header className="w-full studio-header sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <Link
          to="/"
          className="min-h-[44px] inline-flex items-center pr-2"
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
              className="min-h-[44px] px-3.5 inline-flex items-center studio-muted hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] font-display font-bold transition-colors duration-100"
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
                className={`min-h-[44px] px-4 inline-flex items-center font-display font-bold text-sm ${
                  active
                    ? 'studio-btn-active'
                    : 'studio-muted hover:text-[var(--text-primary)] hover:bg-[var(--bg-elevated)] transition-colors duration-100'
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
            className="min-h-[44px] min-w-[44px] ml-1 inline-flex items-center justify-center studio-btn-secondary"
          >
            {theme === 'dark' ? (
              <PixelSunIcon className="w-4 h-4" />
            ) : (
              <PixelMoonIcon className="w-4 h-4" />
            )}
          </button>

          {!authenticated && isLanding && onFocusInviteInput && (
            <button
              type="button"
              onClick={onFocusInviteInput}
              className="ml-1 min-h-[44px] px-4 studio-btn-volt font-display text-sm font-bold"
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
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center studio-btn-secondary"
          >
            {theme === 'dark' ? (
              <PixelSunIcon className="w-4 h-4" />
            ) : (
              <PixelMoonIcon className="w-4 h-4" />
            )}
          </button>

          <button
            ref={triggerRef}
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-expanded={menuOpen}
            aria-controls="mobile-nav-drawer"
            aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            className="min-h-[44px] px-3.5 inline-flex items-center gap-1.5 studio-btn-secondary font-display text-xs font-bold"
          >
            {menuOpen ? (
              <PixelCloseIcon className="w-4 h-4" />
            ) : (
              <PixelMenuIcon className="w-4 h-4" />
            )}
            <span>Menu</span>
          </button>
        </div>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Navigasi seluler"
          className="md:hidden border-t-2 border-[var(--border-ink)] bg-[var(--bg-card)] px-4 py-3 space-y-2"
        >
          {landingAnchors.map((item) => (
            <a
              key={item.href}
              href={item.href}
              onClick={() => setMenuOpen(false)}
              className="min-h-[44px] px-3.5 flex items-center font-display text-sm font-bold hover:bg-[var(--bg-elevated)]"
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
                className={`min-h-[44px] px-3.5 flex items-center font-display text-sm font-bold ${
                  active ? 'studio-btn-active' : 'hover:bg-[var(--bg-elevated)]'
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
              className="w-full min-h-[44px] px-4 studio-btn-volt font-display text-sm font-bold"
            >
              Masukkan Kode
            </button>
          )}
        </nav>
      )}
    </header>
  );
};
