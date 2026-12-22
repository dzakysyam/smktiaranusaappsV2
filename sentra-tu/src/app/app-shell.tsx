"use client";

import { useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import { ROLE_LABEL, isTuHead } from "@/lib/roles";
import { formatActorName } from "@/lib/ui-labels";
import { AccountMenu, SidebarProfile, useProfileShell } from "./profile-menu";
import { NavbarLogoSticker } from "@/components/sticker-peel";
import { ReminderBell } from "./report-reminder";
import { DashboardThemeToggle } from "@/components/theme-toggle";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";
import {
  ChartBar,
  CreditCard,
  FileText,
  FlowArrow,
  List,
  Receipt,
  SlidersHorizontal,
  Tray,
  Users,
  UsersThree,
} from "./icons";

type NavKey =
  | "dashboard"
  | "murid"
  | "tunggakan"
  | "pengaturan"
  | "surat-keluar"
  | "surat-masuk"
  | "arsip"
  | "laporan"
  | "keuangan"
  | "master";

type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  shortLabel: string;
  matchTitles: string[];
  icon: "summary" | "students" | "arrears" | "letter" | "inbox" | "report" | "finance" | "sliders" | "master";
};

const workspacePages: NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Beranda", shortLabel: "Beranda", matchTitles: ["beranda", "ringkasan kerja"], icon: "summary" },
  { key: "keuangan", href: "/keuangan", label: "Loket pembayaran", shortLabel: "Pembayaran", matchTitles: ["loket pembayaran", "keuangan siswa"], icon: "finance" },
  { key: "murid", href: "/murid", label: "Data murid", shortLabel: "Murid", matchTitles: ["data murid"], icon: "students" },
  { key: "tunggakan", href: "/tunggakan", label: "Tunggakan", shortLabel: "Tunggakan", matchTitles: ["tunggakan", "rekap tunggakan"], icon: "arrears" },
  { key: "laporan", href: "/laporan", label: "Laporan", shortLabel: "Laporan", matchTitles: ["laporan", "laporan pembiayaan", "laporan tu"], icon: "report" },
  { key: "pengaturan", href: "/pengaturan", label: "Pengaturan", shortLabel: "Atur", matchTitles: ["pengaturan", "pengaturan tarif dan tagihan", "pengaturan kepala tu"], icon: "sliders" },
  { key: "surat-keluar", href: "/surat", label: "Surat keluar", shortLabel: "Surat", matchTitles: ["surat keluar"], icon: "letter" },
  { key: "arsip", href: "/arsip", label: "Arsip & Dokumentasi", shortLabel: "Arsip", matchTitles: ["arsip & dokumentasi", "arsip"], icon: "inbox" },
  { key: "master", href: "/master", label: "Data master", shortLabel: "Master", matchTitles: ["data master"], icon: "master" },
];

const adminPages: NavItem[] = [
  { key: "master", href: "/master", label: "Data master", shortLabel: "Master", matchTitles: ["data master"], icon: "master" },
];

const previewPages: NavItem[] = [
  { key: "dashboard", href: "/preview/dashboard", label: "Beranda", shortLabel: "Beranda", matchTitles: ["beranda"], icon: "summary" },
  { key: "surat-keluar", href: "/preview/surat-keluar", label: "Surat keluar", shortLabel: "Surat", matchTitles: ["surat keluar"], icon: "letter" },
  { key: "surat-masuk", href: "/preview/surat-masuk", label: "Surat masuk", shortLabel: "Masuk", matchTitles: ["surat masuk"], icon: "inbox" },
  { key: "laporan", href: "/preview/laporan", label: "Laporan", shortLabel: "Laporan", matchTitles: ["laporan", "laporan tu", "laporan pembiayaan"], icon: "report" },
  { key: "keuangan", href: "/preview/keuangan", label: "Loket pembayaran", shortLabel: "Pembayaran", matchTitles: ["loket pembayaran", "keuangan siswa"], icon: "finance" },
];

const roleName = ROLE_LABEL;

function renderIcon(name: NavItem["icon"], active: boolean) {
  const weight = active ? "duotone" : "regular";
  switch (name) {
    case "summary":
      return <ChartBar size={18} weight={weight} aria-hidden="true" />;
    case "students":
      return <Users size={18} weight={weight} aria-hidden="true" />;
    case "arrears":
      return <Receipt size={18} weight={weight} aria-hidden="true" />;
    case "letter":
      return <FileText size={18} weight={weight} aria-hidden="true" />;
    case "inbox":
      return <Tray size={18} weight={weight} aria-hidden="true" />;
    case "report":
      return <FlowArrow size={18} weight={weight} aria-hidden="true" />;
    case "finance":
      return <CreditCard size={18} weight={weight} aria-hidden="true" />;
    case "sliders":
      return <SlidersHorizontal size={18} weight={weight} aria-hidden="true" />;
    case "master":
      return <UsersThree size={18} weight={weight} aria-hidden="true" />;
  }
}

