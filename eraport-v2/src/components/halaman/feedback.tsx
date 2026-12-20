"use client";

import * as React from "react";
import {
  KATEGORI_FEEDBACK,
  LABEL_KATEGORI_FEEDBACK,
  LABEL_STATUS_FEEDBACK,
  STATUS_FEEDBACK,
  type KategoriFeedback,
  type StatusFeedback,
} from "@/domain/feedback";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import type { daftarFeedback } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof daftarFeedback>>;
type Utas = Data["utas"][number];
type Sesi = { peran: string; izin: string[] };

const NADA: Record<StatusFeedback, "netral" | "info" | "peringatan" | "sukses"> = {
  BARU: "info",
  DIBALAS: "netral",
  PERLU_TINDAK_LANJUT: "peringatan",
  SELESAI: "sukses",
};

function KartuUtas({ u, isKepsek, onUbah }: { u: Utas; isKepsek: boolean; onUbah: () => void }) {
  const [balas, setBalas] = React.useState("");
  const [statusBaru, setStatusBaru] = React.useState<StatusFeedback>(u.status);
  const [kirim, setKirim] = React.useState(false);
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);

  React.useEffect(() => {
    setStatusBaru(u.status);
  }, [u.status]);

  async function kirimPembaruan(e: React.FormEvent) {
    e.preventDefault();
    setKirim(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/feedback/${u.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          isi: balas.trim() || undefined,
          status: isKepsek && statusBaru !== u.status ? statusBaru : undefined,
        }),
      });
      setBalas("");
      setPesan({ ok: true, teks: "Feedback diperbarui." });
      onUbah();
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal memperbarui feedback." });
    } finally {
      setKirim(false);
    }
  }

  return (
    <li className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted-foreground">
            {LABEL_KATEGORI_FEEDBACK[u.kategori]}
            {u.kelasNama ? ` · ${u.kelasNama}` : ""}
            {u.mapelNama ? ` · ${u.mapelNama}` : ""}
          </p>
          <h2 className="text-base font-semibold">{u.subjek}</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Dari {u.pengirimNama} ({u.pengirimPeran === "KEPALA_SEKOLAH" ? "Kepala Sekolah" : "Guru/Wali"})
            {u.penerimaGuruNama ? ` -> ${u.penerimaGuruNama}` : u.penerimaPeran === "KEPALA_SEKOLAH" ? " -> Kepala Sekolah" : ""}
            {" · "}
            {formatTanggalIso(u.diperbaruiPada)} {formatJam(u.diperbaruiPada)}
          </p>
        </div>
        <Badge nada={NADA[u.status]}>{LABEL_STATUS_FEEDBACK[u.status]}</Badge>
      </div>

      <ol className="mt-4 space-y-2.5 border-t pt-3">
        {u.balasan.map((b) => (
          <li key={b.id} className={`rounded-xl p-3 text-sm ${b.olehPeran === "KEPALA_SEKOLAH" ? "border border-blue-100 bg-blue-50/60" : "bg-zinc-50"}`}>
            <p className="text-xs font-semibold">
              {b.olehNama}{" "}
              <span className="font-normal text-muted-foreground">
                · {b.olehPeran === "KEPALA_SEKOLAH" ? "Kepala Sekolah" : "Guru/Wali"} · {formatTanggalIso(b.pada)} {formatJam(b.pada)}
              </span>
            </p>
            <p className="mt-1 whitespace-pre-wrap">{b.isi}</p>
          </li>
        ))}
      </ol>

      {u.status !== "SELESAI" || isKepsek ? (
        <form onSubmit={(e) => void kirimPembaruan(e)} className="mt-4 space-y-3 border-t pt-3">
          <label className="block text-xs font-medium text-muted-foreground">
            Balasan
            <textarea
              value={balas}
              onChange={(e) => setBalas(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder="Tulis balasan atau arahan…"
              className="mt-1 block w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {isKepsek ? (
              <label className="flex items-center gap-2 text-xs text-muted-foreground">
                Status
                <select
                  value={statusBaru}
                  onChange={(e) => setStatusBaru(e.target.value as StatusFeedback)}
                  className="min-h-10 rounded-lg border bg-card px-2.5 text-sm text-foreground"
                >
                  {STATUS_FEEDBACK.map((s) => (
                    <option key={s} value={s}>{LABEL_STATUS_FEEDBACK[s]}</option>
                  ))}
                </select>
              </label>
            ) : null}
            <Button type="submit" disabled={kirim || (!balas.trim() && (!isKepsek || statusBaru === u.status))}>
              {kirim ? "Menyimpan…" : "Kirim pembaruan"}
            </Button>
          </div>
          {pesan ? <p role={pesan.ok ? "status" : "alert"} className={`text-sm ${pesan.ok ? "text-green-700" : "text-red-700"}`}>{pesan.teks}</p> : null}
        </form>
      ) : null}

      {u.riwayat.length ? (
        <details className="mt-3 border-t pt-2.5">
          <summary className="min-h-9 cursor-pointer text-xs font-semibold text-muted-foreground">Riwayat status ({u.riwayat.length})</summary>
          <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
            {u.riwayat.map((r) => (
              <li key={r.id}>
                {formatTanggalIso(r.pada)} {formatJam(r.pada)} · {r.olehNama} ·{" "}
                {r.statusLama ? `${LABEL_STATUS_FEEDBACK[r.statusLama]} -> ` : ""}
                <span className="font-semibold text-foreground">{LABEL_STATUS_FEEDBACK[r.statusBaru]}</span>
                {r.catatan ? ` (${r.catatan})` : ""}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </li>
  );
}

export function HalamanFeedback() {
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>("/api/v1/feedback", { intervalMs: 15_000 });
  const sesi = useApi<Sesi>("/api/v1/sesi");

  const [kategori, setKategori] = React.useState<KategoriFeedback>("PROSES_RAPOR");
  const [subjek, setSubjek] = React.useState("");
  const [isi, setIsi] = React.useState("");
  const [kelasId, setKelasId] = React.useState("");
  const [mapelId, setMapelId] = React.useState("");
  const [penerimaGuruId, setPenerimaGuruId] = React.useState("");
  const [kirim, setKirim] = React.useState(false);
  const [pesanForm, setPesanForm] = React.useState<{ ok: boolean; teks: string } | null>(null);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data || !sesi.data) return <Memuat />;

  const isKepsek = sesi.data.peran === "KEPALA_SEKOLAH";

  async function kirimBaru(e: React.FormEvent) {
    e.preventDefault();
    setKirim(true);
    setPesanForm(null);
    try {
      await panggil("/api/v1/feedback", {
        method: "POST",
        body: JSON.stringify({
          kategori,
          subjek,
          isi,
          kelasId: kelasId || null,
          mapelId: mapelId || null,
          penerimaGuruId: isKepsek ? penerimaGuruId || null : null,
        }),
      });
      setSubjek("");
      setIsi("");
      setKelasId("");
      setMapelId("");
      setPenerimaGuruId("");
      setPesanForm({ ok: true, teks: "Feedback terkirim." });
      await muatUlang(false);
    } catch (err) {
      setPesanForm({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal mengirim feedback." });
    } finally {
      setKirim(false);
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Feedback Guru & Kepala Sekolah"
        deskripsi={
          data.periode
            ? `${data.periode.label} · Komunikasi internal tercatat dua arah. Tidak dikirim ke kanal luar aplikasi.`
            : "Komunikasi internal tercatat dua arah."
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

      {!data.periode ? (
        <Kosong judul="Periode aktif belum ditetapkan" />
      ) : (
        <div className="space-y-6">
          <section aria-labelledby="judul-fb-baru" className="rounded-2xl border bg-card p-4 sm:p-5">
            <h2 id="judul-fb-baru" className="text-base font-semibold">
              {isKepsek ? "Kirim arahan atau feedback ke guru/wali kelas" : "Kirim feedback ke Kepala Sekolah"}
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Catatan: Akses masuk Kepala Sekolah tetap terkunci sampai CR-003 disahkan sekolah.
            </p>
            <form onSubmit={(e) => void kirimBaru(e)} className="mt-4 grid gap-3 sm:grid-cols-2">
              <label className="text-xs font-medium text-muted-foreground">
                Kategori
                <select
                  value={kategori}
                  onChange={(e) => setKategori(e.target.value as KategoriFeedback)}
                  className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                >
                  {KATEGORI_FEEDBACK.map((k) => (
                    <option key={k} value={k}>{LABEL_KATEGORI_FEEDBACK[k]}</option>
                  ))}
                </select>
              </label>

              {isKepsek ? (
                <label className="text-xs font-medium text-muted-foreground">
                  Penerima (guru / wali kelas)
                  <select
                    required
                    value={penerimaGuruId}
                    onChange={(e) => setPenerimaGuruId(e.target.value)}
                    className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  >
                    <option value="">Pilih penerima…</option>
                    {data.pilihanGuru.map((g) => (
                      <option key={g.id} value={g.id}>{g.label}</option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="text-xs font-medium text-muted-foreground">
                  Kelas terkait (opsional)
                  <select
                    value={kelasId}
                    onChange={(e) => setKelasId(e.target.value)}
                    className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                  >
                    <option value="">Semua / umum</option>
                    {data.pilihanKelas.map((k) => (
                      <option key={k.id} value={k.id}>{k.label}</option>
                    ))}
                  </select>
                </label>
              )}

              <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
                Subjek
                <input
                  required
                  minLength={4}
                  maxLength={140}
                  value={subjek}
                  onChange={(e) => setSubjek(e.target.value)}
                  placeholder="Contoh: Kendala input nilai akhir kelas XI"
                  className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground"
                />
              </label>

              <label className="text-xs font-medium text-muted-foreground sm:col-span-2">
                Isi pesan
                <textarea
                  required
                  minLength={5}
                  maxLength={2000}
                  rows={3}
                  value={isi}
                  onChange={(e) => setIsi(e.target.value)}
                  placeholder="Jelaskan pertanyaan, kendala, atau permintaan arahan secara ringkas…"
                  className="mt-1 block w-full rounded-lg border bg-card px-3 py-2 text-sm text-foreground"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Button type="submit" disabled={kirim}>
                  {kirim ? "Mengirim…" : "Kirim feedback"}
                </Button>
                {pesanForm ? (
                  <p role={pesanForm.ok ? "status" : "alert"} className={`text-sm ${pesanForm.ok ? "text-green-700" : "text-red-700"}`}>
                    {pesanForm.teks}
                  </p>
                ) : null}
              </div>
            </form>
          </section>

          <section aria-labelledby="judul-fb-daftar">
            <h2 id="judul-fb-daftar" className="mb-3 text-base font-semibold">Utas feedback ({data.utas.length})</h2>
            {data.utas.length === 0 ? (
              <Kosong judul="Belum ada feedback tercatat pada periode ini" />
            ) : (
              <ul className="space-y-4">
                {data.utas.map((u) => (
                  <KartuUtas key={u.id} u={u} isKepsek={isKepsek} onUbah={() => void muatUlang(false)} />
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </>
  );
}
