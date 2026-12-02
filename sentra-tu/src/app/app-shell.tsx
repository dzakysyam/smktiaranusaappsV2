"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Actor } from "@/lib/workflow";
import { ROLE_LABEL, isTuHead } from "@/lib/roles";
import { formatActorName } from "@/lib/ui-labels";
import {
  ChartBar,
  CreditCard,
  FileText,
  FlowArrow,
  List,
  Receipt,
  SignOut,
  SlidersHorizontal,
  Tray,
  Users,
  UsersThree,
  X,
} from "./icons";

type NavKey =
  | "dashboard"
  | "murid"
  | "tunggakan"
  | "pengaturan"
  | "surat-keluar"
  | "surat-masuk"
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
  isDemoMode = false,
  children,
}: {
  title: string;
  actor: Actor;
  preview?: boolean;
  isDemoMode?: boolean;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const isAdmin = !preview && actor.role === "admin";
  const canSeeMaster = !preview && (actor.role === "admin" || isTuHead(actor.role));
  const isHead = !preview && isTuHead(actor.role);
  const items = preview
    ? previewPages
    : isAdmin
      ? adminPages
      : workspacePages.filter(
          item => (item.key !== "master" || canSeeMaster) && (item.key !== "pengaturan" || isHead),
        );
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
  const accountTooltip =
    actor.subject && actor.subject !== displayName
      ? `${displayName} (${displayRole}) | ID: ${actor.subject}`
      : `${displayName} (${displayRole})`;

  return (
    <div className={`app-shell${collapsed ? " is-collapsed" : ""}`}>
      <aside
        className={`app-sidebar${drawerOpen ? " is-open" : ""}`}
        aria-label="Navigasi ruang kerja"
      >
        <div className="app-sidebar-head">
          <Link
            href={preview ? "/preview/dashboard" : isAdmin ? "/master" : "/dashboard"}
            className="app-sidebar-brand"
            aria-label={isAdmin ? "SENTRA, beranda data master" : "SENTRA, kembali ke beranda"}
            onClick={() => setDrawerOpen(false)}
          >
            {collapsed ? (
              <Image
                src="/branding/sentra-icon.png"
                alt="SENTRA"
                width={36}
                height={34}
                priority
              />
            ) : (
              <Image
                src="/branding/sentra-logo.png"
                alt="SENTRA, Sistem Tata Usaha SMK Tiara Nusa One"
                width={162}
                height={53}
                priority
              />
            )}
          </Link>
          <button
            type="button"
            className="app-close"
            aria-label="Tutup navigasi"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} weight="regular" aria-hidden="true" />
          </button>
        </div>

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
            Surat masuk, disposisi, dan arsip menyusul setelah keputusan sekolah
          </p>
          <p className="app-sidebar-foot">SENTRA Tata Usaha</p>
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
              className="app-toggle-desktop"
              aria-label={collapsed ? "Perluas navigasi samping" : "Ciutkan navigasi samping"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(prev => !prev)}
            >
              <List size={18} weight="regular" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="app-menu"
              aria-label="Buka navigasi"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <List size={18} weight="regular" aria-hidden="true" />
            </button>
            <div className="app-topbar-title-wrap">
              <strong className="app-topbar-heading">{title}</strong>
              <span className="app-topbar-sub">Tata Usaha SMK Tiara Nusa One</span>
            </div>
          </div>

          <div className="app-topbar-center">
            {isDemoMode && !preview ? (
              <span className="demo-ribbon" title="Lingkungan uji coba memakai data sintetis">
                Data demo
              </span>
            ) : null}
          </div>

          <div className="app-account">
            <div className="app-account-meta" title={accountTooltip}>
              <span className="app-account-name">{displayName}</span>
              <span className="app-account-role">{displayRole}</span>
            </div>
            {preview ? (
              <Link href="/masuk" className="app-logout-btn">
                Halaman masuk
              </Link>
            ) : (
              <form method="post" action="/api/auth/logout">
                <button type="submit" className="app-logout-btn">
                  <SignOut size={15} weight="regular" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </form>
            )}
          </div>
        </header>

        <div className="app-page">{children}</div>

        <nav className="app-bottom-nav" aria-label="Navigasi cepat">
          {mobileItems.map(page => {
            const active =
              page.label.toLowerCase() === normalizedTitle ||
              page.matchTitles.includes(normalizedTitle);
            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={active ? "page" : undefined}
              >
                {renderIcon(page.icon, active)}
                <span>{page.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
