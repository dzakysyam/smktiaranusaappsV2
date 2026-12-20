"use client";

import * as React from "react";
import { formatJam, formatTanggal, formatTanggalIso, tanggalJakarta } from "@/domain/kalender";
import { LABEL_KATEGORI_TL, LABEL_STATUS_TL, langkahBerikut, statusTerbuka, type StatusTindakLanjut } from "@/domain/tindak-lanjut";
import type { daftarTindakLanjut, detailTindakLanjut } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Daftar = Awaited<ReturnType<typeof daftarTindakLanjut>>;
type Detail = Awaited<ReturnType<typeof detailTindakLanjut>>;

const nada = (s: StatusTindakLanjut) => (s === "SELESAI" ? "sukses" : s === "DIBATALKAN" ? "netral" : s === "PERLU_DITINJAU" ? "peringatan" : "info");
const SUMBER = { BAWAH_AMBANG: "Nilai di bawah kriteria", CATATAN_UJIAN: "Catatan ujian" } as const;

export function HalamanTindakLanjut() {
  const { data, galat, memuat, muatUlang } = useApi<Daftar>("/api/v1/tindak-lanjut");
  const [hanyaTerbuka, setHanyaTerbuka] = React.useState(true);
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  const baris = data.baris.filter((t) => !hanyaTerbuka || statusTerbuka(t.status));
  return (
    <>
      <KepalaHalaman
        judul="Tindak lanjut akademik"
        deskripsi="Remedial, ujian susulan, klarifikasi nilai, dan konsultasi akademik. Setiap perubahan status tercatat di riwayat."
        aksi={
          <label className="flex min-h-11 items-center gap-2 rounded-lg border bg-card px-3 text-sm">
            <input type="checkbox" checked={hanyaTerbuka} onChange={(e) => setHanyaTerbuka(e.target.checked)} className="size-4" />
            Hanya yang masih terbuka
          </label>
        }
      />
      {baris.length === 0 ? (
        <Kosong judul={hanyaTerbuka ? "Tidak ada tindak lanjut terbuka" : "Belum ada tindak lanjut"}>Tindak lanjut dibuat dari halaman Di bawah kriteria atau Catatan ujian.</Kosong>
      ) : (
        <ul className="grid gap-3 grid-cols-1 lg:grid-cols-2">
          {baris.map((t) => (
            <li key={t.id}>
              <a href={`/tindak-lanjut/${t.id}`} className="block h-full rounded-2xl border bg-card p-4 hover:border-zinc-400">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold">{t.siswa}</p>
                    <p className="text-xs text-muted-foreground">{t.kelas} · {t.mapel}</p>
                  </div>
                  <Badge nada={nada(t.status)}>{LABEL_STATUS_TL[t.status]}</Badge>
                </div>
                <p className="mt-2 text-sm">{LABEL_KATEGORI_TL[t.kategori]} <span className="text-muted-foreground">· {SUMBER[t.sumber]}</span></p>
                <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{t.catatan}</p>
                <p className="mt-2 text-xs text-muted-foreground">
                  Penanggung jawab {t.penanggungJawab}
                  {t.rencanaTanggal ? ` · rencana ${formatTanggal(t.rencanaTanggal, { day: "numeric", month: "short" })}` : ""} · diperbarui {formatTanggalIso(t.diperbaruiPada, { day: "numeric", month: "short" })}
                </p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export function HalamanDetailTindakLanjut({ id }: { id: string }) {
  const { data, galat, memuat, muatUlang } = useApi<Detail>(`/api/v1/tindak-lanjut/${encodeURIComponent(id)}`);
  const [ke, setKe] = React.useState<StatusTindakLanjut | "">("");
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [kirim, setKirim] = React.useState(false);
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  const t = data.tindakLanjut;
  const berikut = langkahBerikut(t.status);

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setKirim(true);
    setPesan(null);
    try {
      await panggil(`/api/v1/tindak-lanjut/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify({
          status: ke,
          rencanaTanggal: f.get("rencana") ?? undefined,
          selesaiTanggal: f.get("selesai") ?? undefined,
          hasil: f.get("hasil") ?? undefined,
          catatan: f.get("catatan"),
        }),
      });
      setKe("");
      setPesan({ ok: true, teks: "Status diperbarui." });
      await muatUlang();
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menyimpan." });
    } finally {
      setKirim(false);
    }
  }

  return (
    <>
      <a href="/tindak-lanjut" className="mb-3 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">← Semua tindak lanjut</a>
      <KepalaHalaman judul={`${LABEL_KATEGORI_TL[t.kategori]}: ${data.siswa?.nama ?? "-"}`} deskripsi={`${data.siswa?.kelas ?? "-"} · NIS ${data.siswa?.nis ?? "-"} · ${data.mapel}`}>
        <div className="mt-2"><Badge nada={nada(t.status)}>{LABEL_STATUS_TL[t.status]}</Badge></div>
      </KepalaHalaman>
      <div className="grid gap-5 grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader><CardTitle>Rincian</CardTitle></CardHeader>
          <CardContent>
            <dl className="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">Sumber</dt><dd>{SUMBER[t.sumber]}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Penanggung jawab</dt><dd>{data.penanggungJawab}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Tanggal rencana</dt><dd>{t.rencanaTanggal ? formatTanggal(t.rencanaTanggal) : "–"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Tanggal selesai</dt><dd>{t.selesaiTanggal ? formatTanggal(t.selesaiTanggal) : "–"}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Catatan</dt><dd>{t.catatan}</dd></div>
              <div className="sm:col-span-2"><dt className="text-xs text-muted-foreground">Hasil</dt><dd>{t.hasil ?? "Belum ada hasil tercatat."}</dd></div>
            </dl>
            {data.bolehUbah && berikut.length ? (
              <form onSubmit={simpan} className="mt-5 space-y-3 border-t pt-4">
                <label className="block text-sm font-medium">Ubah status
                  <select value={ke} onChange={(e) => setKe(e.target.value as StatusTindakLanjut)} required className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal">
                    <option value="">Pilih status baru…</option>
                    {berikut.map((s) => <option key={s} value={s}>{LABEL_STATUS_TL[s]}</option>)}
                  </select>
                </label>
                {ke === "DIJADWALKAN" ? (
                  <label className="block text-sm font-medium">Tanggal rencana
                    <input type="date" name="rencana" required defaultValue={t.rencanaTanggal ?? ""} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3" />
                  </label>
                ) : null}
                {ke === "SELESAI" ? (
                  <>
                    <label className="block text-sm font-medium">Hasil
                      <textarea name="hasil" required maxLength={500} rows={3} className="mt-1 block w-full rounded-lg border bg-card px-3 py-2" />
                    </label>
                    <label className="block text-sm font-medium">Tanggal selesai
                      <input type="date" name="selesai" required defaultValue={tanggalJakarta(new Date())} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3" />
                    </label>
                  </>
                ) : null}
                {ke ? (
                  <label className="block text-sm font-medium">Catatan perubahan {ke === "DIBATALKAN" ? "(alasan pembatalan, wajib)" : "(opsional)"}
                    <input name="catatan" required={ke === "DIBATALKAN"} maxLength={300} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal" />
                  </label>
                ) : null}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" disabled={!ke || kirim}>{kirim ? "Menyimpan…" : "Simpan perubahan"}</Button>
                  {pesan ? <p role={pesan.ok ? "status" : "alert"} className={pesan.ok ? "text-sm text-green-700" : "text-sm text-red-700"}>{pesan.teks}</p> : null}
                </div>
              </form>
            ) : !statusTerbuka(t.status) ? (
              <p className="mt-5 border-t pt-4 text-sm text-muted-foreground">Tindak lanjut ini sudah ditutup.</p>
            ) : null}
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Riwayat perubahan</CardTitle></CardHeader>
          <CardContent>
            <ol className="relative space-y-4 border-l pl-4">
              {data.riwayat.map((r) => (
                <li key={r.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] size-2.5 rounded-full bg-zinc-800" aria-hidden="true" />
                  <p className="text-sm font-semibold">{r.statusLama ? `${LABEL_STATUS_TL[r.statusLama]} → ${LABEL_STATUS_TL[r.statusBaru]}` : `Dibuat: ${LABEL_STATUS_TL[r.statusBaru]}`}</p>
                  <p className="text-xs text-muted-foreground">{r.olehNama} · {formatTanggalIso(r.pada, { day: "numeric", month: "short", year: "numeric" })} {formatJam(r.pada)}</p>
                  {r.catatan ? <p className="mt-1 text-sm">{r.catatan}</p> : null}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
