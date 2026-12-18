"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GLASS_POPUP_KEY = "tracer-glass-reminder-v2";
const APP_LABEL = "Tracer Study";
const ACCENT_HEX = "#0f5132";
const REPORT_HREF = "/verifikasi";
const REPORT_CTA = "Cek Verifikasi";
const DEFAULT_HEADLINE = "Perbarui data penelusuran alumni";
const DEFAULT_COPY = "Pastikan verifikasi data alumni dan rekap keterserapan kerja sudah diperbarui sebelum batas pelaporan bulan ini.";

/**
 * Pengingat laporan dari Humanis Insight (dihitung dari data nyata di Humanis):
 * - Lonceng di topbar dengan badge angka (transisi "Notification badge" dari transitions.dev).
 * - Banner di beranda yang TIDAK bisa ditutup selama masih ada bagian yang belum dilaporkan.
 * "Tandai sudah dibaca" hanya mematikan badge sampai daftar berubah; banner tetap tampil.
 * Data ditarik dari backend website ini setiap 60 detik dan saat tab kembali aktif.
 */
const REMINDER_API = "/api/v1/pengingat";
const SEEN_KEY = "tracer-pengingat-dibaca";

type ReminderItem = {
  readonly kind: string;
  readonly severity: "TERLAMBAT" | "REVISI" | "BELUM";
  readonly title: string;
  readonly detail: string;
  readonly feedback: string | null;
  readonly sourceLabel?: string;
  readonly dueAt?: string | null;
};
type ReminderState = { readonly configured: boolean; readonly items: readonly ReminderItem[]; readonly generatedAt: string | null; readonly error: boolean };

