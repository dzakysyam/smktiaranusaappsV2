"use client";

import * as React from "react";
import type { daftarAmbangMapel } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { KepalaHalaman, Kosong, Memuat, PesanGalat } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof daftarAmbangMapel>>;
type Mapel = Data["mapel"][number];

function Baris({ m, onSelesai }: { m: Mapel; onSelesai: () => void }) {
  const [buka, setBuka] = React.useState(false);
  const [pesan, setPesan] = React.useState<string | null>(null);
  async function simpan(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await panggil("/api/v1/ambang", { method: "POST", body: JSON.stringify({ mapelId: m.id, nilai: Number(String(f.get("nilai")).replace(",", ".")), istilah: f.get("istilah"), sumber: f.get("sumber") }) });
      setBuka(false);
      setPesan(null);
      onSelesai();
    } catch (err) {
      setPesan(err instanceof GalatApi ? err.message : "Gagal menyimpan.");
    }
  }
  return (
    <li className="rounded-2xl border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold">{m.nama}</p>
          <p className="text-xs text-muted-foreground">{m.kelompok} · {m.wajib ? "Wajib" : "Pilihan"}{m.wajibTerkonfirmasi ? "" : " (belum dikonfirmasi)"}</p>
        </div>
        {m.ambang ? <Badge nada="sukses">{m.ambang.istilah} {formatNilai(m.ambang.nilai)}</Badge> : <Badge nada="peringatan">Belum ditetapkan</Badge>}
      </div>
      {m.ambang ? <p className="mt-1 text-xs text-muted-foreground">Dasar: {m.ambang.sumber}</p> : null}
      {buka ? (
        <form onSubmit={simpan} className="mt-3 grid gap-2 sm:grid-cols-[110px_120px_minmax(0,1fr)_auto] sm:items-end">
          <label className="text-xs text-muted-foreground">Istilah
            <select name="istilah" defaultValue={m.ambang?.istilah ?? "KKTP"} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-2 text-sm text-foreground"><option>KKTP</option><option>KKM</option></select>
          </label>
          <label className="text-xs text-muted-foreground">Nilai ambang
            <input name="nilai" required inputMode="decimal" defaultValue={m.ambang ? String(m.ambang.nilai) : ""} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground" />
          </label>
          <label className="text-xs text-muted-foreground">Dasar penetapan (SK / notulen)
            <input name="sumber" required maxLength={200} defaultValue={m.ambang?.sumber ?? ""} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground" />
          </label>
          <div className="flex gap-2"><Button varian="garis" onClick={() => setBuka(false)}>Batal</Button><Button type="submit">Simpan</Button></div>
          {pesan ? <p role="alert" className="text-sm text-red-700 sm:col-span-4">{pesan}</p> : null}
        </form>
      ) : (
        <Button ukuran="sm" varian="garis" className="mt-3 min-h-10" onClick={() => setBuka(true)}>{m.ambang ? "Ubah ambang" : "Tetapkan ambang"}</Button>
      )}
    </li>
  );
}

export function HalamanAmbang() {
  const { data, galat, memuat, muatUlang } = useApi<Data>("/api/v1/ambang");
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  return (
    <>
      <KepalaHalaman judul="Ambang ketuntasan per mapel" deskripsi={`${data.periode?.label ?? ""}. Gunakan istilah yang berlaku di sekolah (KKM atau KKTP). Tidak ada angka global: mapel tanpa ambang tidak dihitung di daftar bawah kriteria.`} />
      {data.mapel.length === 0 ? <Kosong judul="Belum ada mapel yang diajarkan pada periode aktif" /> : (
        <ul className="grid gap-3 grid-cols-1 lg:grid-cols-2">{data.mapel.map((m) => <Baris key={m.id} m={m} onSelesai={() => void muatUlang()} />)}</ul>
      )}
    </>
  );
}
