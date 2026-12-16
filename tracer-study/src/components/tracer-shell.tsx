'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { TRACER_ROLE_LABELS, type TracerActor } from '@/lib/tracer-domain';
import { AccountMenu, SidebarProfile, useProfileShell } from './profile-menu';
import { ReminderBell } from './report-reminder';
import { NavbarLogoSticker } from './sticker-peel';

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
  const [loggingOut, setLoggingOut] = useState(false);

  const isBk = actor.role === 'BK';
  const roleLabel = TRACER_ROLE_LABELS[actor.role];
  const { profile, setProfile, presence } = useProfileShell(false);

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
    <div className="app-shell">
      {open ? (
        <button
          type="button"
          aria-label="Tutup navigasi"
          className="sidebar-backdrop"
          onClick={() => setOpen(false)}
        />
      ) : null}

      <aside className={`sidebar ${open ? 'sidebar-open' : ''}`} aria-label="Navigasi Tracer Study">
        <Link href="/" className="sidebar-brand" onClick={() => setOpen(false)}>
          <NavbarLogoSticker size={40} />
          <div>
            <p className="brand-title">Tracer Study</p>
            <p className="brand-sub">SMK Tiara Nusa One</p>
          </div>
        </Link>

        <SidebarProfile name={actor.displayName} role={roleLabel} profile={profile} presence={presence} />

        <nav className="sidebar-nav">
          <div>
            <p className="nav-group-label">UMUM</p>
            <ul className="nav-list">
              <li>
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname === '/' ? 'nav-link-active' : ''}`}
                >
                  Dashboard Tracer Study
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <p className="nav-group-label">VERIFIKASI & DATA</p>
            <ul className="nav-list">
              <li>
                <Link
                  href="/verifikasi"
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname.startsWith('/verifikasi') ? 'nav-link-active' : ''}`}
                >
                  {isBk ? 'Sistem Verifikasi BK' : 'Pantau Verifikasi Alumni'}
                </Link>
              </li>
              {isBk ? (
                <li>
                  <Link
                    href="/impor"
                    onClick={() => setOpen(false)}
                    className={`nav-link ${pathname.startsWith('/impor') ? 'nav-link-active' : ''}`}
                  >
                    Impor Lulusan Resmi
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
                  onClick={() => setOpen(false)}
                  className={`nav-link ${pathname.startsWith('/pengaturan') ? 'nav-link-active' : ''}`}
                >
                  Pengaturan
                </Link>
              </li>
              <li>
                <a href={`${humanisPortalUrl}/modul/alumni`} className="nav-link">
                  Buka di Humanis Insight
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
              className="btn btn-secondary mobile-menu-btn"
              onClick={() => setOpen((v) => !v)}
            >
              {open ? 'Tutup' : 'Menu'}
            </button>
            <span className={`badge ${isBk ? 'badge-green' : 'badge-blue'}`}>
              {TRACER_ROLE_LABELS[actor.role]}
            </span>
          </div>

          <div className="row">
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
    </div>
  );
}
