"use client";

/** Kerangka halaman eRapor: menu samping sesuai izin (diperiksa ulang di setiap API), drawer di ponsel. */
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  CalendarDays,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  FileSpreadsheet,
  FileWarning,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareText,
  Moon,
  PencilLine,
  SlidersHorizontal,
  Sun,
  TriangleAlert,
  Trophy,
  UserRound,
  X,
} from "lucide-react";
import type { Izin } from "@/domain/akses";
import { cn } from "@/lib/utils";
import { Dock, DockIcon, DockSeparator } from "./ui/dock";
import StickerPeel from "./ui/sticker-peel";
import { NotifikasiBell } from "./notifikasi-panel";
import { NotifikasiPopup } from "./notifikasi-popup";
import { AccountMenu, useProfileShell } from "./profile-menu";
import { Ditolak, Memuat, PesanGalat } from "./status";
import { useApi } from "./use-api";

const HUMANIS = (process.env.NEXT_PUBLIC_HUMANIS_URL || "http://localhost:3000").replace(/\/$/, "");
const SIDEBAR_KEY = "eraport-sidebar-ringkas";
const THEME_KEY = "eraport-dashboard-theme";

type Sesi = { nama: string; peran: string; labelPeran: string; izin: Izin[]; tertaut: boolean };
type Item = { href: string; label: string; ikon: React.ComponentType<{ className?: string }>; bisa: (s: Sesi) => boolean };

const has = (s: Sesi, i: Izin) => s.izin.includes(i);
const GRUP: { judul: string; item: Item[] }[] = [
  {
    judul: "Ringkasan",
    item: [
      { href: "/dasbor", label: "Dasbor", ikon: LayoutDashboard, bisa: (s) => s.peran !== "SISWA" },
      { href: "/saya", label: "Rapor saya", ikon: UserRound, bisa: (s) => has(s, "nilai_saya:lihat") },
    ],
  },
  {
    judul: "Nilai & rapor",
    item: [
      { href: "/nilai", label: "Input nilai", ikon: PencilLine, bisa: (s) => has(s, "nilai:input") },
      { href: "/rapor", label: "Kesiapan rapor", ikon: ClipboardCheck, bisa: (s) => has(s, "rapor:ajukan") || has(s, "rapor:tinjau") || s.peran === "ADMIN" },
      { href: "/leger", label: "Leger nilai", ikon: FileSpreadsheet, bisa: (s) => has(s, "leger:lihat") },
      { href: "/bawah-ambang", label: "Di bawah kriteria", ikon: TriangleAlert, bisa: (s) => has(s, "bawah_ambang:lihat") },
      { href: "/ujian", label: "Catatan ujian", ikon: FileWarning, bisa: (s) => has(s, "ujian:lihat") },
      { href: "/tindak-lanjut", label: "Tindak lanjut", ikon: ListChecks, bisa: (s) => has(s, "tindak_lanjut:lihat") },
    ],
  },
  {
    judul: "Komunikasi",
    item: [
      { href: "/feedback", label: "Feedback", ikon: MessageSquareText, bisa: (s) => has(s, "feedback:lihat") },
    ],
  },
  {
    judul: "Akademik",
    item: [
      { href: "/klasemen", label: "Klasemen", ikon: Trophy, bisa: (s) => has(s, "klasemen:lihat") },
      { href: "/kalender", label: "Kalender akademik", ikon: CalendarDays, bisa: (s) => has(s, "kalender:lihat") },
    ],
  },
  {
    judul: "Pengaturan",
    item: [{ href: "/pengaturan/ambang", label: "Ambang ketuntasan", ikon: SlidersHorizontal, bisa: (s) => has(s, "ambang:atur") }],
  },
];

