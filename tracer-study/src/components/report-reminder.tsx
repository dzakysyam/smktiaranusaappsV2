"use client";

import { useEffect, useId, useRef, useState } from "react";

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
      return { configured: body.configured !== false, items: body.items ?? [], generatedAt: body.generatedAt ?? null, error: false };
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
          {count > 0 && unread ? (
            <button type="button" className="rr-read" onClick={markRead}>
              Tandai dibaca
            </button>
          ) : null}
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
