'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { TRACER_ROLE_LABELS, type TracerActor } from '@/lib/tracer-domain';
import { AccountMenu, SidebarProfile, useProfileShell } from './profile-menu';
import { ReminderBell } from './report-reminder';
import { NavbarLogoSticker } from './sticker-peel';
import { DashboardThemeToggle } from '@/components/theme-toggle';
import { FloatingDockNav } from '@/components/ui/floating-dock-navigation';

function ChevronsLeftIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
      <path d="m11 17-5-5 5-5" />
      <path d="m18 17-5-5 5-5" />
    </svg>
  );
}

function ChevronsRightIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
      <path d="m13 17 5-5-5-5" />
      <path d="m6 17 5-5-5-5" />
    </svg>
  );
}

function HamburgerIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" width="20" height="20" aria-hidden="true">
      <path d="M4 6h16M4 12h16M4 18h16" />
    </svg>
  );
}

function NavIcon({ kind }: { kind: 'dashboard' | 'verify' | 'import' | 'settings' | 'humanis' }) {
  const props = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (kind) {
    case 'dashboard':
      return <svg {...props}><path d="M2 10 12 5l10 5-10 5-10-5Z" /><path d="M6 12v5c2 1.5 10 1.5 12 0v-5" /></svg>;
    case 'verify':
      return <svg {...props}><rect x="4" y="4" width="16" height="16" rx="2" /><path d="m8.5 12.5 2.5 2.5 4.5-5" /></svg>;
    case 'import':
      return <svg {...props}><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M4 19h16" /></svg>;
    case 'settings':
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17m10-10 2.1-2.1" /></svg>;
    case 'humanis':
      return <svg {...props}><circle cx="12" cy="12" r="2.5" /><circle cx="5" cy="7" r="1.5" /><circle cx="19" cy="7" r="1.5" /><circle cx="5" cy="17" r="1.5" /><circle cx="19" cy="17" r="1.5" /><path d="m6.5 8 3.5 2.5m7.5-2.5L14 10.5M6.5 16l3.5-2.5m7.5 2.5L14 13.5" /></svg>;
  }
}

