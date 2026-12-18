"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Camera, SignOut, Trash } from "./icons";

const KartuLanyard = dynamic(() => import("./kartu-lanyard").then(m => m.KartuLanyard), { ssr: false });

/**
 * Avatar, penanda online, dan foto profil SENTRA.
 * - Foto disimpan di SENTRA sendiri (/api/profil/foto) dan hanya bisa diubah oleh sesi SSO Humanis.
 * - Titik hijau berkedip = sesi SSO aktif dan perangkat tersambung internet; abu-abu = perangkat offline.
 */
type ProfileState = { sso: boolean; photoVersion: number | null; photoAvailable: boolean };
const EMPTY: ProfileState = { sso: false, photoVersion: null, photoAvailable: false };
let cachedProfile: ProfileState = EMPTY;
let lastProfileAt = 0;
let profileInflight: Promise<ProfileState | null> | null = null;

/** Peran tidak ditampilkan ulang bila sama dengan nama (mis. akun bernama "Kepala Sekolah"). */
export function distinctRole(name: string, role: string): string {
  const norm = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase();
  return norm(name) === norm(role) ? "" : role;
}

export function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = words[0][0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1][0] ?? "") : (words[0][1] ?? "");
  return (first + last).toUpperCase();
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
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
  return online;
}

export function useProfile(enabled: boolean) {
  const [state, setState] = useState<ProfileState>(() => (enabled ? cachedProfile : EMPTY));
  useEffect(() => {
    if (!enabled) return;
    let alive = true;
    const load = (force = false) => {
      if (!force && lastProfileAt > 0 && Date.now() - lastProfileAt < 30_000) {
        if (alive) setState(cachedProfile);
        return;
      }
      if (!profileInflight) {
        profileInflight = fetch("/api/profil", { cache: "no-store", credentials: "same-origin" })
          .then(r => (r.ok ? r.json() : null))
          .then((data: ProfileState | null) => {
            if (data) {
              cachedProfile = { sso: Boolean(data.sso), photoVersion: data.photoVersion ?? null, photoAvailable: data.photoAvailable !== false };
              lastProfileAt = Date.now();
            }
            return data ? cachedProfile : null;
          })
          .catch(() => null)
          .finally(() => { profileInflight = null; });
      }
      void profileInflight.then(next => {
        if (alive && next) setState(next);
      });
    };
    load(false);
    const onFocusOrVisible = () => {
      if (document.visibilityState === "visible") load(false);
    };
    const onPhotoEvent = (ev: Event) => {
      const detail = (ev as CustomEvent<{ photoVersion?: number | null }>).detail;
      if (detail && "photoVersion" in detail) {
        cachedProfile = { ...cachedProfile, sso: true, photoVersion: detail.photoVersion ?? null };
        lastProfileAt = Date.now();
        setState(cachedProfile);
      } else {
        load(true);
      }
    };
    window.addEventListener("focus", onFocusOrVisible);
    document.addEventListener("visibilitychange", onFocusOrVisible);
    window.addEventListener("portal:photo-changed", onPhotoEvent);
    const poll = window.setInterval(() => {
      if (document.visibilityState === "visible") load(true);
    }, 60_000);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocusOrVisible);
      document.removeEventListener("visibilitychange", onFocusOrVisible);
      window.removeEventListener("portal:photo-changed", onPhotoEvent);
      window.clearInterval(poll);
    };
  }, [enabled]);
  return [state, setState] as const;
}

export function Avatar({
  name,
  photoVersion,
  size,
  presence,
}: {
  name: string;
  photoVersion: number | null;
  size: "sm" | "md" | "lg";
  presence: "online" | "offline" | null;
}) {
  const [broken, setBroken] = useState(false);
  useEffect(() => setBroken(false), [photoVersion]);
  const showPhoto = photoVersion !== null && !broken;
  return (
    <span className={`avatar avatar-${size}`}>
      {showPhoto ? (
        // eslint-disable-next-line @next/next/no-img-element -- foto pribadi dari API ber-sesi, bukan aset statis
        <img src={`/api/profil/foto?v=${photoVersion}`} alt="" onError={() => setBroken(true)} />
      ) : (
        <span className="avatar-initials" aria-hidden="true">{initialsOf(name)}</span>
      )}
      {presence ? <span className={`presence-dot is-${presence}`} aria-hidden="true" /> : null}
    </span>
  );
}

