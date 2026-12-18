"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, LogOut, Trash2, X } from "lucide-react";

/** Peran tidak ditampilkan ulang bila sama dengan nama (mis. akun bernama "Kepala Sekolah"). */
function distinctRole(name: string, role: string): string {
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return norm(name) === norm(role) ? "" : role;
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "RN";
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : (words[0]?.[1] ?? "");
  return (first + last).toUpperCase();
}

/** Perkecil & potong tengah ke 256x256 WebP agar ringan dan sinkron cepat ke seluruh portal SSO. */
async function shrinkToWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    256,
    256,
  );
  bitmap.close?.();
  const webp = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", 0.86),
  );
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/jpeg", 0.88),
  );
  if (!jpeg) throw new Error("encode");
  return jpeg;
}

/** Kartu Lanyard interaktif ringan (seret untuk mengayun, klik untuk membalik, tanpa beban Three.js). */
function InteractiveLanyardCard({
  name,
  role,
  siteLabel,
  photoSrc,
  hasPhoto,
}: {
  name: string;
  role: string;
  siteLabel: string;
  photoSrc: string | null;
  hasPhoto: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const [drag, setDrag] = useState({ x: 0, y: 0, rot: -4 });
  const [dragging, setDragging] = useState(false);
  const startRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    startRef.current = { x: e.clientX, y: e.clientY, moved: false };
    setDragging(true);
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!startRef.current) return;
    const dx = e.clientX - startRef.current.x;
    const dy = e.clientY - startRef.current.y;
    if (Math.hypot(dx, dy) > 6) startRef.current.moved = true;
    const cx = Math.max(-68, Math.min(68, dx * 0.65));
    const cy = Math.max(-24, Math.min(48, dy * 0.55));
    const rot = Math.max(-18, Math.min(18, -4 + dx * 0.14));
    setDrag({ x: cx, y: cy, rot });
  }

  function onPointerUp() {
    const moved = startRef.current?.moved ?? false;
    startRef.current = null;
    setDragging(false);
    setDrag({ x: 0, y: 0, rot: -4 });
    if (!moved) setFlipped((v) => !v);
  }

  return (
    <div
      className="relative flex h-[370px] w-full select-none flex-col items-center justify-center overflow-hidden rounded-2xl sm:h-[420px]"
      style={{
        background:
          "radial-gradient(120% 70% at 50% 0%, rgba(59, 130, 246, 0.34) 0%, transparent 60%), radial-gradient(80% 60% at 50% 100%, rgba(14, 165, 233, 0.16) 0%, transparent 70%), linear-gradient(180deg, #0f1d3d 0%, #0a1430 100%)",
        boxShadow: "inset 0 0 0 1px rgba(255,255,255,0.08)",
      }}
    >
      {/* Tali Lanyard */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 flex flex-col items-center"
        style={{
          transform: `translate3d(${drag.x * 0.35}px, 0, 0) rotate(${drag.rot * 0.4}deg)`,
          transformOrigin: "top center",
          transition: dragging ? "none" : "transform 0.55s cubic-bezier(0.22, 1.35, 0.36, 1)",
        }}
      >
        <div className="flex h-20 w-7 flex-col items-center justify-around bg-gradient-to-b from-[#0b1b3a] to-[#1a3c7c] py-1 shadow-md ring-1 ring-white/15">
          <span className="text-[7px] font-bold tracking-widest text-white/80 [writing-mode:vertical-rl]">
            TIARA NUSA ONE
          </span>
        </div>
        <div className="h-4 w-5 rounded-sm bg-gradient-to-b from-slate-200 to-slate-400 shadow" />
      </div>

      {/* Kartu 3D Interaktif */}
      <div
        role="button"
        tabIndex={0}
        aria-label="Kartu identitas warga sekolah. Seret untuk mengayun atau klik untuk membalik."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setFlipped((v) => !v);
          }
        }}
        className="mt-12 cursor-grab active:cursor-grabbing"
        style={{
          perspective: "900px",
          transform: `translate3d(${drag.x}px, ${drag.y}px, 0) rotate(${drag.rot}deg)`,
          transition: dragging ? "none" : "transform 0.58s cubic-bezier(0.22, 1.35, 0.36, 1)",
        }}
      >
        <div
          className="relative h-[268px] w-[190px] rounded-2xl shadow-2xl"
          style={{
            transformStyle: "preserve-3d",
            transform: flipped ? "rotateY(180deg)" : "rotateY(0deg)",
            transition: "transform 0.55s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        >
          {/* Sisi Depan */}
          <div
            className="absolute inset-0 flex flex-col overflow-hidden rounded-2xl bg-white text-[#0f2547] ring-1 ring-white/25"
            style={{ backfaceVisibility: "hidden" }}
          >
            {/* Header Biru Identitas */}
            <div className="relative bg-gradient-to-r from-[#0f2547] to-[#1d4ed8] px-3 pb-3 pt-4 text-white">
              <div className="mx-auto mb-2 h-1.5 w-9 rounded-full bg-[#09152b]/80" />
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex min-w-0 items-center gap-1.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src="/logo-tiara-nusa-sticker.png"
                    alt=""
                    className="h-6 w-6 shrink-0 rounded-full bg-white p-0.5 object-contain"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-[8px] font-extrabold tracking-wide">
                      SMK TIARA NUSA ONE
                    </p>
                    <p className="truncate text-[7px] text-white/75">Kartu Warga Sekolah</p>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-white/15 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wider">
                  {siteLabel}
                </span>
              </div>
            </div>

            {/* Foto Profil */}
            <div className="flex flex-1 flex-col items-center justify-center px-3 py-2.5 text-center">
              <div className="h-[112px] w-[98px] overflow-hidden rounded-xl border-2 border-white bg-[#e8efff] shadow-md">
                {photoSrc && hasPhoto ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photoSrc} alt={name} className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#e8efff] to-[#c7d7fe] text-2xl font-extrabold text-[#1d4ed8]">
                    {initialsOf(name)}
                  </div>
                )}
              </div>
              <p className="mt-2.5 line-clamp-1 text-xs font-extrabold text-[#0f2547]">{name}</p>
              {distinctRole(name, role) ? <p className="line-clamp-1 text-[10px] font-medium text-[#475467]">{distinctRole(name, role)}</p> : null}
            </div>

            {/* Footer Kartu */}
            <div className="border-t-2 border-[#1d4ed8] bg-[#0f2547] px-2 py-1.5 text-center text-[7.5px] font-semibold text-white/90">
              {siteLabel} · SSO Humanis Insight
            </div>
          </div>

          {/* Sisi Belakang */}
          <div
            className="absolute inset-0 flex flex-col items-center justify-between overflow-hidden rounded-2xl p-4 text-center text-white ring-1 ring-white/25"
            style={{
              backfaceVisibility: "hidden",
              transform: "rotateY(180deg)",
              background: "linear-gradient(155deg, #1d4ed8 0%, #0f2547 58%, #091833 100%)",
            }}
          >
            <div className="h-1.5 w-9 rounded-full bg-black/35" />
            <div className="flex flex-col items-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white p-1.5 shadow-lg">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/logo-tiara-nusa-sticker.png"
                  alt="SMK Tiara Nusa One"
                  className="h-full w-full object-contain"
                />
              </div>
              <p className="mt-3 text-xs font-bold">SMK Tiara Nusa One</p>
              <p className="mt-0.5 text-[10px] text-white/75">{siteLabel}</p>
            </div>
            <p className="text-[8.5px] leading-snug text-white/60">
              Kartu identitas digital terhubung langsung dengan SSO Humanis Insight.
            </p>
          </div>
        </div>
      </div>

      <span className="pointer-events-none absolute bottom-2.5 text-[11px] font-semibold text-white/65">
        Seret kartunya · klik untuk membalik
      </span>
    </div>
  );
}

