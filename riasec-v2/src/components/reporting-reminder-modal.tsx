"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { BellRing, CheckCircle2, Send, X } from "lucide-react";

export type GlassReminderItem = {
  title: string;
  detail: string;
  sourceLabel?: string;
  feedback?: string | null;
  severity?: "TERLAMBAT" | "REVISI" | "BELUM" | string;
};

/**
 * Pop-up pengingat pelaporan tengah layar bergaya iPhone Frosted Glass.
 * Muncul otomatis sekali per sesi saat staf membuka portal, menampilkan catatan/arahan
 * terbaru dari Humanis Insight sekaligus jalur cepat kirim balik feedback.
 */
export function ReportingReminderModal({
  appName,
  storageKey,
  reminders,
  actionHref,
  actionLabel,
  defaultMessage,
  onSendFeedback,
  externalOpen,
  onExternalClose,
}: {
  appName: string;
  storageKey: string;
  reminders: readonly GlassReminderItem[];
  actionHref: string;
  actionLabel: string;
  defaultMessage: string;
  onSendFeedback?: (message: string) => Promise<{ ok: boolean; error?: string }>;
  externalOpen?: boolean;
  onExternalClose?: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [replyOpen, setReplyOpen] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [sending, setSending] = useState(false);
  const [sentNote, setSentNote] = useState<string | null>(null);

  useEffect(() => {
    try {
      const dismissed = window.sessionStorage.getItem(storageKey);
      if (!dismissed) {
        const timer = window.setTimeout(() => {
          setOpen(true);
        }, 550);
        return () => window.clearTimeout(timer);
      }
    } catch {
      // Abaikan jika sessionStorage tidak aktif.
    }
    return undefined;
  }, [storageKey]);

  const visible = open || Boolean(externalOpen);

  function closeModal() {
    try {
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Abaikan jika sessionStorage tidak aktif.
    }
    setOpen(false);
    setReplyOpen(false);
    setSentNote(null);
    onExternalClose?.();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!onSendFeedback || replyText.trim().length < 3) return;
    setSending(true);
    setSentNote(null);
    try {
      const res = await onSendFeedback(replyText.trim());
      if (res.ok) {
        setReplyText("");
        setSentNote("Catatan sudah masuk ke notifikasi Humanis Insight.");
      } else {
        setSentNote(res.error || "Belum bisa mengirim catatan saat ini.");
      }
    } finally {
      setSending(false);
    }
  }

  if (!visible || typeof document === "undefined") return null;

  const urgentCount = reminders.length;
  const topItems = reminders.slice(0, 2);

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="glass-reminder-title"
      className="no-print fixed inset-0 z-[70] flex items-center justify-center p-4"
      style={{
        backgroundColor: "rgba(10, 16, 13, 0.34)",
        backdropFilter: "blur(8px)",
        WebkitBackdropFilter: "blur(8px)",
      }}
    >
      <div
        className="relative w-full max-w-[390px] overflow-hidden rounded-[28px] text-[#111815]"
        style={{
          background:
            "linear-gradient(160deg, rgba(255, 255, 255, 0.88) 0%, rgba(246, 250, 247, 0.78) 100%)",
          backdropFilter: "blur(28px) saturate(190%)",
          WebkitBackdropFilter: "blur(28px) saturate(190%)",
          border: "1px solid rgba(255, 255, 255, 0.78)",
          boxShadow:
            "0 28px 60px -18px rgba(10, 20, 15, 0.36), inset 0 1px 0 rgba(255, 255, 255, 0.95), 0 0 0 1px rgba(17, 24, 21, 0.06)",
        }}
      >
        <div className="px-6 pb-5 pt-6 text-center">
          <button
            type="button"
            onClick={closeModal}
            aria-label="Tutup pengingat"
            className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-slate-600 transition hover:bg-black/[0.11]"
          >
            <X size={15} />
          </button>

          <div className="mx-auto inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1D7347]/12 text-[#1D7347] ring-1 ring-[#1D7347]/20">
            <BellRing size={22} aria-hidden="true" />
          </div>

          <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#1D7347]">
            Pengingat Pelaporan · {appName}
          </p>
          <h2
            id="glass-reminder-title"
            className="mt-1 text-[19px] font-bold tracking-tight text-[#111815]"
          >
            {urgentCount > 0 ? "Ada laporan perlu ditindaklanjuti" : "Waktunya perbarui laporan"}
          </h2>

          {urgentCount > 0 ? (
            <div className="mt-3.5 space-y-2 text-left">
              {topItems.map((item, idx) => (
                <div
                  key={`${item.title}-${idx}`}
                  className="rounded-2xl border border-black/[0.07] bg-white/75 px-3.5 py-2.5 text-xs"
                >
                  {item.sourceLabel ? <p className="text-[10.5px] font-bold uppercase tracking-wide text-[#45594F]">{item.sourceLabel}</p> : null}
                  <p className="font-semibold text-[#111815]">{item.title}</p>
                  <p className="mt-0.5 text-slate-600">{item.detail}</p>
                  {item.feedback ? (
                    <p className="mt-1 font-medium text-[#1D7347]">Catatan: {item.feedback}</p>
                  ) : null}
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-[13.5px] leading-relaxed text-slate-600">{defaultMessage}</p>
          )}

          {replyOpen && onSendFeedback ? (
            <form onSubmit={handleSubmit} className="mt-4 text-left">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Tulis kabar progres ke Kepala Sekolah..."
                  className="min-w-0 flex-1 rounded-2xl border border-black/10 bg-white/85 px-3.5 py-2.5 text-xs text-[#111815] outline-none focus:border-[#1D7347]"
                />
                <button
                  type="submit"
                  disabled={sending || replyText.trim().length < 3}
                  aria-label="Kirim catatan"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#1D7347] text-white disabled:opacity-45"
                >
                  <Send size={14} />
                </button>
              </div>
              {sentNote ? (
                <p className="mt-2 flex items-center gap-1.5 text-[11.5px] font-medium text-[#1D7347]">
                  <CheckCircle2 size={14} aria-hidden="true" />
                  <span>{sentNote}</span>
                </p>
              ) : null}
            </form>
          ) : null}
        </div>

        {/* Tombol aksi bergaya iOS alert hairline divider */}
        <div className="grid grid-cols-2 border-t border-black/[0.08] bg-white/45 text-[13.5px]">
          {onSendFeedback ? (
            <button
              type="button"
              onClick={() => setReplyOpen((v) => !v)}
              className="min-h-[48px] border-r border-black/[0.08] px-3 font-semibold text-slate-700 transition hover:bg-black/[0.04]"
            >
              {replyOpen ? "Batal" : "Kirim Catatan"}
            </button>
          ) : (
            <button
              type="button"
              onClick={closeModal}
              className="min-h-[48px] border-r border-black/[0.08] px-3 font-semibold text-slate-600 transition hover:bg-black/[0.04]"
            >
              Nanti saja
            </button>
          )}

          <Link
            href={actionHref}
            onClick={closeModal}
            className="flex min-h-[48px] items-center justify-center px-3 font-bold text-[#1D7347] no-underline transition hover:bg-[#1D7347]/8"
          >
            {actionLabel}
          </Link>
        </div>

        {onSendFeedback ? (
          <button
            type="button"
            onClick={closeModal}
            className="min-h-[42px] w-full border-t border-black/[0.08] bg-white/35 text-xs font-medium text-slate-500 transition hover:bg-black/[0.04]"
          >
            Ingatkan nanti
          </button>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