export function TracerShell({
  actor,
  humanisPortalUrl,
  children,
}: {
  actor: TracerActor;
  humanisPortalUrl: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);

  const isBk = actor.role === 'BK' || actor.role === 'TATA_USAHA' || actor.role === 'ADMIN_IT';
  const roleLabel = TRACER_ROLE_LABELS[actor.role];
  const { profile, setProfile, presence } = useProfileShell(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await fetch('/api/v1/auth/session', { method: 'DELETE' });
      router.push('/');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className={`app-shell${collapsed ? ' is-collapsed' : ''}`}>
      {open ? (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="sidebar-backdrop"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside className={`sidebar${open ? ' sidebar-open' : ''}${collapsed ? ' is-collapsed' : ''}`} aria-label="Navigasi Tracer Study">
        <div className="sidebar-head">
          <Link href="/" className="sidebar-brand" onClick={() => setOpen(false)}>
            <NavbarLogoSticker size={40} />
            <div className="sidebar-brand-text">
              <p className="brand-title">Tracer Study</p>
              <p className="brand-sub">SMK Tiara Nusa One</p>
            </div>
          </Link>
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? 'Perluas sidebar' : 'Ringkas sidebar'}
            title={collapsed ? 'Perluas sidebar' : 'Ringkas sidebar'}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed((v) => !v)}
          >
            {collapsed ? <ChevronsRightIcon /> : <ChevronsLeftIcon />}
          </button>
          <button
            type="button"
            className="sidebar-mobile-close-btn"
            aria-label="Tutup menu navigasi"
            title="Tutup menu navigasi"
            onClick={() => setOpen(false)}
          >
            <ChevronsLeftIcon />
          </button>
        </div>

        <div className="sidebar-profile-wrap">
          <SidebarProfile name={actor.displayName} role={roleLabel} profile={profile} presence={presence} />
        </div>

        <nav className="sidebar-nav">
          <div>
            <p className="nav-group-label">UMUM</p>
            <ul className="nav-list">
              <li>
                <Link
                  href="/"
                  title={collapsed ? 'Dashboard Tracer Study' : undefined}
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname === '/' ? 'nav-link-active' : ''}`}
                >
                  <NavIcon kind="dashboard" />
                  <span className="nav-link-label">Dashboard Tracer Study</span>
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="nav-group-label">VERIFIKASI &amp; DATA</p>
            <ul className="nav-list">
              <li>
                <Link
                  href="/verifikasi"
                  title={collapsed ? (isBk ? 'Sistem Verifikasi BK' : 'Pantau Verifikasi Alumni') : undefined}
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname.startsWith('/verifikasi') ? 'nav-link-active' : ''}`}
                >
                  <NavIcon kind="verify" />
                  <span className="nav-link-label">{isBk ? 'Sistem Verifikasi BK' : 'Pantau Verifikasi Alumni'}</span>
                </Link>
              </li>
              {isBk ? (
                <li>
                  <Link
                    href="/impor"
                    title={collapsed ? 'Impor Lulusan Resmi' : undefined}
                    onClick={() => setOpen(false)}
                    className={`nav-link ${pathname.startsWith('/impor') ? 'nav-link-active' : ''}`}
                  >
                    <NavIcon kind="import" />
                    <span className="nav-link-label">Impor Lulusan Resmi</span>
                  </Link>
                </li>
              ) : null}
            </ul>
          </div>

          <div>
            <p className="nav-group-label">SISTEM</p>
            <ul className="nav-list">
              <li>
                <Link
                  href="/pengaturan"
                  title={collapsed ? 'Pengaturan' : undefined}
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname.startsWith('/pengaturan') ? 'nav-link-active' : ''}`}
                >
                  <NavIcon kind="settings" />
                  <span className="nav-link-label">Pengaturan</span>
                </Link>
              </li>
              <li>
                <a
                  href={`${humanisPortalUrl}/modul/alumni`}
                  title={collapsed ? 'Buka di Humanis Insight' : undefined}
                  className="nav-link"
                >
                  <NavIcon kind="humanis" />
                  <span className="nav-link-label">Buka di Humanis Insight</span>
                </a>
              </li>
            </ul>
          </div>
        </nav>

      </aside>

      <div className="main-wrap">
        <header className="top-header">
          <div className="row">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Buka menu navigasi"
              title="Buka menu navigasi"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <HamburgerIcon />
            </button>
            <span className={`badge ${isBk ? 'badge-green' : 'badge-role-head'}`}>
              {TRACER_ROLE_LABELS[actor.role]}
            </span>
          </div>

          <div className="row">
            <DashboardThemeToggle />
            <ReminderBell />
            <AccountMenu
              name={actor.displayName}
              role={roleLabel}
              preview={false}
              profile={profile}
              setProfile={setProfile}
              presence={presence}
              onLogout={loggingOut ? undefined : () => void handleLogout()}
            />
          </div>
        </header>

        <main className="container">{children}</main>
      </div>

      <FloatingDockNav
        ariaLabel="Navigasi cepat Tracer Study"
        items={[
          { href: '/', label: 'Dashboard', icon: <NavIcon kind="dashboard" />, active: pathname === '/' },
          { href: '/verifikasi', label: 'Verifikasi', icon: <NavIcon kind="verify" />, active: pathname.startsWith('/verifikasi') },
          ...(isBk ? [{ href: '/impor', label: 'Impor', icon: <NavIcon kind="import" />, active: pathname.startsWith('/impor') }] : []),
          { href: '/pengaturan', label: 'Pengaturan', icon: <NavIcon kind="settings" />, active: pathname.startsWith('/pengaturan') },
          { href: `${humanisPortalUrl}/modul/alumni`, label: 'Humanis', icon: <NavIcon kind="humanis" /> },
        ]}
      />
    </div>
  );
}