function dedupeItems(items: readonly ReminderItem[]): ReminderItem[] {
  const seen = new Set<string>();
  return items.filter(i => {
    const key = `${i.kind}|${i.sourceLabel ?? ""}|${i.title}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const EMPTY: ReminderState = { configured: true, items: [], generatedAt: null, error: false };
const POLL_MS = 25_000;

let inflight: Promise<ReminderState> | null = null;
let lastAt = 0;
let lastValue: ReminderState = EMPTY;
const listeners = new Set<(s: ReminderState) => void>();

async function fetchReminders(force = false): Promise<ReminderState> {
  if (!force && Date.now() - lastAt < 5_000) return lastValue;
  if (inflight) return inflight;
  inflight = fetch(REMINDER_API, { cache: "no-store", credentials: "same-origin" })
    .then(async res => {
      const body = (await res.json().catch(() => null)) as { configured?: boolean; items?: ReminderItem[]; generatedAt?: string } | null;
      if (!res.ok || !body) return { ...lastValue, error: true };
      return { configured: body.configured !== false, items: dedupeItems(body.items ?? []), generatedAt: body.generatedAt ?? null, error: false };
    })
    .catch(() => ({ ...lastValue, error: true }))
    .then(value => {
      lastValue = value;
      lastAt = Date.now();
      inflight = null;
      listeners.forEach(fn => fn(value));
      return value;
    });
  return inflight;
}

function useReminders(): ReminderState {
  const [state, setState] = useState<ReminderState>(lastValue);
  useEffect(() => {
    listeners.add(setState);
    void fetchReminders();
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void fetchReminders(true);
    }, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") void fetchReminders(true);
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      listeners.delete(setState);
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, []);
  return state;
}

function signature(items: readonly ReminderItem[]) {
  return items.map(i => `${i.kind}:${i.title}`).join("|");
}

function readSeen(): string {
  try {
    return window.localStorage.getItem(SEEN_KEY) ?? "";
  } catch {
    return "";
  }
}

function BellIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
      <path d="M221.8,175.94C216.25,166.38,208,139.33,208,104a80,80,0,1,0-160,0c0,35.34-8.26,62.38-13.81,71.94A16,16,0,0,0,48,200H88.81a40,40,0,0,0,78.38,0H208a16,16,0,0,0,13.8-24.06ZM128,216a24,24,0,0,1-22.62-16h45.24A24,24,0,0,1,128,216ZM48,184c7.7-13.24,16-43.92,16-80a64,64,0,1,1,128,0c0,36.05,8.28,66.73,16,80Z" />
    </svg>
  );
}

function timeLabel(item: ReminderItem, now: number): string {
  if (item.severity === "REVISI") return "revisi";
  if (!item.dueAt) return "";
  const days = Math.round((new Date(item.dueAt).getTime() - now) / 86_400_000);
  if (days < 0) return `lewat ${-days} hari`;
  if (days === 0) return "hari ini";
  return `${days} hari lagi`;
}

function initials(label: string): string {
  const words = label.replace(/[^A-Za-z0-9 ]/g, " ").split(/\s+/).filter(Boolean);
  return ((words[0]?.[0] ?? "H") + (words[1]?.[0] ?? "")).toUpperCase();
}

function NoticeRow({ item, now }: { item: ReminderItem; now: number }) {
  const [open, setOpen] = useState(false);
  const detailId = useId();
  const source = item.sourceLabel || "Humanis Insight";
  const when = timeLabel(item, now);
  return (
    <li className={`rr-row${item.severity === "TERLAMBAT" ? " is-late" : ""}`}>
      <span className="rr-icon" aria-hidden="true">{initials(source)}</span>
      <div className="rr-text">
        <p className="rr-meta">
          <span>{source}</span>
          {when ? <span className="rr-when">{when}</span> : null}
        </p>
        <p className="rr-title">{item.title}</p>
        <div id={detailId} className="rr-more-text" hidden={!open}>
          <p>{item.detail}</p>
          {item.feedback ? <p className="rr-quote">{item.feedback}</p> : null}
        </div>
      </div>
      <button
        type="button"
        className="rr-chevron"
        aria-expanded={open}
        aria-controls={detailId}
        aria-label={open ? "Sembunyikan rincian" : "Lihat rincian"}
        onClick={() => setOpen(v => !v)}
      >
        <svg width="16" height="16" viewBox="0 0 256 256" fill="currentColor" aria-hidden="true">
          <path d="M213.66,101.66l-80,80a8,8,0,0,1-11.32,0l-80-80A8,8,0,0,1,53.66,90.34L128,164.69l74.34-74.35a8,8,0,0,1,11.32,11.32Z" />
        </svg>
      </button>
    </li>
  );
}

function ItemList({ items }: { items: readonly ReminderItem[] }) {
  const now = Date.now();
  return (
    <ul className="rr-list">
      {items.map((item, i) => (
        <NoticeRow key={`${item.kind}-${item.title}-${i}`} item={item} now={now} />
      ))}
    </ul>
  );
}

export function ReminderBell() {
  const state = useReminders();
  const [open, setOpen] = useState(false);
  const [glassOpen, setGlassOpen] = useState(false);
  const [glassReplyOpen, setGlassReplyOpen] = useState(false);
  const [seen, setSeen] = useState("");
  const [fbText, setFbText] = useState("");
  const [fbBusy, setFbBusy] = useState(false);
  const [fbNotice, setFbNotice] = useState<string | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const panelId = useId();
  const sig = signature(state.items);
  const count = state.items.length;
  const unread = count > 0 && seen !== sig;

  useEffect(() => setSeen(readSeen()), []);
  useEffect(() => {
    try {
      if (window.sessionStorage.getItem(GLASS_POPUP_KEY)) return;
      const timer = window.setTimeout(() => {
        setGlassOpen(true);
      }, 550);
      return () => window.clearTimeout(timer);
    } catch {
      return undefined;
    }
  }, []);

  function dismissGlass() {
    try {
      window.sessionStorage.setItem(GLASS_POPUP_KEY, "1");
    } catch {
      /* abaikan bila storage tidak tersedia */
    }
    setGlassOpen(false);
    setGlassReplyOpen(false);
  }
  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
        // Ketukan untuk menutup panel tidak boleh ikut membuka tautan atau tombol di bawahnya.
        const swallow = (ev: MouseEvent) => {
          ev.preventDefault();
          ev.stopPropagation();
        };
        document.addEventListener("click", swallow, { capture: true, once: true });
        window.setTimeout(() => document.removeEventListener("click", swallow, { capture: true }), 600);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function markRead() {
    try {
      window.localStorage.setItem(SEEN_KEY, sig);
    } catch {
      /* penyimpanan browser tidak tersedia: badge tetap tampil */
    }
    setSeen(sig);
  }

  async function sendFeedback(e: React.FormEvent) {
    e.preventDefault();
    const clean = fbText.trim();
    if (clean.length < 3) {
      setFbNotice("Tulis minimal 3 karakter.");
      return;
    }
    setFbBusy(true);
    setFbNotice(null);
    try {
      const res = await fetch(REMINDER_API, {
        method: "POST",
        headers: { "content-type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ message: clean }),
      });
      const body = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setFbNotice(body?.error || "Gagal mengirim feedback.");
        return;
      }
      setFbText("");
      setFbNotice("Terkirim ke notifikasi Humanis Insight.");
      void fetchReminders(true);
    } finally {
      setFbBusy(false);
    }
  }

  return (
    <div className="rr-wrap" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="rr-bell"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={count > 0 ? `Pengingat & feedback, ${count} item` : "Pengingat & feedback, tidak ada"}
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) void fetchReminders(true);
        }}
      >
        <BellIcon />
        <span className="t-badge" data-open={unread ? "true" : "false"} aria-hidden="true">
          <span className="t-badge-dot">{count > 9 ? "9+" : count}</span>
        </span>
      </button>
      <div id={panelId} className="rr-panel" hidden={!open} role="region" aria-label="Pengingat dan feedback Humanis">
        <div className="rr-panel-head">
          <strong>Notifikasi &amp; Feedback</strong>
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <button
              type="button"
              className="rr-read"
              onClick={() => {
                setOpen(false);
                setGlassOpen(true);
              }}
            >
              Pengingat
            </button>
            {count > 0 && unread ? (
              <button type="button" className="rr-read" onClick={markRead}>
                Tandai dibaca
              </button>
            ) : null}
          </div>
        </div>
        {!state.configured ? (
          <p className="rr-empty">Belum tersambung ke Humanis Insight.</p>
        ) : count === 0 ? (
          <p className="rr-empty">{state.error ? "Belum bisa dimuat. Dicoba lagi otomatis." : "Tidak ada pengingat atau feedback tertunda."}</p>
        ) : (
          <ItemList items={state.items} />
        )}
        {state.configured ? (
          <form
            onSubmit={sendFeedback}
            style={{
              borderTop: "1px solid rgba(15, 23, 42, 0.1)",
              padding: "10px 12px",
              display: "grid",
              gap: "6px",
              background: "rgba(248, 250, 252, 0.7)",
            }}
          >
            <textarea
              rows={2}
              value={fbText}
              onChange={e => setFbText(e.target.value)}
              placeholder="Kirim balasan atau feedback ke Humanis Insight..."
              style={{
                width: "100%",
                padding: "7px 9px",
                borderRadius: "8px",
                border: "1px solid rgba(15, 23, 42, 0.16)",
                fontSize: "12px",
                resize: "none",
                background: "#ffffff",
                color: "#0f172a",
              }}
            />
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }}>
              <span style={{ fontSize: "11px", color: "#334155" }}>{fbNotice ?? ""}</span>
              <button
                type="submit"
                disabled={fbBusy}
                style={{
                  padding: "6px 12px",
                  borderRadius: "8px",
                  border: 0,
                  background: "#123568",
                  color: "#fffdf8",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  opacity: fbBusy ? 0.7 : 1,
                }}
              >
                {fbBusy ? "Mengirim..." : "Kirim Feedback"}
              </button>
            </div>
          </form>
        ) : null}
      </div>
      {glassOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Pengingat pelaporan ${APP_LABEL}`}
              style={{
                position: "fixed",
                inset: 0,
                zIndex: 9999,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "16px",
                background: "rgba(10, 15, 24, 0.34)",
                backdropFilter: "blur(8px)",
                WebkitBackdropFilter: "blur(8px)",
              }}
            >
              <div
                style={{
                  position: "relative",
                  width: "100%",
                  maxWidth: "390px",
                  borderRadius: "28px",
                  overflow: "hidden",
                  color: "#0f172a",
                  background: "linear-gradient(160deg, rgba(255,255,255,0.88) 0%, rgba(246,249,255,0.78) 100%)",
                  backdropFilter: "blur(28px) saturate(190%)",
                  WebkitBackdropFilter: "blur(28px) saturate(190%)",
                  border: "1px solid rgba(255,255,255,0.8)",
                  boxShadow: "0 28px 60px -18px rgba(10,20,38,0.38), inset 0 1px 0 rgba(255,255,255,0.95), 0 0 0 1px rgba(15,23,42,0.06)",
                }}
              >
                <div style={{ padding: "24px 22px 18px", textAlign: "center" }}>
                  <button
                    type="button"
                    aria-label="Tutup pengingat"
                    onClick={dismissGlass}
                    style={{
                      position: "absolute",
                      top: "14px",
                      right: "14px",
                      width: "30px",
                      height: "30px",
                      borderRadius: "999px",
                      border: 0,
                      background: "rgba(15,23,42,0.07)",
                      color: "#475569",
                      fontSize: "16px",
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    ×
                  </button>
                  <div
                    style={{
                      width: "46px",
                      height: "46px",
                      margin: "0 auto",
                      borderRadius: "14px",
                      display: "grid",
                      placeItems: "center",
                      background: "rgba(18,53,104,0.1)",
                      color: ACCENT_HEX,
                    }}
                  >
                    <BellIcon />
                  </div>
                  <p style={{ margin: "12px 0 0", fontSize: "11px", fontWeight: 700, letterSpacing: "0.11em", textTransform: "uppercase", color: ACCENT_HEX }}>
                    Pengingat Pelaporan · {APP_LABEL}
                  </p>
                  <h2 style={{ margin: "6px 0 0", fontSize: "18px", fontWeight: 700, letterSpacing: "-0.02em", color: "#0f172a" }}>
                    {count > 0 ? "Ada laporan perlu ditindaklanjuti" : DEFAULT_HEADLINE}
                  </h2>
                  {count > 0 ? (
                    <div style={{ marginTop: "12px", display: "grid", gap: "8px", textAlign: "left" }}>
                      {state.items.slice(0, 2).map((item, idx) => (
                        <div
                          key={`${item.title}-${idx}`}
                          style={{
                            padding: "10px 12px",
                            borderRadius: "16px",
                            background: "rgba(255,255,255,0.75)",
                            border: "1px solid rgba(15,23,42,0.08)",
                            fontSize: "12px",
                          }}
                        >
                          <div style={{ fontSize: "10.5px", fontWeight: 700, letterSpacing: "0.04em", textTransform: "uppercase", color: "#64748b" }}>{item.sourceLabel || "Humanis Insight"}</div>
                          <div style={{ fontWeight: 700, color: "#0f172a" }}>{item.title}</div>
                          <div style={{ marginTop: "2px", color: "#475569" }}>{item.detail}</div>
                          {item.feedback ? <div style={{ marginTop: "4px", fontWeight: 600, color: ACCENT_HEX }}>Catatan: {item.feedback}</div> : null}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p style={{ margin: "8px 0 0", fontSize: "13.5px", lineHeight: 1.55, color: "#475569" }}>
                      {DEFAULT_COPY}
                    </p>
                  )}

                  {glassReplyOpen && state.configured ? (
                    <form onSubmit={sendFeedback} style={{ marginTop: "14px", textAlign: "left" }}>
                      <div style={{ display: "flex", gap: "8px" }}>
                        <input
                          type="text"
                          value={fbText}
                          onChange={e => setFbText(e.target.value)}
                          placeholder="Tulis kabar progres ke Kepala Sekolah..."
                          style={{
                            flex: 1,
                            minWidth: 0,
                            padding: "9px 12px",
                            borderRadius: "14px",
                            border: "1px solid rgba(15,23,42,0.14)",
                            background: "rgba(255,255,255,0.9)",
                            fontSize: "12px",
                            color: "#0f172a",
                          }}
                        />
                        <button
                          type="submit"
                          disabled={fbBusy}
                          style={{
                            padding: "0 14px",
                            borderRadius: "14px",
                            border: 0,
                            background: ACCENT_HEX,
                            color: "#ffffff",
                            fontSize: "12px",
                            fontWeight: 700,
                            cursor: "pointer",
                            opacity: fbBusy ? 0.6 : 1,
                          }}
                        >
                          Kirim
                        </button>
                      </div>
                      {fbNotice ? <p style={{ margin: "6px 0 0", fontSize: "11.5px", fontWeight: 600, color: ACCENT_HEX }}>{fbNotice}</p> : null}
                    </form>
                  ) : null}
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", borderTop: "1px solid rgba(15,23,42,0.09)", background: "rgba(255,255,255,0.45)" }}>
                  <button
                    type="button"
                    onClick={() => setGlassReplyOpen(v => !v)}
                    style={{
                      minHeight: "48px",
                      border: 0,
                      borderRight: "1px solid rgba(15,23,42,0.09)",
                      background: "transparent",
                      fontSize: "13.5px",
                      fontWeight: 600,
                      color: "#334155",
                      cursor: "pointer",
                    }}
                  >
                    {glassReplyOpen ? "Batal" : "Kirim Catatan"}
                  </button>
                  <a
                    href={REPORT_HREF}
                    onClick={dismissGlass}
                    style={{
                      minHeight: "48px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "13.5px",
                      fontWeight: 700,
                      color: ACCENT_HEX,
                      textDecoration: "none",
                    }}
                  >
                    {REPORT_CTA}
                  </a>
                </div>
                <button
                  type="button"
                  onClick={dismissGlass}
                  style={{
                    width: "100%",
                    minHeight: "40px",
                    border: 0,
                    borderTop: "1px solid rgba(15,23,42,0.08)",
                    background: "rgba(255,255,255,0.35)",
                    fontSize: "12px",
                    fontWeight: 500,
                    color: "#64748b",
                    cursor: "pointer",
                  }}
                >
                  Ingatkan nanti
                </button>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}

/** Kartu pengingat di beranda: tanpa tombol tutup, hilang sendiri setelah laporan diterima Humanis. */
export function ReminderBanner() {
  const state = useReminders();
  if (!state.configured || state.items.length === 0) return null;
  const shown = state.items.slice(0, 3);
  return (
    <section className="rr-stack" aria-label="Laporan yang belum dikirim">
      <p className="rr-stack-head">
        Pengingat laporan <span className="rr-count">{state.items.length}</span>
      </p>
      <ItemList items={shown} />
      {state.items.length > shown.length ? (
        <p className="rr-stack-foot">{state.items.length - shown.length} lainnya ada di lonceng</p>
      ) : null}
    </section>
  );
}
