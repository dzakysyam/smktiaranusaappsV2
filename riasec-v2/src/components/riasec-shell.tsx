"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Camera,
  ChevronsLeft,
  ChevronsRight,
  ClipboardCheck,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Send,
  Settings,
  Users,
  X,
} from "lucide-react";
import StickerPeel from "@/components/sticker-peel";
import { isBkStaff, roleLabel, type RiasecRole } from "@/lib/rbac";

type ReminderItem = {
  kind: string;
  severity: "TERLAMBAT" | "REVISI" | "BELUM";
  title: string;
  detail: string;
  feedback: string | null;
  sourceLabel: string;
};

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
  const [notifOpen, setNotifOpen] = useState(false);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [sendingFb, setSendingFb] = useState(false);
  const [fbStatus, setFbStatus] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(`/api/v1/profil/foto?v=${Date.now()}`);
  const [photoError, setPhotoError] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const staff = isBkStaff(session.role);

  useEffect(() => {
    if (!staff) return;
    let mounted = true;
    const load = () => {
      fetch("/api/v1/pengingat", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { items?: ReminderItem[] } | null) => {
          if (mounted && d?.items) setReminders(d.items);
        })
        .catch(() => undefined);
    };
    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") load();
    }, 45_000);
    return () => {
      mounted = false;
      window.clearInterval(timer);
    };
  }, [staff]);

  async function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const res = await fetch("/api/v1/profil/foto", {
        method: "PUT",
        headers: { "content-type": file.type || "image/jpeg" },
        body: file,
      });
      if (res.ok) {
        const body = (await res.json().catch(() => null)) as { photoVersion?: number } | null;
        setPhotoError(false);
        setPhotoUrl(`/api/v1/profil/foto?v=${body?.photoVersion ?? Date.now()}`);
      }
    } catch {
      // Abaikan jika gagal unggah sementara.
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function handleSendFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (feedbackMsg.trim().length < 3) return;
    setSendingFb(true);
    setFbStatus(null);
    try {
      const res = await fetch("/api/v1/pengingat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: feedbackMsg.trim() }),
      });
      if (res.ok) {
        setFeedbackMsg("");
        setFbStatus("Terkirim ke notifikasi Humanis Insight.");
      } else {
        setFbStatus("Gagal mengirim feedback.");
      }
    } catch {
      setFbStatus("Koneksi terputus.");
    } finally {
      setSendingFb(false);
    }
  }

  const navItems = staff
    ? [
        { label: "Dashboard BK", href: "/bk", icon: LayoutDashboard },
        { label: "Master Siswa", href: "/bk/master", icon: Users },
        { label: "Asesmen Siswa", href: "/asesmen", icon: ClipboardCheck },
        { label: "Pengaturan", href: "/pengaturan", icon: Settings },
      ]
    : [{ label: "Asesmen RIASEC", href: "/asesmen", icon: ClipboardCheck }];

  const initials = session.name
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#182820] text-[#F7F6F1]">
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
              draggable={false}
              intro={false}
            />
          </div>
          {!collapsed ? (
            <div className="min-w-0">
              <span className="block truncate text-sm font-bold text-white">RIASEC</span>
              <span className="block truncate text-[11px] text-white/70">SMK Tiara Nusa One</span>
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

      {/* Profil & Avatar sinkron dua arah */}
      <div className="border-b border-white/10 px-3 py-4 text-center">
        <div className="relative mx-auto inline-block">
          <div className="relative flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border-2 border-[#FFE4A3]/60 bg-[#0B5146] text-sm font-bold text-white">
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
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Perbarui foto profil (sinkron ke Humanis Insight)"
            aria-label="Perbarui foto profil"
            className="absolute -bottom-1 -right-1 inline-flex h-6 w-6 items-center justify-center rounded-full border border-[#182820] bg-[#FFE4A3] text-[#182820]"
          >
            <Camera size={12} />
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handlePhotoUpload}
            className="hidden"
          />
        </div>
        {!collapsed ? (
          <div className="mt-2.5">
            <p className="truncate text-sm font-semibold text-white">{session.name}</p>
            <p className="truncate text-xs text-white/70">{roleLabel(session.role)}</p>
          </div>
        ) : null}
      </div>

      {/* Menu Navigasi */}
      <nav aria-label="Navigasi aplikasi RIASEC" className="flex-1 space-y-1 p-2.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/bk"
              ? pathname === "/bk" || pathname.startsWith("/bk/siswa")
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              title={collapsed ? item.label : undefined}
              className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium transition ${
                active
                  ? "bg-[#0B5146] text-white"
                  : "text-white/80 hover:bg-white/10 hover:text-white"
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
          className={`flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/75 transition hover:bg-white/10 hover:text-white ${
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
            title={collapsed ? "Keluar" : undefined}
            className={`flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-sm font-medium text-white/80 transition hover:bg-white/10 hover:text-white ${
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
    <div className="flex min-h-screen bg-[#F7F6F1] text-[#182820]">
      {/* Sidebar Desktop */}
      <aside
        className={`no-print hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? "w-[74px]" : "w-[250px]"
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Drawer Mobile */}
      {mobileOpen ? (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div className="w-[260px] max-w-[85vw] shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Tutup latar belakang menu"
            onClick={() => setMobileOpen(false)}
            className="flex-1 bg-black/45"
          />
        </div>
      ) : null}

      {/* Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#D9E1D9] bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] text-[#182820] lg:hidden"
            >
              <Menu size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold text-[#182820] sm:text-xl">{title}</h1>
              {subtitle ? <p className="truncate text-xs text-[#45594F]">{subtitle}</p> : null}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {staff ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  aria-label="Buka notifikasi dan feedback Humanis"
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] text-[#182820] hover:bg-[#E7F2EF]"
                >
                  <Bell size={18} />
                  {reminders.length > 0 ? (
                    <span className="tabular absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-[#0B5146] px-1 text-[11px] font-bold text-white">
                      {reminders.length}
                    </span>
                  ) : null}
                </button>

                {notifOpen ? (
                  <div className="absolute right-0 mt-2 w-[320px] max-w-[90vw] rounded-2xl border border-[#D9E1D9] bg-white p-4 shadow-xl">
                    <div className="flex items-center justify-between border-b border-[#D9E1D9] pb-2">
                      <span className="text-sm font-bold text-[#182820]">
                        Notifikasi &amp; Feedback
                      </span>
                      <button
                        type="button"
                        onClick={() => setNotifOpen(false)}
                        aria-label="Tutup panel notifikasi"
                        className="rounded-lg p-1 text-[#45594F] hover:bg-[#F7F6F1]"
                      >
                        <X size={16} />
                      </button>
                    </div>
                    <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
                      {reminders.length === 0 ? (
                        <p className="text-xs text-[#45594F]">
                          Belum ada pengingat atau arahan baru dari Humanis Insight.
                        </p>
                      ) : (
                        reminders.map((r, i) => (
                          <div
                            key={`${r.title}-${i}`}
                            className="rounded-xl border border-[#D9E1D9] bg-[#F7F6F1] p-2.5 text-xs"
                          >
                            <p className="font-semibold text-[#182820]">{r.title}</p>
                            <p className="mt-0.5 text-[#45594F]">{r.detail}</p>
                            {r.feedback ? (
                              <p className="mt-1 font-medium text-[#0B5146]">{r.feedback}</p>
                            ) : null}
                          </div>
                        ))
                      )}
                    </div>
                    <form onSubmit={handleSendFeedback} className="mt-3 border-t border-[#D9E1D9] pt-3">
                      <label className="block text-xs font-semibold text-[#182820]">
                        Kirim catatan ke Humanis Insight
                      </label>
                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={feedbackMsg}
                          onChange={(e) => setFeedbackMsg(e.target.value)}
                          placeholder="Tulis laporan singkat atau balasan..."
                          className="min-w-0 flex-1 rounded-lg border border-[#D9E1D9] px-2.5 py-2 text-xs text-[#182820]"
                        />
                        <button
                          type="submit"
                          disabled={sendingFb || feedbackMsg.trim().length < 3}
                          aria-label="Kirim catatan"
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0B5146] text-white disabled:opacity-50"
                        >
                          <Send size={14} />
                        </button>
                      </div>
                      {fbStatus ? <p className="mt-1.5 text-[11px] text-[#0B5146]">{fbStatus}</p> : null}
                    </form>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
      </div>
    </div>
  );
}