function presenceLabel(presence: "online" | "offline" | null) {
  if (presence === "online") return "Online";
  if (presence === "offline") return "Offline, periksa koneksi internet";
  return null;
}

/** Kecilkan ke 256 x 256 (potong tengah) dan ubah ke WebP; sekaligus membuang metadata EXIF seperti lokasi. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, 256, 256);
  bitmap.close?.();
  const webp = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", 0.86));
  if (webp && webp.type === "image/webp") return webp;
  const jpeg = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/jpeg", 0.88));
  if (!jpeg) throw new Error("encode");
  return jpeg;
}

export function SidebarProfile({
  name,
  role,
  profile,
  presence,
}: {
  name: string;
  role: string;
  profile: ProfileState;
  presence: "online" | "offline" | null;
}) {
  const label = presenceLabel(presence);
  return (
    <div className="sidebar-profile">
      <Avatar name={name} photoVersion={profile.photoVersion} size="lg" presence={presence} />
      <div className="sidebar-profile-text">
        <strong className="sidebar-profile-name">{name}</strong>
        {distinctRole(name, role) ? <span className="sidebar-profile-role">{distinctRole(name, role)}</span> : null}
        {label ? (
          <span className={`sidebar-profile-status is-${presence}`}>
            <span className="sr-only">Status: </span>
            {label}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export function useProfileShell(preview: boolean) {
  const [profile, setProfile] = useProfile(!preview);
  const online = useOnline();
  const presence: "online" | "offline" | null = preview || !profile.sso ? null : online ? "online" : "offline";
  return { profile, setProfile, presence };
}

export function AccountMenu({
  name,
  role,
  preview,
  profile,
  setProfile,
  presence,
}: {
  name: string;
  role: string;
  preview: boolean;
  profile: ProfileState;
  setProfile: (next: ProfileState) => void;
  presence: "online" | "offline" | null;
}) {
  const [open, setOpen] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const menuId = useId();
  const label = presenceLabel(presence);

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

  return (
    <div className="account-menu" ref={wrapRef}>
      <button
        ref={buttonRef}
        type="button"
        className="account-trigger"
        aria-haspopup="true"
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`Menu akun ${name}${distinctRole(name, role) ? `, ${distinctRole(name, role)}` : ""}${label ? `, ${label}` : ""}`}
        onClick={() => setOpen(v => !v)}
      >
        <span className="account-trigger-meta" aria-hidden="true">
          <span className="app-account-name">{name}</span>
          {distinctRole(name, role) ? <span className="app-account-role">{distinctRole(name, role)}</span> : null}
        </span>
        <Avatar name={name} photoVersion={profile.photoVersion} size="sm" presence={presence} />
      </button>

      <div id={menuId} className="account-panel" hidden={!open}>
        <div className="account-panel-head">
          <Avatar name={name} photoVersion={profile.photoVersion} size="md" presence={presence} />
          <div>
            <strong>{name}</strong>
            {distinctRole(name, role) ? <span>{distinctRole(name, role)}</span> : null}
            {label ? <span className={`account-panel-status is-${presence}`}>{label}</span> : null}
          </div>
        </div>
        <ul className="account-panel-list">
          {preview ? (
            <li>
              <Link href="/masuk" className="account-item">Halaman masuk</Link>
            </li>
          ) : (
            <>
              <li>
                <button
                  type="button"
                  className="account-item"
                  disabled={!profile.sso}
                  onClick={() => {
                    setOpen(false);
                    setDialogOpen(true);
                  }}
                >
                  <Camera size={17} weight="regular" aria-hidden="true" />
                  <span>{profile.photoVersion ? "Foto & kartu profil" : "Tambah foto & kartu"}</span>
                </button>
                {!profile.sso ? <p className="account-item-note">Foto profil bisa diubah setelah masuk lewat SSO Humanis</p> : null}
              </li>
              <li>
                <form method="post" action="/api/auth/logout">
                  <button type="submit" className="account-item account-item-out">
                    <SignOut size={17} weight="regular" aria-hidden="true" />
                    <span>Keluar</span>
                  </button>
                </form>
              </li>
            </>
          )}
        </ul>
      </div>

      {dialogOpen ? (
        <PhotoDialog
          name={name}
          role={role}
          profile={profile}
          onClose={() => {
            setDialogOpen(false);
            buttonRef.current?.focus();
          }}
          onSaved={photoVersion => setProfile({ ...profile, photoVersion })}
        />
      ) : null}
    </div>
  );
}

function PhotoDialog({
  name,
  role,
  profile,
  onClose,
  onSaved,
}: {
  name: string;
  role: string;
  profile: ProfileState;
  onClose: () => void;
  onSaved: (photoVersion: number | null) => void;
}) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: "error" | "ok"; text: string } | null>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal?.();
  }, []);

  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const choose = useCallback(async (file: File | undefined) => {
    setMessage(null);
    if (!file) return;
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) {
      setMessage({ tone: "error", text: "Format foto harus JPG, PNG, atau WebP" });
      return;
    }
    if (file.size > 15_000_000) {
      setMessage({ tone: "error", text: "Foto terlalu besar, pilih foto di bawah 15 MB" });
      return;
    }
    try {
      const small = await shrink(file);
      setBlob(small);
      setPreview(URL.createObjectURL(small));
    } catch {
      setMessage({ tone: "error", text: "Foto tidak bisa dibaca, coba foto lain" });
    }
  }, []);

  async function save() {
    if (!blob) return;
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profil/foto", { method: "PUT", headers: { "content-type": blob.type }, body: blob, credentials: "same-origin" });
      const data = (await res.json().catch(() => null)) as { photoVersion?: number; error?: string } | null;
      if (!res.ok || !data?.photoVersion) throw new Error(data?.error || "Foto belum tersimpan, coba lagi");
      onSaved(data.photoVersion);
      window.dispatchEvent(new CustomEvent("portal:photo-changed", { detail: { photoVersion: data.photoVersion } }));
      setMessage({ tone: "ok", text: "Foto profil tersimpan & tersinkron ke seluruh portal" });
      setBlob(null);
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Foto belum tersimpan, coba lagi" });
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setMessage(null);
    try {
      const res = await fetch("/api/profil/foto", { method: "DELETE", credentials: "same-origin" });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || "Foto belum terhapus, coba lagi");
      onSaved(null);
      window.dispatchEvent(new CustomEvent("portal:photo-changed", { detail: { photoVersion: null } }));
      setPreview(null);
      setBlob(null);
      setMessage({ tone: "ok", text: "Foto profil dihapus dari seluruh portal" });
    } catch (error) {
      setMessage({ tone: "error", text: error instanceof Error ? error.message : "Foto belum terhapus, coba lagi" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="photo-dialog"
      aria-labelledby={titleId}
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => {
        if (e.target === dialogRef.current) onClose();
      }}
    >
      <div className="photo-dialog-body has-kartu">
        <h2 id={titleId}>Foto & kartu profil</h2>
        <p className="photo-dialog-sub">Tersinkron otomatis ke seluruh portal SSO SMK Tiara Nusa One. Format JPG, PNG, atau WebP.</p>
        <KartuLanyard
          nama={name}
          peran={role}
          situs={"SENTRA"}
          fotoUrl={preview ?? (profile.photoVersion ? `/api/profil/foto?v=${profile.photoVersion}` : null)}
          logoUrl="/branding/logo-tiara-nusa.webp"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          id={`${titleId}-file`}
          onChange={e => {
            void choose(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {message ? (
          <p className={`photo-dialog-msg is-${message.tone}`} role={message.tone === "error" ? "alert" : "status"}>
            {message.text}
          </p>
        ) : null}
        <div className="photo-dialog-actions">
          <button type="button" className="button-secondary" onClick={() => inputRef.current?.click()} disabled={busy}>
            <Camera size={16} weight="regular" aria-hidden="true" />
            Pilih foto
          </button>
          <button type="button" onClick={save} disabled={!blob || busy} aria-busy={busy}>
            {busy ? "Menyimpan" : "Simpan foto"}
          </button>
        </div>
        <div className="photo-dialog-foot">
          {profile.photoVersion ? (
            <button type="button" className="photo-dialog-remove" onClick={remove} disabled={busy}>
              <Trash size={15} weight="regular" aria-hidden="true" />
              Hapus foto
            </button>
          ) : <span />}
          <button type="button" className="photo-dialog-close" onClick={onClose}>
            Tutup
          </button>
        </div>
      </div>
    </dialog>
  );
}
