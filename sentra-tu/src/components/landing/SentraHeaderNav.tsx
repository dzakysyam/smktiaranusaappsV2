'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import GooeyNav from '@/components/bits/gooey-nav';

const NAV_ITEMS = [
  { label: 'Beranda', href: '/#beranda' },
  { label: 'Alur kerja', href: '/#perjalanan' },
  { label: 'Ringkasan', href: '/#ringkasan-akhir' },
  { label: 'Masuk ke SENTRA', href: '/masuk' },
];

export function SentraHeaderNav() {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      if (window.innerWidth >= 768) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  return (
    <div className="sentra-header-nav">
      <div className="sentra-desktop-nav">
        <GooeyNav
          items={NAV_ITEMS}
          initialActiveIndex={0}
          theme="light"
          color="#123568"
          activeTextColor="#fffdf8"
          size="sm"
          frame
          particleCount={15}
          spread={56}
          animationTime={600}
          timeVariance={300}
          gooeyness={0.5}
          wobble={0.5}
          hoverEffect
        />
      </div>

      <button
        type="button"
        className="sentra-mobile-hamburger"
        aria-label={menuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
        aria-expanded={menuOpen}
        aria-controls="sentra-mobile-nav-panel"
        onClick={() => setMenuOpen((v) => !v)}
      >
        {menuOpen ? (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        )}
      </button>

      {menuOpen ? (
        <nav id="sentra-mobile-nav-panel" className="sentra-mobile-dropdown" aria-label="Navigasi SENTRA">
          {NAV_ITEMS.map((item) => {
            const isCta = item.href === '/masuk';
            return (
              <Link
                key={item.href}
                href={item.href}
                className={isCta ? 'sentra-mobile-link is-cta' : 'sentra-mobile-link'}
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}
