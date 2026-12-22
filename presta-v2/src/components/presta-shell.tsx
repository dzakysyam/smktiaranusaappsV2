"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NavbarLogoSticker } from "./bits/sticker-peel";
import {
  IkonAnalitik,
  IkonDasbor,
  IkonKelas,
  IkonKembali,
  IkonLaporan,
  IkonMenu,
  IkonPanduan,
  IkonPengajuan,
  IkonPengaturan,
  IkonPindai,
  IkonSaya,
  IkonSiswa,
} from "./ikon";
import { AccountMenu, SidebarProfile, useProfileShell } from "./profile-menu";
import { ReminderBell } from "./report-reminder";
import { useReveal } from "./use-reveal";
import { useJamWib } from "./use-jam";
import { DashboardThemeToggle } from "@/components/theme-toggle";
import { FloatingDockNav } from "@/components/ui/floating-dock-navigation";

export { useReveal, useJamWib };

export type ItemNav = { href: string; label: string; ikon: keyof typeof IKON; jumlah?: number; grup?: string };

const IKON = {
  dasbor: IkonDasbor,
  pindai: IkonPindai,
  kelas: IkonKelas,
  pengajuan: IkonPengajuan,
  siswa: IkonSiswa,
  laporan: IkonLaporan,
  analitik: IkonAnalitik,
  pengaturan: IkonPengaturan,
  panduan: IkonPanduan,
  saya: IkonSaya,
};

