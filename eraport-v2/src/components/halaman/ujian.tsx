"use client";

import * as React from "react";
import { formatTanggal } from "@/domain/kalender";
import { LABEL_STATUS_TL } from "@/domain/tindak-lanjut";
import { bolehUbahCatatan, LABEL_CATATAN_UJIAN, type StatusCatatanUjian } from "@/domain/ujian";
import type { daftarCatatanUjian } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";
import { DialogTindakLanjut, type SasaranTindakLanjut } from "./dialog-tindak-lanjut";

type Data = Awaited<ReturnType<typeof daftarCatatanUjian>>;
type Baris = Data["baris"][number];

const NADA: Record<StatusCatatanUjian, "bahaya" | "peringatan" | "info" | "sukses"> = {
  TIDAK_IKUT: "bahaya",
  BELUM_DIVERIFIKASI: "peringatan",
  SUSULAN_DIJADWALKAN: "info",
  SUSULAN_SELESAI: "sukses",
};
const URUT: StatusCatatanUjian[] = ["BELUM_DIVERIFIKASI", "TIDAK_IKUT", "SUSULAN_DIJADWALKAN", "SUSULAN_SELESAI"];

function FormCatat({ data, onSelesai }: { data: Data; onSelesai: () => void }) {
  const [ujianId, setUjianId] = React.useState(data.pesertaDapatDicatat[0]?.ujianId ?? "");
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [kirim, setKirim] = React.useState(false);
  const peserta = data.pesertaDapatDicatat.find((p) => p.ujianId === ujianId)?.siswa ?? [];
  if (data.pesertaDapatDicatat.length === 0) return null;

  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setKirim(true);
    setPesan(null);
    try {
      await panggil("/api/v1/ujian", { method: "POST", body: JSON.stringify({ ujianId, siswaId: f.get("siswa"), status: f.get("status"), alasan: f.get("alasan") }) });
      setPesan({ ok: true, teks: "Catatan ujian tersimpan." });
      (e.target as HTMLFormElement).reset();
      onSelesai();
    } catch (err) {
      setPesan({ ok: false, teks: err instanceof GalatApi ? err.message : "Gagal menyimpan." });
    } finally {
      setKirim(false);
    }
  }

  return (
    <Card className="mb-5">
      <CardHeader><CardTitle>Catat siswa yang tidak mengikuti ujian</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={simpan} className="grid gap-3 grid-cols-1 md:grid-cols-2 xl:grid-cols-4">
          <label className="text-sm font-medium">Ujian
            <select value={ujianId} onChange={(e) => setUjianId(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal">
              {data.pesertaDapatDicatat.map((p) => {
                const u = data.ujian.find((x) => x.id === p.ujianId);
                return <option key={p.ujianId} value={p.ujianId}>{u ? `${u.mapel} · ${u.nama}` : p.ujianId}</option>;
              })}
            </select>
          </label>
          <label className="text-sm font-medium">Siswa
            <select name="siswa" required className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal">
              {peserta.map((s) => <option key={s.id} value={s.id}>{s.kelas} · {s.nama}</option>)}
            </select>
          </label>
          <label className="text-sm font-medium">Status
            <select name="status" defaultValue="TIDAK_IKUT" className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal">
              <option value="TIDAK_IKUT">{LABEL_CATATAN_UJIAN.TIDAK_IKUT}</option>
              <option value="BELUM_DIVERIFIKASI">{LABEL_CATATAN_UJIAN.BELUM_DIVERIFIKASI}</option>
            </select>
          </label>
          <label className="text-sm font-medium">Alasan <span className="font-normal text-muted-foreground">(hanya bila memang tercatat)</span>
            <input name="alasan" maxLength={300} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 font-normal" />
          </label>
          <div className="flex flex-wrap items-center gap-3 md:col-span-2 xl:col-span-4">
            <Button type="submit" disabled={kirim || peserta.length === 0}>{kirim ? "Menyimpan…" : "Simpan catatan"}</Button>
            {pesan ? <p role={pesan.ok ? "status" : "alert"} className={pesan.ok ? "text-sm text-green-700" : "text-sm text-red-700"}>{pesan.teks}</p> : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function UbahStatus({ b, onSelesai }: { b: Baris; onSelesai: () => void }) {
  const berikut = URUT.filter((s) => s !== b.status && bolehUbahCatatan(b.status, s));
  const [galat, setGalat] = React.useState<string | null>(null);
  if (!b.bolehUbah || berikut.length === 0) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={`st-${b.id}`}>Ubah status catatan {b.nama}</label>
      <select
        id={`st-${b.id}`}
        defaultValue=""
        onChange={async (e) => {
          const ke = e.target.value;
          if (!ke) return;
          try {
            await panggil("/api/v1/ujian", { method: "POST", body: JSON.stringify({ ujianId: b.ujianId, siswaId: b.siswaId, status: ke }) });
            onSelesai();
          } catch (err) {
            setGalat(err instanceof GalatApi ? err.message : "Gagal");
            e.target.value = "";
          }
        }}
        className="min-h-10 rounded-lg border bg-card px-2 text-sm"
      >
        <option value="">Ubah status…</option>
        {berikut.map((s) => <option key={s} value={s}>{LABEL_CATATAN_UJIAN[s]}</option>)}
      </select>
      {galat ? <span role="alert" className="text-xs text-red-700">{galat}</span> : null}
    </div>
  );
}

export function HalamanUjian({ bolehBuatTl }: { bolehBuatTl: boolean }) {
  const { data, galat, memuat, muatUlang } = useApi<Data>("/api/v1/ujian");
  const [filter, setFilter] = React.useState<StatusCatatanUjian | "">("");
  const [sasaran, setSasaran] = React.useState<SasaranTindakLanjut | null>(null);
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  const baris = data.baris.filter((b) => !filter || b.status === filter);

  const aksiTl = (b: Baris) =>
    b.tindakLanjut ? (
      <a href={`/tindak-lanjut/${b.tindakLanjut.id}`} className="text-sm font-semibold underline underline-offset-4">{LABEL_STATUS_TL[b.tindakLanjut.status]}</a>
    ) : bolehBuatTl && b.status !== "SUSULAN_SELESAI" ? (
      <Button ukuran="sm" varian="garis" className="min-h-10" onClick={() => setSasaran({ sumber: "CATATAN_UJIAN", siswaId: b.siswaId, mapelId: b.mapelId, ujianId: b.ujianId, ringkas: `${b.nama} · ${b.mapel} · ${b.ujian}`, kategoriAwal: "UJIAN_SUSULAN" })}>
        Catat tindak lanjut
      </Button>
    ) : (
      <span className="text-xs text-muted-foreground">Belum ada</span>
    );

  return (
    <>
      <KepalaHalaman
        judul="Catatan ujian"
        deskripsi="Khusus ketidakhadiran pada ujian yang dicatat guru pengampu. Nilai yang masih kosong tidak dianggap tidak ikut ujian; statusnya tetap 'belum ada nilai' di lembar nilai."
      />
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Saring status catatan">
        <Button ukuran="sm" varian={filter === "" ? "utama" : "garis"} onClick={() => setFilter("")} aria-pressed={filter === ""}>Semua ({data.baris.length})</Button>
        {URUT.map((s) => (
          <Button key={s} ukuran="sm" varian={filter === s ? "utama" : "garis"} onClick={() => setFilter(s)} aria-pressed={filter === s}>
            {LABEL_CATATAN_UJIAN[s]} ({data.ringkasan[s]})
          </Button>
        ))}
      </div>
      <FormCatat data={data} onSelesai={() => void muatUlang()} />
      {baris.length === 0 ? (
        <Kosong judul="Belum ada catatan ujian">Catatan hanya muncul bila guru pengampu mencatat ketidakhadiran pada ujian.</Kosong>
      ) : (
        <>
          <div className="hidden relative overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full min-w-[860px] text-sm">
              <caption className="sr-only">Catatan siswa yang tidak mengikuti ujian</caption>
              <thead>
                <tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Siswa</th>
                  <th scope="col" className="px-3 py-3 font-medium">Ujian / mapel</th>
                  <th scope="col" className="px-3 py-3 font-medium">Tanggal</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 font-medium">Alasan tercatat</th>
                  <th scope="col" className="px-4 py-3 font-medium">Tindak lanjut</th>
                </tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={b.id} className="border-b align-top last:border-0">
                    <td className="px-4 py-3"><p className="font-semibold">{b.nama}</p><p className="text-xs text-muted-foreground">{b.kelas} · NIS {b.nis}</p></td>
                    <td className="px-3 py-3"><p>{b.ujian}</p><p className="text-xs text-muted-foreground">{b.mapel}</p></td>
                    <td className="px-3 py-3 whitespace-nowrap">{formatTanggal(b.tanggal, { day: "numeric", month: "short", year: "numeric" })}</td>
                    <td className="px-3 py-3"><Badge nada={NADA[b.status]}>{LABEL_CATATAN_UJIAN[b.status]}</Badge><p className="mt-1 text-xs text-muted-foreground">oleh {b.dicatatOleh}</p><div className="mt-2"><UbahStatus b={b} onSelesai={() => void muatUlang()} /></div></td>
                    <td className="px-3 py-3">{b.alasan ?? <span className="text-xs text-muted-foreground">Tidak dicatat</span>}</td>
                    <td className="px-4 py-3">{aksiTl(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden" aria-label="Catatan ujian">
            {baris.map((b) => (
              <li key={b.id} className="rounded-2xl border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0"><p className="font-semibold">{b.nama}</p><p className="text-xs text-muted-foreground">{b.kelas} · NIS {b.nis}</p></div>
                  <Badge nada={NADA[b.status]}>{LABEL_CATATAN_UJIAN[b.status]}</Badge>
                </div>
                <p className="mt-2 text-sm">{b.ujian} <span className="text-muted-foreground">· {b.mapel}</span></p>
                <p className="text-xs text-muted-foreground">{formatTanggal(b.tanggal)} · dicatat {b.dicatatOleh}</p>
                <p className="mt-2 text-sm">{b.alasan ?? <span className="text-xs text-muted-foreground">Alasan tidak dicatat</span>}</p>
                <div className="mt-3 flex flex-wrap items-center gap-3"><UbahStatus b={b} onSelesai={() => void muatUlang()} />{aksiTl(b)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      <DialogTindakLanjut sasaran={sasaran} onTutup={() => setSasaran(null)} onSelesai={() => { setSasaran(null); void muatUlang(); }} />
    </>
  );
}
