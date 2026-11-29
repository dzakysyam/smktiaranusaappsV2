"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import type { Actor } from "@/lib/workflow";
import {
  ChartBar,
  CreditCard,
  FileText,
  FlowArrow,
  List,
  SignOut,
  Tray,
  X,
} from "./icons";

type NavKey = "dashboard" | "surat-keluar" | "surat-masuk" | "laporan" | "keuangan";

type NavItem = {
  key: NavKey;
  href: string;
  label: string;
  shortLabel: string;
  icon: "summary" | "letter" | "inbox" | "report" | "finance";
};

const workspacePages: NavItem[] = [
  { key: "dashboard", href: "/dashboard", label: "Beranda", shortLabel: "Beranda", icon: "summary" },
  { key: "surat-keluar", href: "/surat", label: "Surat keluar", shortLabel: "Surat", icon: "letter" },
  { key: "laporan", href: "/laporan", label: "Laporan TU", shortLabel: "Laporan", icon: "report" },
  { key: "keuangan", href: "/keuangan", label: "Keuangan siswa", shortLabel: "Keuangan", icon: "finance" },
];

const previewPages: NavItem[] = [
  { key: "dashboard", href: "/preview/dashboard", label: "Beranda", shortLabel: "Beranda", icon: "summary" },
  { key: "surat-keluar", href: "/preview/surat-keluar", label: "Surat keluar", shortLabel: "Surat", icon: "letter" },
  { key: "surat-masuk", href: "/preview/surat-masuk", label: "Surat masuk", shortLabel: "Masuk", icon: "inbox" },
  { key: "laporan", href: "/preview/laporan", label: "Laporan TU", shortLabel: "Laporan", icon: "report" },
  { key: "keuangan", href: "/preview/keuangan", label: "Keuangan siswa", shortLabel: "Keuangan", icon: "finance" },
];

const roleName = {
  tu_staff: "Petugas TU",
  tu_verifier: "Pemeriksa TU",
  principal: "Kepala Sekolah",
};

function renderIcon(name: NavItem["icon"], active: boolean) {
  const weight = active ? "duotone" : "regular";
  switch (name) {
    case "summary":
      return <ChartBar size={18} weight={weight} aria-hidden="true" />;
    case "letter":
      return <FileText size={18} weight={weight} aria-hidden="true" />;
    case "inbox":
      return <Tray size={18} weight={weight} aria-hidden="true" />;
    case "report":
      return <FlowArrow size={18} weight={weight} aria-hidden="true" />;
    case "finance":
      return <CreditCard size={18} weight={weight} aria-hidden="true" />;
  }
}

export function AppShell({
  title,
  actor,
  preview = false,
  children,
}: {
  title: string;
  actor: Actor;
  preview?: boolean;
  children: React.ReactNode;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const items = preview ? previewPages : workspacePages;
  const mobileItems = preview
    ? previewPages.filter(item => item.key !== "surat-masuk")
    : workspacePages;

  return (
    <div className={`app-shell${collapsed ? " is-collapsed" : ""}`}>
      <aside
        className={`app-sidebar${drawerOpen ? " is-open" : ""}`}
        aria-label="Navigasi ruang kerja"
      >
        <div className="app-sidebar-head">
          <Link
            href={preview ? "/preview/dashboard" : "/dashboard"}
            className="app-sidebar-brand"
            aria-label="SENTRA, kembali ke dashboard"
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
            const active = page.label.toLowerCase() === title.toLowerCase();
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
          <p className="app-sidebar-foot">Dashboard SENTRA</p>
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
              aria-label={collapsed ? "Perluas sidebar" : "Ciutkan sidebar"}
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
          </div>

          <div className="app-topbar-center">
            <strong className="app-topbar-heading">Dashboard SENTRA</strong>
            <span className="app-topbar-sub">Tata Usaha SMK Tiara Nusa One</span>
          </div>

          <div className="app-account">
            <div className="app-account-meta">
              <span className="app-account-name">{actor.subject}</span>
              <span className="app-account-role">{roleName[actor.role]}</span>
            </div>
            {preview ? (
              <Link href="/masuk" className="app-logout-btn">
                Halaman Masuk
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

        <nav className="app-bottom-nav" aria-label="Navigasi cepat mobile">
          {mobileItems.map(page => {
            const active = page.label.toLowerCase() === title.toLowerCase();
            return (
              <Link
                key={page.href}
                href={page.href}
                aria-current={active ? "page" : undefined}
              >
                <span className="nav-icon">{renderIcon(page.icon, active)}</span>
                <span>{page.shortLabel}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