export function RiasecProfileMenu({
  name,
  role,
  photoUrl,
  photoError,
  onPhotoUpdated,
}: {
  name: string;
  role: string;
  photoUrl: string | null;
  photoError: boolean;
  onPhotoUpdated: (nextUrl: string | null, removed?: boolean) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const [pickedFile, setPickedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const menuId = useId();

  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  function openDialog() {
    setMenuOpen(false);
    setNotice(null);
    setPickedFile(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
    setModalOpen(true);
  }

  function closeDialog() {
    setModalOpen(false);
    setPickedFile(null);
    setNotice(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }
  }

  function handlePickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPickedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setNotice(null);
    e.target.value = "";
  }

  async function handleSavePhoto() {
    if (!pickedFile) return;
    setBusy(true);
    setNotice(null);
    try {
      const optimized = await shrinkToWebp(pickedFile);
      const res = await fetch("/api/v1/profil/foto", {
        method: "PUT",
        headers: { "content-type": optimized.type || "image/webp" },
        body: optimized,
      });
      if (!res.ok) {
        setNotice("Gagal menyimpan foto profil. Coba ulangi.");
        return;
      }
      const body = (await res.json().catch(() => null)) as { photoVersion?: number } | null;
      const nextUrl = `/api/v1/profil/foto?v=${body?.photoVersion ?? Date.now()}`;
      onPhotoUpdated(nextUrl, false);
      setPickedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setNotice("Foto tersimpan dan disinkronkan ke seluruh portal SSO.");
    } catch {
      setNotice("Koneksi terputus saat mengunggah foto.");
    } finally {
      setBusy(false);
    }
  }

  async function handleRemovePhoto() {
    setBusy(true);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/profil/foto", { method: "DELETE" });
      if (!res.ok) {
        setNotice("Gagal menghapus foto profil.");
        return;
      }
      onPhotoUpdated(null, true);
      setPickedFile(null);
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
      setNotice("Foto profil berhasil dihapus di semua portal.");
    } catch {
      setNotice("Koneksi terputus saat menghapus foto.");
    } finally {
      setBusy(false);
    }
  }

  const effectiveSrc = previewUrl ?? photoUrl;
  const hasVisiblePhoto = Boolean(previewUrl || (photoUrl && !photoError));

  return (
    <>
      <div className="relative" ref={wrapRef}>
        {/* Tombol Pill Profil Kanan Atas (seragam dengan SENTRA / E-Point) */}
        <button
          type="button"
          onClick={() => setMenuOpen((v) => !v)}
          aria-haspopup="true"
          aria-expanded={menuOpen}
          aria-controls={menuId}
          className="flex items-center gap-2.5 rounded-full border py-1 pl-3.5 pr-1.5 text-left transition hover:shadow-sm"
          style={{
            borderColor: "var(--fy-line-2)",
            backgroundColor: "var(--fy-card)",
            color: "var(--fy-ink)",
          }}
        >
          <div className="hidden min-w-0 text-right sm:block">
            <span className="block max-w-[140px] truncate text-xs font-bold leading-tight">
              {name}
            </span>
            <span className="block max-w-[140px] truncate text-[11px] font-medium text-[#1D7347]">
              {distinctRole(name, role)}
            </span>
          </div>

          <span className="relative inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1D7347] text-xs font-bold text-white ring-2 ring-white/80">
            {photoUrl && !photoError ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoUrl}
                alt={name}
                className="h-full w-full rounded-full object-cover"
              />
            ) : (
              <span>{initialsOf(name)}</span>
            )}
            <span
              className={`absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white ${
                online ? "bg-[#16a34a]" : "bg-slate-400"
              }`}
              aria-hidden="true"
            />
          </span>
        </button>

        {/* Dropdown Profil */}
        {menuOpen ? (
          <div
            id={menuId}
            className="absolute right-0 mt-2 w-[264px] max-w-[88vw] overflow-hidden rounded-2xl border shadow-2xl"
            style={{
              backgroundColor: "var(--fy-card)",
              borderColor: "var(--fy-line-2)",
            }}
          >
            <div className="flex items-center gap-3 bg-gradient-to-br from-[#0f2547] to-[#163a70] px-4 py-4 text-white">
              <span className="relative inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-bold text-white ring-2 ring-white/35">
                {photoUrl && !photoError ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt={name}
                    className="h-full w-full rounded-full object-cover"
                  />
                ) : (
                  <span>{initialsOf(name)}</span>
                )}
                <span
                  className={`absolute -bottom-0.5 -right-0.5 h-3.5 w-3.5 rounded-full border-2 border-[#0f2547] ${
                    online ? "bg-[#22c55e]" : "bg-slate-400"
                  }`}
                  aria-hidden="true"
                />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-extrabold uppercase tracking-wide">{name}</p>
                {distinctRole(name, role) ? <p className="truncate text-xs text-white/80">{distinctRole(name, role)}</p> : null}
                <p className="mt-0.5 text-xs font-semibold text-[#6ee7b7]">
                  {online ? "Online" : "Offline"}
                </p>
              </div>
            </div>

            <div className="divide-y" style={{ borderColor: "var(--fy-line)" }}>
              <button
                type="button"
                onClick={openDialog}
                className="flex min-h-[46px] w-full items-center gap-3 px-4 text-sm font-medium transition hover:bg-black/[0.04]"
                style={{ color: "var(--fy-ink)" }}
              >
                <Camera size={16} className="shrink-0 opacity-75" aria-hidden="true" />
                <span>Foto &amp; kartu profil</span>
              </button>

              <form action="/api/auth/logout" method="POST">
                <button
                  type="submit"
                  className="flex min-h-[46px] w-full items-center gap-3 px-4 text-sm font-medium text-[#0f2547] transition hover:bg-black/[0.04]"
                  style={{ color: "var(--fy-ink)" }}
                >
                  <LogOut size={16} className="shrink-0 opacity-75" aria-hidden="true" />
                  <span>Keluar</span>
                </button>
              </form>
            </div>
          </div>
        ) : null}
      </div>

      {/* Modal Foto & Kartu Profil Lanyard (seragam dengan SENTRA / E-Point) */}
      {modalOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="riasec-photo-dialog-title"
              className="fixed inset-0 z-[75] flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
            >
          <div
            className="relative grid w-full max-w-[740px] grid-cols-1 gap-5 overflow-hidden rounded-3xl border bg-white p-5 text-[#182820] shadow-2xl md:grid-cols-[310px_1fr] md:p-6"
            style={{ borderColor: "rgba(15,37,71,0.12)" }}
          >
            <button
              type="button"
              onClick={closeDialog}
              aria-label="Tutup dialog foto profil"
              className="absolute right-4 top-4 inline-flex h-8 w-8 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <X size={16} />
            </button>

            <InteractiveLanyardCard
              name={name}
              role={role}
              siteLabel="RIASEC"
              photoSrc={effectiveSrc}
              hasPhoto={hasVisiblePhoto}
            />

            <div className="flex flex-col justify-between py-1">
              <div>
                <h2
                  id="riasec-photo-dialog-title"
                  className="text-xl font-bold tracking-tight text-[#0f2547]"
                >
                  Foto &amp; kartu profil
                </h2>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                  Tersinkron otomatis ke seluruh portal SSO SMK Tiara Nusa One. Format JPG, PNG,
                  atau WebP.
                </p>

                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePickFile}
                  className="hidden"
                />

                <div className="mt-6 grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Camera size={16} aria-hidden="true" />
                    <span>Pilih foto</span>
                  </button>

                  <button
                    type="button"
                    disabled={busy || !pickedFile}
                    onClick={handleSavePhoto}
                    className="inline-flex min-h-[46px] items-center justify-center rounded-xl bg-[#1D7347] px-4 text-sm font-semibold text-white transition hover:bg-[#145534] disabled:bg-slate-400/75"
                  >
                    {busy ? "Menyimpan..." : "Simpan foto"}
                  </button>
                </div>

                {notice ? (
                  <p className="mt-3 rounded-xl bg-[#eef7f1] px-3 py-2 text-xs font-medium text-[#145534]">
                    {notice}
                  </p>
                ) : null}
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={busy || !hasVisiblePhoto}
                  onClick={handleRemovePhoto}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#b42318] transition hover:underline disabled:opacity-45"
                >
                  <Trash2 size={15} aria-hidden="true" />
                  <span>Hapus foto</span>
                </button>

                <button
                  type="button"
                  onClick={closeDialog}
                  className="text-sm font-semibold text-slate-700 hover:text-slate-950"
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>,
            document.body,
          )
        : null}
    </>
  );
}