function Navigasi({ sesi, path, ringkas = false, onPilih }: { sesi: Sesi; path: string; ringkas?: boolean; onPilih?: () => void }) {
  return (
    <nav aria-label="Menu utama" className="flex-1 overflow-y-auto px-2.5 py-2">
      {GRUP.map((g) => {
        const item = g.item.filter((i) => i.bisa(sesi));
        if (!item.length) return null;
        return (
          <div key={g.judul} className="mb-4">
            {!ringkas ? (
              <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">{g.judul}</p>
            ) : null}
            <ul className="space-y-0.5">
              {item.map((i) => {
                const aktif = path === i.href || path.startsWith(`${i.href}/`);
                const Ikon = i.ikon;
                return (
                  <li key={i.href}>
                    <Link
                      href={i.href}
                      onClick={onPilih}
                      title={ringkas ? i.label : undefined}
                      aria-label={ringkas ? i.label : undefined}
                      aria-current={aktif ? "page" : undefined}
                      className={cn(
                        "er-nav-link flex min-h-10 items-center rounded-lg text-sm font-medium transition-colors",
                        ringkas ? "justify-center px-2" : "gap-2.5 px-3",
                        aktif ? "bg-zinc-200/70 text-foreground" : "text-zinc-600 hover:bg-zinc-100 hover:text-foreground",
                      )}
                    >
                      <Ikon className="size-4 shrink-0" />
                      {!ringkas ? <span className="truncate">{i.label}</span> : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </nav>
  );
}

function KakiMenu({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <div className="space-y-1 border-t p-2.5">
      <a
        href={`${HUMANIS}/modul`}
        title={ringkas ? "Kembali ke Humanis" : undefined}
        aria-label={ringkas ? "Kembali ke Humanis" : undefined}
        className={cn(
          "er-nav-link flex min-h-10 items-center rounded-lg text-sm font-medium text-foreground transition-colors hover:bg-accent",
          ringkas ? "justify-center px-2" : "gap-2.5 px-3",
        )}
      >
        <ArrowLeft className="size-4 shrink-0" />
        {!ringkas ? <span className="truncate">Kembali ke Humanis</span> : null}
      </a>
      <form method="post" action="/api/auth/logout">
        <button
          type="submit"
          title={ringkas ? "Keluar" : undefined}
          aria-label={ringkas ? "Keluar" : undefined}
          className={cn(
            "flex min-h-10 w-full items-center rounded-lg text-sm font-medium text-red-500 transition-colors hover:bg-red-500/10",
            ringkas ? "justify-center px-2" : "gap-2.5 px-3",
          )}
        >
          <LogOut className="size-4 shrink-0" />
          {!ringkas ? <span className="truncate">Keluar</span> : null}
        </button>
      </form>
    </div>
  );
}

/** Lanyard/avatar profil di pojok kanan atas, sama seperti website bidang lain (foto, kartu lanyard, keluar). */
function AkunPojok({ sesi }: { sesi: Sesi }) {
  const { profile, setProfile, presence } = useProfileShell(false);
  return (
    <div className="er-topbar-akun">
      <AccountMenu name={sesi.nama} role={sesi.labelPeran} preview={false} profile={profile} setProfile={setProfile} presence={presence} />
    </div>
  );
}

/** Urutan prioritas tombol di nav bawah ponsel; sisanya tetap ada di menu "Lainnya". */
const PRIORITAS_BAWAH = ["/dasbor", "/saya", "/nilai", "/rapor", "/bawah-ambang", "/klasemen", "/tindak-lanjut", "/kalender", "/ujian"];
const LABEL_PENDEK: Record<string, string> = {
  "/dasbor": "Dasbor",
  "/saya": "Rapor",
  "/nilai": "Nilai",
  "/rapor": "Rapor",
  "/bawah-ambang": "Kriteria",
  "/klasemen": "Klasemen",
  "/tindak-lanjut": "Tindak",
  "/kalender": "Kalender",
  "/ujian": "Ujian",
};

function NavBawah({ sesi, path, onLainnya, lainnyaTerbuka }: { sesi: Sesi; path: string; onLainnya: () => void; lainnyaTerbuka: boolean }) {
  const semua = GRUP.flatMap((g) => g.item).filter((i) => i.bisa(sesi));
  const utama = PRIORITAS_BAWAH.map((h) => semua.find((i) => i.href === h)).filter((i): i is Item => Boolean(i)).slice(0, 4);
  // Layar sangat sempit (320 px): ikon diperkecil agar dock tetap muat tanpa digulir.
  const [sempit, setSempit] = React.useState(false);
  React.useEffect(() => {
    const mq = window.matchMedia("(max-width: 359px)");
    const sinkron = () => setSempit(mq.matches);
    sinkron();
    mq.addEventListener("change", sinkron);
    return () => mq.removeEventListener("change", sinkron);
  }, []);
  return (
    <nav aria-label="Navigasi bawah" className="fixed inset-x-0 z-30 px-3 lg:hidden" style={{ bottom: "calc(10px + env(safe-area-inset-bottom))" }}>
      <Dock direction="middle" iconSize={sempit ? 50 : 56} iconMagnification={sempit ? 50 : 64}>
        {utama.map((i) => {
          const aktif = path === i.href || path.startsWith(`${i.href}/`);
          const Ikon = i.ikon;
          return (
            <DockIcon key={i.href} label={i.label}>
              <Link
                href={i.href}
                aria-label={i.label}
                aria-current={aktif ? "page" : undefined}
                className={cn("flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[10.5px] font-medium transition-colors", aktif ? "bg-zinc-900 text-white" : "text-zinc-600 hover:bg-zinc-100")}
              >
                <Ikon className="size-[18px]" />
                <span aria-hidden="true">{LABEL_PENDEK[i.href] ?? i.label}</span>
              </Link>
            </DockIcon>
          );
        })}
        <DockSeparator />
        <DockIcon label="Menu lainnya">
          <button
            type="button"
            onClick={onLainnya}
            aria-label="Menu lainnya"
            aria-expanded={lainnyaTerbuka}
            className="flex min-h-12 w-full flex-col items-center justify-center gap-0.5 rounded-xl text-[10.5px] font-medium text-zinc-600 hover:bg-zinc-100"
          >
            <Menu className="size-[18px]" />
            <span aria-hidden="true">Lainnya</span>
          </button>
        </DockIcon>
      </Dock>
    </nav>
  );
}

function Merek({ ringkas = false }: { ringkas?: boolean }) {
  return (
    <Link href="/dasbor" className={cn("flex items-center", ringkas ? "justify-center" : "gap-2.5")} title={ringkas ? "eRapor SMK Tiara Nusa One" : undefined}>
      <span className="relative block size-9 shrink-0">
        <StickerPeel
          imageSrc="/logo-tiara-nusa-sticker.png"
          width={36}
          finish="gloss"
          peelBackHoverPct={20}
          peelBackActivePct={34}
          draggable={false}
          intro={false}
        />
      </span>
      {!ringkas ? (
        <span className="leading-tight">
          <span className="block text-[15px] font-bold tracking-tight">eRapor</span>
          <span className="block text-[11px] text-muted-foreground">SMK Tiara Nusa One</span>
        </span>
      ) : null}
    </Link>
  );
}

export type IzinShell = Izin | "non_siswa" | "rapor_siap";

export function ShellEraport({ path, children, izin }: { path: string; children: React.ReactNode; izin?: IzinShell }) {
  const pathname = usePathname();
  const activePath = pathname || path;
  const { data: sesi, galat, memuat } = useApi<Sesi>("/api/v1/sesi");
  const [laci, setLaci] = React.useState(false);
  const [ringkas, setRingkas] = React.useState(false);
  const [gelap, setGelap] = React.useState(false);

  React.useEffect(() => {
    try {
      setRingkas(window.localStorage.getItem(SIDEBAR_KEY) === "1");
      setGelap(window.localStorage.getItem(THEME_KEY) === "dark");
    } catch {
      // Abaikan bila localStorage tidak tersedia.
    }
  }, []);

  const ubahTema = () =>
    setGelap((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(THEME_KEY, next ? "dark" : "light");
      } catch {
        // Abaikan bila localStorage tidak tersedia.
      }
      return next;
    });

  const ubahRingkas = () =>
    setRingkas((v) => {
      const next = !v;
      try {
        window.localStorage.setItem(SIDEBAR_KEY, next ? "1" : "0");
      } catch {
        // Abaikan bila localStorage tidak tersedia.
      }
      return next;
    });

  React.useEffect(() => {
    if (!laci) return;
    const tutup = (e: KeyboardEvent) => e.key === "Escape" && setLaci(false);
    document.addEventListener("keydown", tutup);
    return () => document.removeEventListener("keydown", tutup);
  }, [laci]);

  if (galat) return <div className="p-6"><PesanGalat galat={galat} /></div>;
  if (memuat || !sesi) return <div className="mx-auto max-w-5xl p-6"><Memuat label="Memeriksa sesi…" /></div>;

  const boleh =
    !izin
      ? true
      : izin === "non_siswa"
        ? sesi.peran !== "SISWA"
        : izin === "rapor_siap"
          ? sesi.izin.includes("rapor:ajukan") || sesi.izin.includes("rapor:tinjau") || sesi.peran === "ADMIN"
          : sesi.izin.includes(izin);

  return (
    <div
      data-eraport-theme={gelap ? "dark" : "light"}
      className={cn("min-h-dvh bg-background text-foreground lg:grid lg:transition-[grid-template-columns] lg:duration-200", ringkas ? "lg:grid-cols-[72px_minmax(0,1fr)]" : "lg:grid-cols-[256px_minmax(0,1fr)]")}
    >
      <a href="#isi" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-card focus:p-3">Lewati ke isi</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r bg-zinc-50 lg:flex">
        <div className={cn("flex items-center p-3", ringkas ? "flex-col gap-2" : "justify-between gap-2")}>
          <Merek ringkas={ringkas} />
          <button
            type="button"
            onClick={ubahRingkas}
            aria-label={ringkas ? "Perluas sidebar" : "Ringkas sidebar"}
            aria-expanded={!ringkas}
            title={ringkas ? "Perluas sidebar" : "Ringkas sidebar"}
            className="flex size-9 shrink-0 items-center justify-center rounded-lg border bg-card text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            {ringkas ? <ChevronsRight className="size-4" aria-hidden="true" /> : <ChevronsLeft className="size-4" aria-hidden="true" />}
          </button>
        </div>
        <Navigasi sesi={sesi} path={activePath} ringkas={ringkas} />
        <KakiMenu ringkas={ringkas} />
      </aside>

      <div className="er-mobile-bar sticky top-0 z-30 flex items-center justify-between gap-2 border-b bg-background/95 px-3 py-2.5 backdrop-blur lg:hidden">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setLaci(true)}
            aria-label="Buka menu navigasi"
            aria-expanded={laci}
            className="flex size-10 items-center justify-center rounded-xl border bg-card text-foreground hover:bg-accent"
          >
            <Menu className="size-5" aria-hidden="true" />
          </button>
          <Merek />
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={ubahTema}
            aria-label={gelap ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
            title={gelap ? "Mode terang" : "Mode gelap"}
            className="flex size-10 items-center justify-center rounded-xl border bg-card text-foreground transition-colors hover:bg-accent"
          >
            {gelap ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
          </button>
          <NotifikasiBell />
          <AkunPojok sesi={sesi} />
        </div>
      </div>
      {laci ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Tutup menu" className="absolute inset-0 bg-zinc-950/40" onClick={() => setLaci(false)} />
          <div role="dialog" aria-modal="true" aria-label="Menu" className="er-drawer-panel absolute inset-y-0 left-0 flex w-[min(86vw,300px)] flex-col bg-zinc-50 shadow-xl">
            <div className="flex items-center justify-between p-4">
              <Merek />
              <button type="button" onClick={() => setLaci(false)} aria-label="Tutup menu" className="flex size-11 items-center justify-center rounded-lg border bg-card">
                <X className="size-5" />
              </button>
            </div>
            <Navigasi sesi={sesi} path={activePath} onPilih={() => setLaci(false)} />
            <KakiMenu />
          </div>
        </div>
      ) : null}

      <div className="min-w-0">
      <header className="sticky top-0 z-20 hidden h-16 items-center justify-end gap-2.5 border-b bg-background/90 px-8 backdrop-blur lg:flex">
        <button
          type="button"
          onClick={ubahTema}
          aria-label={gelap ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
          title={gelap ? "Mode terang" : "Mode gelap"}
          className="flex size-11 items-center justify-center rounded-xl border bg-card text-foreground transition-colors hover:bg-accent"
        >
          {gelap ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
        </button>
        <NotifikasiBell />
        <AkunPojok sesi={sesi} />
      </header>
      <main id="isi" className="min-w-0 px-4 pt-5 pb-32 sm:px-6 lg:px-8 lg:py-7">
        <div className="mx-auto max-w-[1180px]">
          {!sesi.tertaut ? (
            <p className="mb-4 rounded-lg border border-zinc-200 bg-zinc-100 px-3 py-2 text-[13px] text-zinc-700">
              Akun Humanis Anda belum tertaut ke data eRapor (NIP/username guru atau NIS siswa tidak ditemukan). Hubungi operator.
            </p>
          ) : null}
          {boleh ? children : <Ditolak />}
        </div>
      </main>
      </div>
      <NavBawah sesi={sesi} path={activePath} onLainnya={() => setLaci(true)} lainnyaTerbuka={laci} />
      <NotifikasiPopup />
    </div>
  );
}
