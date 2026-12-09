"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatEpointRoleLabel, hasPermission } from "@/lib/rbac";
import type { EpointSession } from "@/lib/session";
import { AccountMenu, SidebarProfile, useProfileShell } from "./profile-menu";
import { ReminderBell } from "./report-reminder";

export function EpointShell({
  session,
  title,
  breadcrumb,
  children,
}: {
  readonly session: EpointSession;
  readonly title: string;
  readonly breadcrumb: string;
  readonly children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const canCreatePoints = hasPermission(session.role, "epoint.points.create");
  const roleLabel = formatEpointRoleLabel(session.role);
  const { profile, setProfile, presence } = useProfileShell(false);

  const navItems = [
    { href: "/", label: "Dashboard Utama", show: true },
    { href: "/siswa", label: "Data Siswa", show: true },
    { href: "/pelanggaran", label: "Input Pelanggaran", show: canCreatePoints },
    { href: "/prestasi", label: "Input Prestasi", show: canCreatePoints },
    { href: "/laporan", label: "Laporan Rekap", show: true },
  ].filter((item) => item.show);

  const humanisUrl = process.env.NEXT_PUBLIC_HUMANIS_URL || "http://localhost:3000/modul";

  return (
    <div className="app-shell">
      <div
        className={`mobile-backdrop${navOpen ? " is-open" : ""}`}
        aria-hidden="true"
        onClick={() => setNavOpen(false)}
      />

      <aside className={`app-sidebar${navOpen ? " is-open" : ""}`} aria-label="Menu utama E-Point">
        <Link href="/" className="sidebar-brand" onClick={() => setNavOpen(false)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo-tiara-nusa.jpg" alt="Logo SMK Tiara Nusa One" width={38} height={38} />
          <span>
            <span className="sidebar-brand-title">E-Point V2</span>
            <span className="sidebar-brand-sub">SMK Tiara Nusa One</span>
          </span>
        </Link>

        <SidebarProfile name={session.name} role={roleLabel} profile={profile} presence={presence} />

        <nav className="sidebar-nav">
          <div className="sidebar-section">Operasional Poin</div>
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`sidebar-link${active ? " is-active" : ""}`}
                onClick={() => setNavOpen(false)}
              >
                <span>{item.label}</span>
              </Link>
            );
          })}

          <div className="sidebar-section">Portal Sekolah</div>
          <a href={humanisUrl} className="sidebar-link">
            <span>Kembali ke Humanis</span>
          </a>
        </nav>

      </aside>

      <div className="app-main">
        <header className="app-topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Buka menu navigasi"
              onClick={() => setNavOpen((v) => !v)}
            >
              Menu
            </button>
            <div>
              <div className="breadcrumb">{breadcrumb}</div>
              <h1 className="page-title">{title}</h1>
            </div>
          </div>

          <div className="topbar-right">
            <ReminderBell />
            <AccountMenu
              name={session.name}
              role={roleLabel}
              preview={false}
              profile={profile}
              setProfile={setProfile}
              presence={presence}
            />
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
