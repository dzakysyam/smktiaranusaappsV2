"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  MoreHorizontal,
  Send,
  Settings,
  Users,
  X,
} from "lucide-react";
import { ReportingReminderModal } from "@/components/reporting-reminder-modal";
import { RiasecProfileMenu } from "@/components/riasec-profile-menu";
import StickerPeel from "@/components/sticker-peel";
import { isBkStaff, roleLabel, type RiasecRole } from "@/lib/rbac";
import { AnimatedThemeToggler } from "./animated-theme-toggler";

type ReminderItem = {
  kind: string;
  severity: "TERLAMBAT" | "REVISI" | "BELUM";
  title: string;
  detail: string;
  feedback: string | null;
  sourceLabel: string;
};

const DARK_STORAGE_KEY = "riasec-workspace-dark";
let cachedReminders: ReminderItem[] = [];
let lastRemindersAt = 0;
let stablePhotoVer = 1;

export function RiasecShell({
  session,
  humanisPortalUrl,
  title,
  subtitle,
  children,
}: {
  session: { name: string; role: RiasecRole; nis?: string; nip?: string };
  humanisPortalUrl: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreSheetOpen, setMoreSheetOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [glassManualOpen, setGlassManualOpen] = useState(false);
  const [reminders, setReminders] = useState<ReminderItem[]>(cachedReminders);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [sendingFb, setSendingFb] = useState(false);
  const [fbStatus, setFbStatus] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(`/api/v1/profil/foto?v=${stablePhotoVer}`);
  const [photoError, setPhotoError] = useState(false);
  const staff = isBkStaff(session.role);

  async function sendFeedbackMessage(message: string): Promise<{ ok: boolean; error?: string }> {
    try {
      const res = await fetch("/api/v1/pengingat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message }),
      });
      if (res.ok) return { ok: true };
      return { ok: false, error: "Gagal mengirim catatan ke Humanis Insight." };
    } catch {
      return { ok: false, error: "Koneksi terputus." };
    }
  }

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DARK_STORAGE_KEY);
      if (saved === "1") setDarkMode(true);
    } catch {
      // Abaikan jika storage tidak tersedia.
    }
  }, []);

  function toggleDarkMode() {
    setDarkMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DARK_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Abaikan jika storage tidak tersedia.
      }
      return next;
    });
  }

  useEffect(() => {
    if (!staff) return;
    let mounted = true;
    const load = (force = false) => {
      if (!force && lastRemindersAt > 0 && Date.now() - lastRemindersAt < 30_000) return;
      fetch("/api/v1/pengingat", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { items?: ReminderItem[] } | null) => {
          if (mounted && d?.items) {
            const deduped = d.items.filter((r: ReminderItem, i: number, all: ReminderItem[]) => all.findIndex(o => o.kind === r.kind && o.title === r.title && o.sourceLabel === r.sourceLabel) === i);
            cachedReminders = deduped;
            lastRemindersAt = Date.now();
            setReminders(deduped);
          }
        })
        .catch(() => undefined);
    };
    load(false);
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 60_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [staff]);

  async function handleSendFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (feedbackMsg.trim().length < 3) return;
    setSendingFb(true);
    setFbStatus(null);
    try {
      const result = await sendFeedbackMessage(feedbackMsg.trim());
      if (result.ok) {
        setFeedbackMsg("");
        setFbStatus("Terkirim ke notifikasi Humanis Insight.");
      } else {
        setFbStatus(result.error || "Gagal mengirim feedback.");
      }
    } finally {
      setSendingFb(false);
    }
  }

  const navItems = staff
    ? [
        { label: "Dashboard BK", short: "Dashboard", href: "/bk", icon: LayoutDashboard },
        { label: "Master Siswa", short: "Master", href: "/bk/master", icon: Users },
        { label: "Asesmen Siswa", short: "Asesmen", href: "/asesmen", icon: ClipboardCheck },
        { label: "Pengaturan", short: "Atur", href: "/pengaturan", icon: Settings },
      ]
    : [{ label: "Asesmen RIASEC", short: "Asesmen", href: "/asesmen", icon: ClipboardCheck }];

  const isNavActive = (href: string) =>
    href === "/bk" ? pathname === "/bk" || pathname.startsWith("/bk/siswa") : pathname.startsWith(href);

  const initials = session.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#12231B] text-[#F4F7F5]">
      {/* Header sidebar dengan pola tutup-buka konsisten Humanis Insight */}
      <div
        className={`flex border-b border-white/10 p-3.5 ${
          collapsed ? "flex-col items-center gap-2.5" : "items-center justify-between gap-2"
        }`}
      >
        <Link href={staff ? "/bk" : "/asesmen"} className="flex items-center gap-2.5 no-underline">
          <div className="relative h-9 w-9 shrink-0">
            <StickerPeel
              imageSrc="/logo-tiara-nusa-sticker.png"
              width={36}
              finish="gloss"
              peelBackHoverPct={20}
              peelBackActivePct={34}
              followPointer={false}
              draggable={false}
              intro={false}
            />
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold text-white">RIASEC</span>
              <span className="block truncate text-[11px] text-white/65">SMK Tiara Nusa One</span>
            </div>
          ) : null}
        </Link>

        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          aria-label={collapsed ? "Buka sidebar" : "Tutup sidebar"}
          className="hidden h-8 w-8 items-center justify-center rounded-lg border border-white/15 bg-white/5 text-white/80 hover:bg-white/15 lg:inline-flex"
        >
          {collapsed ? <ChevronsRight size={16} /> : <ChevronsLeft size={16} />}
        </button>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu"
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 text-white lg:hidden"
        >
          <X size={18} />
        </button>
      </div>

      {/* Profil & Avatar sinkron dua arah dengan Humanis Insight */}
      <div className="border-b border-white/10 px-3 py-4 text-center">
        <div className="relative mx-auto inline-block">
          <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#7DE0A8]/55 bg-[#1D7347] text-sm font-bold text-white shadow-sm">
            {photoUrl && !photoError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt={session.name}
                onError={() => setPhotoError(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span>{initials || "RN"}</span>
            )}
          </div>
          <span
            className="absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-[#12231B] bg-[#22c55e]"
            aria-hidden="true"
          />
        </div>
        {!collapsed ? (
          <div className="mt-2.5">
            <p className="truncate text-sm font-semibold text-white">{session.name}</p>
            {session.name.trim().toLowerCase() !== roleLabel(session.role).trim().toLowerCase() ? (
              <p className="truncate text-xs text-white/65">{roleLabel(session.role)}</p>
            ) : null}
            <span className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/8 px-2.5 py-0.5 text-[11px] font-medium text-[#93F0BC]">
              <span className="sso-pulse-dot" aria-hidden="true" />
              SSO Aktif
            </span>
          </div>
        ) : null}
      </div>

      {/* Menu Navigasi */}
      <nav aria-label="Navigasi aplikasi RIASEC" className="flex-1 space-y-1 p-2.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isNavActive(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                active
                  ? "bg-[#1D7347] text-white shadow-sm"
                  : "text-white/78 hover:bg-white/10 hover:text-white"
              } ${collapsed ? "justify-center px-0" : ""}`}
            >
              <Icon size={18} className="shrink-0" aria-hidden="true" />
              {!collapsed ? <span className="truncate">{item.label}</span> : null}
            </Link>
          );
        })}

        <a
          href={`${humanisPortalUrl}/modul`}
          title={collapsed ? "Portal Humanis Insight" : undefined}
          className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/72 transition hover:bg-white/10 hover:text-white ${
            collapsed ? "justify-center px-0" : ""
          }`}
        >
          <ExternalLink size={18} className="shrink-0" aria-hidden="true" />
          {!collapsed ? <span className="truncate">Portal Humanis</span> : null}
        </a>
      </nav>

      {/* Logout */}
      <div className="border-t border-white/10 p-2.5">
        <form action="/api/auth/logout" method="POST">
          <button
            type="submit"
            title={collapsed ? "Keluar SSO" : undefined}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/78 transition hover:bg-white/10 hover:text-white ${
              collapsed ? "justify-center px-0" : ""
            }`}
          >
            <LogOut size={18} className="shrink-0" aria-hidden="true" />
            {!collapsed ? <span>Keluar SSO</span> : null}
          </button>
        </form>
      </div>
    </div>
  );

  return (
    <div
      className="fy-workspace flex min-h-screen transition-colors duration-200"
      data-fy-dark={darkMode ? "true" : "false"}
    >
      {/* Sidebar Desktop */}
      <aside
        className={`no-print hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? "w-[74px]" : "w-[252px]"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[264px] max-w-[85vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Tutup latar belakang menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/45 backdrop-blur-xs"
          />
        </div>
      ) : null}

      {/* Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b px-4 py-3 backdrop-blur-md sm:px-6"
          style={{
            backgroundColor: "color-mix(in srgb, var(--fy-surface) 90%, transparent)",
            borderColor: "var(--fy-line)",
          }}
        >
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border lg:hidden"
              style={{
                borderColor: "var(--fy-line-2)",
                backgroundColor: "var(--fy-card)",
                color: "var(--fy-ink)",
              }}
            >
              <Menu size={18} />
            </button>
            <div className="min-w-0">
              <h1
                className="truncate text-lg font-bold tracking-tight sm:text-2xl"
                style={{ color: "var(--fy-ink)" }}
              >
                {title}
              </h1>
              {subtitle ? (
                <p className="truncate text-xs sm:text-[13px]" style={{ color: "var(--fy-muted)" }}>
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Tombol tema beranimasi (seragam dengan seluruh website bidang) */}
            <AnimatedThemeToggler
              theme={darkMode ? "dark" : "light"}
              onThemeChange={(next) => {
                if ((next === "dark") !== darkMode) toggleDarkMode();
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--fy-line-2)] bg-[var(--fy-card)] text-[var(--fy-ink)] transition hover:scale-[1.03]"
            />

            {staff ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Buka notifikasi dan feedback Humanis"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition hover:scale-[1.03]"
                  style={{
                    borderColor: "var(--fy-line-2)",
                    backgroundColor: "var(--fy-card)",
                    color: "var(--fy-ink)",
                  }}
                >
                  <Bell size={17} />
                  {reminders.length > 0 ? (
                    <span className="tabular absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#1D7347] px-1 text-[11px] font-bold text-white shadow">
                      {reminders.length}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div
                    className="absolute right-0 mt-2 w-[320px] max-w-[90vw] rounded-2xl border p-4 shadow-2xl"
                    style={{
                      backgroundColor: "var(--fy-card)",
                      borderColor: "var(--fy-line-2)",
                      color: "var(--fy-ink)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between gap-2 border-b pb-2"
                      style={{ borderColor: "var(--fy-line)" }}
                    >
                      <span className="text-sm font-bold">Notifikasi &amp; Feedback</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setNotifOpen(false);
                            setGlassManualOpen(true);
                          }}
                          className="rounded-full bg-[#1D7347]/12 px-2.5 py-1 text-[11px] font-semibold text-[#1D7347] hover:bg-[#1D7347]/20"
                        >
                          Pengingat
                        </button>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          aria-label="Tutup panel notifikasi"
                          className="rounded-lg p-1 opacity-75 hover:opacity-100"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </div>
                    <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                      {reminders.length === 0 ? (
                        <p className="text-xs" style={{ color: "var(--fy-muted)" }}>
                          Belum ada pengingat atau arahan baru dari Humanis Insight.
                        </p>
                      ) : (
                        reminders.map((r, i) => (
                          <div
                            key={`${r.title}-${i}`}
                            className="rounded-xl border p-2.5 text-xs"
                            style={{
                              borderColor: "var(--fy-line)",
                              backgroundColor: "var(--fy-soft)",
                            }}
                          >
                            <p className="font-semibold">{r.title}</p>
                            <p className="mt-0.5" style={{ color: "var(--fy-muted)" }}>
                              {r.detail}
                            </p>
                            {r.feedback ? (
                              <p className="mt-1 font-medium text-[#1D7347]">{r.feedback}</p>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                    <form
                      onSubmit={handleSendFeedback}
                      className="mt-3 border-t pt-3"
                      style={{ borderColor: "var(--fy-line)" }}
                    >
                      <label className="block text-xs font-semibold">
                        Kirim catatan ke Humanis Insight
                      </label>
                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={feedbackMsg}
                          onChange={(e) => setFeedbackMsg(e.target.value)}
                          placeholder="Tulis laporan singkat atau balasan..."
                          className="min-w-0 flex-1 rounded-xl border px-3 py-2 text-xs"
                          style={{
                            borderColor: "var(--fy-line-2)",
                            backgroundColor: "var(--fy-soft)",
                            color: "var(--fy-ink)",
                          }}
                        />
                        <button
                          type="submit"
                          disabled={sendingFb || feedbackMsg.trim().length < 3}
                          aria-label="Kirim catatan"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#1D7347] text-white disabled:opacity-50"
                        >
                          <Send size={14} />
                        </button>
                      </div>
                      {fbStatus ? (
                        <p className="mt-1.5 text-[11px] font-medium text-[#1D7347]">{fbStatus}</p>
                      ) : null}
                    </form>
                  </div>
                ) : null}
              </div>
            ) : null}

            {/* Menu Profil & Kartu Lanyard Kanan Atas */}
            <RiasecProfileMenu
              name={session.name}
              role={roleLabel(session.role)}
              photoUrl={photoUrl}
              photoError={photoError}
              onPhotoUpdated={(nextUrl, removed) => {
                if (removed || !nextUrl) {
                  setPhotoUrl(null);
                  setPhotoError(true);
                } else {
                  setPhotoError(false);
                  setPhotoUrl(nextUrl);
                }
              }}
            />
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 pb-28 sm:px-6 lg:pb-8">
          {children}
        </main>
      </div>

      {/* Pop-up Pengingat Pelaporan Tengah Layar bergaya iPhone Glass */}
      {staff ? (
        <ReportingReminderModal
          appName="RIASEC BK"
          storageKey="riasec-glass-reminder-v2"
          reminders={reminders}
          actionHref="/bk"
          actionLabel="Cek Rekap BK"
          defaultMessage="Pastikan data master siswa dan hasil asesmen RIASEC periode aktif selalu terbarui agar laporan ke Humanis Insight tetap akurat."
          onSendFeedback={sendFeedbackMessage}
          externalOpen={glassManualOpen}
          onExternalClose={() => setGlassManualOpen(false)}
        />
      ) : null}

      {/* Fernly-style Floating Pill Bottom Tab Bar di Mobile & Tablet (< lg) */}
      {staff ? (
        <>
          <nav
            aria-label="Navigasi cepat bawah"
            className="no-print fy-dock fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-full p-1.5 lg:hidden"
          >
            {navItems.slice(0, 3).map((item) => {
              const Icon = item.icon;
              const active = isNavActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex min-w-[74px] flex-col items-center justify-center gap-0.5 rounded-full px-3.5 py-2 text-[11px] font-semibold transition ${
                    active ? "bg-[#1D7347] text-white shadow-sm" : ""
                  }`}
                  style={active ? undefined : { color: "var(--fy-ink-2)" }}
                >
                  <Icon size={17} aria-hidden="true" />
                  <span>{item.short}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMoreSheetOpen((v) => !v)}
              aria-expanded={moreSheetOpen}
              aria-label="Menu lainnya"
              className={`flex min-w-[68px] flex-col items-center justify-center gap-0.5 rounded-full px-3 py-2 text-[11px] font-semibold transition ${
                moreSheetOpen || pathname.startsWith("/pengaturan")
                  ? "bg-[#1D7347] text-white shadow-sm"
                  : ""
              }`}
              style={
                moreSheetOpen || pathname.startsWith("/pengaturan")
                  ? undefined
                  : { color: "var(--fy-ink-2)" }
              }
            >
              <MoreHorizontal size={17} aria-hidden="true" />
              <span>Lainnya</span>
            </button>
          </nav>

          {moreSheetOpen ? (
            <div className="no-print fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 backdrop-blur-xs lg:hidden">
              <button
                type="button"
                aria-label="Tutup panel lainnya"
                onClick={() => setMoreSheetOpen(false)}
                className="absolute inset-0"
              />
              <div
                className="relative z-10 w-full max-w-sm rounded-3xl border p-4 shadow-2xl"
                style={{
                  backgroundColor: "var(--fy-card)",
                  borderColor: "var(--fy-line-2)",
                  color: "var(--fy-ink)",
                }}
              >
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm font-bold">Menu Lainnya</span>
                  <button
                    type="button"
                    onClick={() => setMoreSheetOpen(false)}
                    aria-label="Tutup"
                    className="rounded-full p-1.5 opacity-75 hover:opacity-100"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="space-y-1.5">
                  <Link
                    href="/pengaturan"
                    onClick={() => setMoreSheetOpen(false)}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 text-sm font-medium"
                    style={{ backgroundColor: "var(--fy-soft)" }}
                  >
                    <Settings size={17} />
                    <span>Pengaturan Sistem</span>
                  </Link>
                  <a
                    href={`${humanisPortalUrl}/modul`}
                    className="flex min-h-[44px] items-center gap-3 rounded-2xl px-3.5 text-sm font-medium"
                    style={{ backgroundColor: "var(--fy-soft)" }}
                  >
                    <ExternalLink size={17} />
                    <span>Portal Humanis Insight</span>
                  </a>
                  <form action="/api/auth/logout" method="POST">
                    <button
                      type="submit"
                      className="flex min-h-[44px] w-full items-center gap-3 rounded-2xl px-3.5 text-sm font-medium text-[#b42318]"
                      style={{ backgroundColor: "var(--fy-soft)" }}
                    >
                      <LogOut size={17} />
                      <span>Keluar SSO</span>
                    </button>
                  </form>
                </div>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
