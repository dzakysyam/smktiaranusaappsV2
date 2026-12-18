"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";

const KartuLanyard = dynamic(() => import("./kartu-lanyard").then((m) => m.KartuLanyard), { ssr: false });
import { Camera, Trash2 } from "lucide-react";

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

            <KartuLanyard

              nama={name}

              peran={distinctRole(name, role) || role}

              situs="RIASEC"

              fotoUrl={hasVisiblePhoto ? effectiveSrc : null}

              logoUrl="/logo-tiara-nusa.jpg"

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
