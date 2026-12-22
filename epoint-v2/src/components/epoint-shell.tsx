"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { formatEpointRoleLabel, hasPermission } from "@/lib/rbac";
import type { EpointSession } from "@/lib/session";
import { AccountMenu, SidebarProfile, useProfileShell } from "./profile-menu";
import { ReminderBell } from "./report-reminder";
import { NavbarLogoSticker } from "./sticker-peel";
import { DashboardThemeToggle } from "@/components/theme-toggle";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";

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

type NavIconKind = "dashboard" | "students" | "violation" | "achievement" | "report" | "settings" | "humanis";

function EpointNavIcon({ kind }: { kind: NavIconKind }) {
  const props = { width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (kind) {
    case "dashboard":
      return <svg {...props}><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></svg>;
    case "students":
      return <svg {...props}><circle cx="9" cy="8" r="3.5" /><path d="M3 19a6 6 0 0 1 12 0" /><circle cx="17" cy="10" r="2.5" /><path d="M16 19h5a4 4 0 0 0-4-4" /></svg>;
    case "violation":
      return <svg {...props}><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9 2.6 17.3A2 2 0 0 0 4.3 20h15.4a2 2 0 0 0 1.7-2.7L13.7 3.9a2 2 0 0 0-3.4 0Z" /></svg>;
    case "achievement":
      return <svg {...props}><circle cx="12" cy="14" r="5" /><path d="M9 3h6l-1.5 6h-3L9 3Z" /></svg>;
    case "report":
      return <svg {...props}><path d="M6 3h9l4 4v14H6V3Z" /><path d="M9 12h6M9 16h4" /></svg>;
    case "settings":
      return <svg {...props}><circle cx="12" cy="12" r="3" /><path d="M12 2v3m0 14v3M4.9 4.9l2.1 2.1m10 10 2.1 2.1M2 12h3m14 0h3M4.9 19.1 7 17m10-10 2.1-2.1" /></svg>;
    case "humanis":
      return <svg {...props}><circle cx="12" cy="12" r="2.5" /><circle cx="5" cy="7" r="1.5" /><circle cx="19" cy="7" r="1.5" /><circle cx="5" cy="17" r="1.5" /><circle cx="19" cy="17" r="1.5" /><path d="m6.5 8 3.5 2.5m7.5-2.5L14 10.5M6.5 16l3.5-2.5m7.5 2.5L14 13.5" /></svg>;
  }
}

export function EpointShell({
  session,
  title,
  breadcrumb,
  isDemo = false,
  children,
}: {
  readonly session: EpointSession;
  readonly title: string;
  readonly breadcrumb: string;
  readonly isDemo?: boolean;
  readonly children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [navOpen, setNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const canCreatePoints = hasPermission(session.role, "epoint.points.create");
  const roleLabel = formatEpointRoleLabel(session.role);
  const { profile, setProfile, presence } = useProfileShell(false);

  useEffect(() => {
    if (!navOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setNavOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [navOpen]);

  const allNavItems: { href: string; label: string; icon: NavIconKind; show: boolean }[] = [
    { href: "/", label: "Dashboard Utama", icon: "dashboard", show: true },
    { href: "/siswa", label: "Data Siswa", icon: "students", show: true },
    { href: "/pelanggaran", label: "Input Pelanggaran", icon: "violation", show: canCreatePoints },
    { href: "/prestasi", label: "Input Prestasi", icon: "achievement", show: canCreatePoints },
    { href: "/laporan", label: "Laporan Rekap", icon: "report", show: true },
    { href: "/pengaturan", label: "Pengaturan", icon: "settings", show: true },
  ];
  const navItems = allNavItems.filter((item) => item.show);

  const humanisUrl =
    process.env.NEXT_PUBLIC_HUMANIS_URL || "https://humanis-insight-smktn.vercel.app/modul";

  return (
    <div className={`app-shell${collapsed ? " is-collapsed" : ""}`}>
      <div
        className={`mobile-backdrop${navOpen ? " is-open" : ""}`}
        aria-hidden="true"
        onClick={() => setNavOpen(false)}
      />

      <aside className={`app-sidebar${navOpen ? " is-open" : ""}`} aria-label="Menu utama E-Point">
        <div className="sidebar-head">
          <Link href="/" className="sidebar-brand" onClick={() => setNavOpen(false)}>
            <NavbarLogoSticker size={40} />
            <span className="sidebar-brand-text">
              <span className="sidebar-brand-title">E-Point</span>
              <span className="sidebar-brand-sub">SMK Tiara Nusa One</span>
            </span>
          </Link>
          <button
            type="button"
            className="sidebar-collapse-btn"
            aria-label={collapsed ? "Perluas sidebar" : "Ringkas sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ringkas sidebar"}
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
            onClick={() => setNavOpen(false)}
          >
            <ChevronsLeftIcon />
          </button>
        </div>

        <div className="sidebar-profile-wrap">
          <SidebarProfile name={session.name} role={roleLabel} profile={profile} presence={presence} />
        </div>

        <nav className="sidebar-nav">
          <div className="sidebar-section">Operasional Poin</div>
          {navItems.map((item) => {
            const active =
              item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                className={`sidebar-link${active ? " is-active" : ""}`}
                onClick={() => setNavOpen(false)}
              >
                <span className="sidebar-link-inner">
                  <EpointNavIcon kind={item.icon} />
                  <span className="sidebar-link-label">{item.label}</span>
                </span>
              </Link>
            );
          })}

          <div className="sidebar-section">Portal Sekolah</div>
          <a
            href={humanisUrl}
            title={collapsed ? "Kembali ke Humanis" : undefined}
            className="sidebar-link"
          >
            <span className="sidebar-link-inner">
              <EpointNavIcon kind="humanis" />
              <span className="sidebar-link-label">Kembali ke Humanis</span>
            </span>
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
              title="Buka menu navigasi"
              aria-expanded={navOpen}
              onClick={() => setNavOpen((v) => !v)}
            >
              <HamburgerIcon />
            </button>
            <div>
              <div className="breadcrumb">{breadcrumb}</div>
              <h1 className="page-title">{title}</h1>
            </div>
          </div>

          <div className="topbar-right">
            {isDemo ? (
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  padding: "4px 10px",
                  borderRadius: "999px",
                  fontSize: "11px",
                  fontWeight: 700,
                  background: "#fef3c7",
                  color: "#78350f",
                  border: "1px solid #fcd34d",
                  whiteSpace: "nowrap",
                }}
              >
                Data Uji
              </span>
            ) : null}
            <DashboardThemeToggle />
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

      <FloatingDockNav
        ariaLabel="Navigasi cepat E-Point"
        items={navItems.slice(0, 5).map((item) => ({
          href: item.href,
          label: item.label,
          icon: <EpointNavIcon kind={item.icon} />,
          active: item.href === "/" ? pathname === "/" : pathname.startsWith(item.href),
        }))}
      />
    </div>
  );
}