const KUNCI_RINGKAS = "presta.sidebar.ringkas";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function PrestaShell({
  nama,
  peran,
  nav,
  judul,
  sub,
  jamServer,
  aksi,
  isDataUji = false,
  children,
}: {
  nama: string;
  peran: string;
  nav: ItemNav[];
  judul: string;
  sub?: string;
  jamServer?: string;
  aksi?: React.ReactNode;
  isDataUji?: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const [buka, setBuka] = useState(false);
  const [ringkas, setRingkas] = useState(false);
  useEffect(() => {
    try {
      setRingkas(window.localStorage.getItem(KUNCI_RINGKAS) === "1");
    } catch {
      /* penyimpanan tidak tersedia */
    }
  }, []);
  const ubahRingkas = () =>
    setRingkas((v) => {
      try {
        window.localStorage.setItem(KUNCI_RINGKAS, v ? "0" : "1");
      } catch {
        /* abaikan */
      }
      return !v;
    });
  const grupNav = nav.reduce<{ grup: string; item: ItemNav[] }[]>((acc, item) => {
    const g = item.grup ?? "Menu";
    const ada = acc.find((x) => x.grup === g);
    if (ada) ada.item.push(item);
    else acc.push({ grup: g, item: [item] });
    return acc;
  }, []);
  const navRef = useRef<HTMLElement>(null);
  const indRef = useRef<HTMLSpanElement>(null);
  const jam = useJamWib(jamServer);
  const { profile, setProfile, presence } = useProfileShell(false);
  const humanisUrl =
    process.env.NEXT_PUBLIC_HUMANIS_URL || "https://humanis-insight-smktn.vercel.app/modul";
  useReveal(pathname);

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

  const aktif = (href: string) => (href === "/dasbor" ? pathname === "/dasbor" : pathname === href || pathname.startsWith(`${href}/`));

  useIsoLayoutEffect(() => {
    const navEl = navRef.current;
    const ind = indRef.current;
    if (!navEl || !ind) return;
    const tempatkan = () => {
      const a = navEl.querySelector<HTMLElement>(".nav-link.is-active");
      if (!a) {
        ind.style.setProperty("--ind-o", "0");
        return;
      }
      ind.style.setProperty("--ind-y", `${a.offsetTop}px`);
      ind.style.setProperty("--ind-h", `${a.offsetHeight}px`);
      ind.style.setProperty("--ind-o", "1");
    };
    tempatkan();
    const ro = new ResizeObserver(tempatkan);
    ro.observe(navEl);
    return () => ro.disconnect();
  }, [pathname, ringkas]);

  useEffect(() => {
    if (!buka) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setBuka(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [buka]);

  return (
    <div className={`shell${ringkas ? " is-ringkas" : ""}`}>
      <div className={`backdrop${buka ? " is-open" : ""}`} aria-hidden="true" onClick={() => setBuka(false)} />
      <aside className={`sidebar${buka ? " is-open" : ""}`} aria-label="Menu utama Presta">
        <div className="brand-head">
          <Link href="/dasbor" className="brand" onClick={() => setBuka(false)}>
            <NavbarLogoSticker size={40} />
            <span className="brand-text">
              <span className="brand-title">PRESTA<b>.</b></span>
              <span className="brand-sub">Presensi QR · SMK Tiara Nusa One</span>
            </span>
          </Link>
          <button
            type="button"
            className="btn btn-ghost btn-icon ringkas-btn"
            aria-label={ringkas ? "Perluas sidebar" : "Ringkas sidebar"}
            title={ringkas ? "Perluas sidebar" : "Ringkas sidebar"}
            aria-expanded={!ringkas}
            onClick={ubahRingkas}
          >
            {ringkas ? chevronsRight : chevronsLeft}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-icon close-drawer-btn"
            aria-label="Tutup menu navigasi"
            title="Tutup menu navigasi"
            onClick={() => setBuka(false)}
          >
            {chevronsLeft}
          </button>
        </div>
        <SidebarProfile name={nama} role={peran} profile={profile} presence={presence} />
        <nav className="nav" ref={navRef} aria-label="Navigasi Presta">
          <span className="nav-indicator" ref={indRef} aria-hidden="true" />
          {grupNav.map((g) => (
            <div key={g.grup} className="nav-grup" role="group" aria-labelledby={`grup-${g.grup}`}>
              <span className="nav-section" id={`grup-${g.grup}`}>{g.grup}</span>
              {g.item.map((item) => {
                const I = IKON[item.ikon];
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`nav-link${aktif(item.href) ? " is-active" : ""}`}
                    aria-current={aktif(item.href) ? "page" : undefined}
                    title={ringkas ? item.label : undefined}
                    onClick={() => setBuka(false)}
                  >
                    <I />
                    <span className="nav-label">{item.label}</span>
                    {item.jumlah ? <span className="nav-count" aria-label={`${item.jumlah} menunggu`}>{item.jumlah > 99 ? "99+" : item.jumlah}</span> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <span className="sidebar-foot-teks">Masuk lewat SSO Humanis Insight.</span>
          <a href={humanisUrl} title="Kembali ke portal Humanis">
            <IkonKembali size={16} />
            <span>Kembali ke portal Humanis</span>
          </a>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <div className="topbar-left">
            <button type="button" className="btn btn-secondary btn-icon menu-btn" aria-label="Buka menu navigasi" title="Buka menu navigasi" aria-expanded={buka} onClick={() => setBuka((v) => !v)}>
              <IkonMenu />
            </button>
            <div style={{ minWidth: 0 }}>
              <h1 className="topbar-title">{judul}</h1>
              <div className="topbar-sub">
                {sub ? <span>{sub}</span> : null}
                {jam ? (
                  <span className="clock-wrap">
                    · <span className="clock" aria-label="Jam sekolah">{jam}</span> WIB
                  </span>
                ) : null}
              </div>
            </div>
          </div>
          <div className="topbar-right">
            {isDataUji ? (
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
            {aksi}
            <DashboardThemeToggle />
            <ReminderBell />
            <AccountMenu name={nama} role={peran} preview={false} profile={profile} setProfile={setProfile} presence={presence} />
          </div>
        </header>
        <main className="content" id="konten">
          {children}
        </main>
      </div>

      <FloatingDockNav
        ariaLabel="Navigasi cepat Presta"
        items={nav.slice(0, 5).map((item) => {
          const I = IKON[item.ikon];
          return {
            href: item.href,
            label: item.label,
            icon: <I />,
            active: aktif(item.href),
          };
        })}
      />
    </div>
  );
}