export function AppShell({
  title,
  actor,
  preview = false,
  isDemo = false,
  children,
}: {
  title: string;
  actor: Actor | ClientActor;
  preview?: boolean;
  isDemo?: boolean;
  children?: React.ReactNode;
}) {
  const pathname = usePathname() || "/";
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isAdmin = !preview && actor.role === "admin";
  const canSeeMaster = !preview && (actor.role === "admin" || isTuHead(actor.role));
  const items = preview
    ? previewPages
    : isAdmin
      ? adminPages
      : workspacePages.filter(item => item.key !== "master" || canSeeMaster);
  const mobileItems = preview
    ? previewPages.filter(item => item.key !== "surat-masuk")
    : isAdmin
      ? adminPages
      : workspacePages.filter(
          item =>
            item.key === "dashboard" ||
            item.key === "keuangan" ||
            item.key === "tunggakan" ||
            item.key === "laporan",
        );

  const displayName = formatActorName(actor);
  const displayRole = roleName[actor.role];
  const normalizedTitle = title.trim().toLowerCase();
  const { profile, setProfile, presence } = useProfileShell(preview);

  const chevronsLeft = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
      <path d="m11 17-5-5 5-5" />
      <path d="m18 17-5-5 5-5" />
    </svg>
  );

  const chevronsRight = (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="20" height="20" aria-hidden="true">
      <path d="m13 17 5-5-5-5" />
      <path d="m6 17 5-5-5-5" />
    </svg>
  );

  return (
    <div className={`app-shell${collapsed ? " is-collapsed" : ""}`}>
      <aside
        className={`app-sidebar${drawerOpen ? " is-open" : ""}`}
        aria-label="Navigasi ruang kerja"
      >
        <div className={`app-sidebar-head${collapsed ? " is-collapsed-head" : ""}`}>
          <Link
            href={preview ? "/preview/dashboard" : isAdmin ? "/master" : "/dashboard"}
            className="app-sidebar-brand"
            aria-label={isAdmin ? "SENTRA, beranda data master" : "SENTRA, kembali ke beranda"}
            onClick={() => setDrawerOpen(false)}
          >
            {collapsed ? (
              <NavbarLogoSticker size={38} />
            ) : (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "10px" }}>
                <NavbarLogoSticker size={40} />
                <span style={{ display: "flex", flexDirection: "column", lineHeight: 1.15, textAlign: "left" }}>
                  <span className="sentra-brand-title" style={{ fontSize: "1.05rem", fontWeight: 800, letterSpacing: "-0.02em", color: "#123568" }}>
                    SENTRA
                  </span>
                  <span className="sentra-brand-sub" style={{ fontSize: "0.66rem", fontWeight: 700, letterSpacing: "0.03em", textTransform: "uppercase", color: "#434b59" }}>
                    Sistem Tata Usaha
                  </span>
                  <span className="sentra-brand-school" style={{ fontSize: "0.6rem", fontWeight: 600, color: "#8c6d46" }}>
                    SMK Tiara Nusa One
                  </span>
                </span>
              </span>
            )}
          </Link>
          <button
            type="button"
            className="app-toggle-desktop"
            aria-label={collapsed ? "Perluas sidebar" : "Ringkas sidebar"}
            title={collapsed ? "Perluas sidebar" : "Ringkas sidebar"}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(prev => !prev)}
          >
            {collapsed ? chevronsRight : chevronsLeft}
          </button>
          <button
            type="button"
            className="app-close"
            aria-label="Tutup menu navigasi"
            title="Tutup menu navigasi"
            onClick={() => setDrawerOpen(false)}
          >
            {chevronsLeft}
          </button>
        </div>

        <SidebarProfile name={displayName} role={displayRole} profile={profile} presence={presence} />

        <nav aria-label="Modul SENTRA">
          {items.map(page => {
            const active =
              page.label.toLowerCase() === normalizedTitle ||
              page.matchTitles.includes(normalizedTitle);
            return (
              <Link
                key={page.href}
                href={page.href}
                title={page.label}
                aria-current={active ? "page" : undefined}
                onClick={() => setDrawerOpen(false)}
              >
                <span className="nav-icon">{renderIcon(page.icon, active)}</span>
                <span className="nav-text">{page.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="app-sidebar-meta">
          <p className="app-sidebar-note">
            Pembiayaan Pangkal (SPMB), SPP, Kegiatan &amp; Laporan Keuangan Murid
          </p>
          <p className="app-sidebar-foot">SENTRA Tata Usaha · SMK Tiara Nusa One</p>
        </div>
      </aside>

      {drawerOpen && (
        <button
          type="button"
          className="app-overlay"
          aria-label="Tutup navigasi"
          onClick={() => setDrawerOpen(false)}
        />
      )}

      <div className="app-content">
        <header className="app-topbar">
          <div className="app-topbar-left">
            <button
              type="button"
              className="app-menu"
              aria-label="Buka menu navigasi"
              title="Buka menu navigasi"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <List size={20} weight="regular" aria-hidden="true" />
            </button>
            <div className="app-topbar-title-wrap">
              <strong className="app-topbar-heading">{title}</strong>
              <span className="app-topbar-sub">Tata Usaha SMK Tiara Nusa One</span>
            </div>
          </div>

          <div className="app-topbar-center" />

          <div className="app-account">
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
            {preview ? null : <ReminderBell />}
            <AccountMenu
              name={displayName}
              role={displayRole}
              preview={preview}
              profile={profile}
              setProfile={setProfile}
              presence={presence}
            />
          </div>
        </header>

        <div className="app-page">{children}</div>

        <FloatingDockNav
          ariaLabel="Navigasi cepat"
          items={mobileItems.map(page => {
            const active =
              pathname === page.href ||
              pathname.startsWith(`${page.href}/`) ||
              page.label.toLowerCase() === normalizedTitle ||
              page.matchTitles.includes(normalizedTitle);
            return {
              href: page.href,
              label: page.shortLabel,
              icon: renderIcon(page.icon, active),
              active,
            };
          })}
        />
      </div>
    </div>
  );
}
