"use client";

import * as React from "react";
import { formatTanggalIso } from "@/domain/kalender";
import { LABEL_STATUS_TL } from "@/domain/tindak-lanjut";
import type { daftarBawahAmbang } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { KepalaHalaman, Kosong, Memuat, PesanGalat } from "../status";
import { useApi } from "../use-api";
import { DialogTindakLanjut, type SasaranTindakLanjut } from "./dialog-tindak-lanjut";

type Data = Awaited<ReturnType<typeof daftarBawahAmbang>>;
type Baris = Data["baris"][number];

const tgl = (iso: string) => formatTanggalIso(iso, { day: "numeric", month: "short", year: "numeric" });

export function HalamanBawahAmbang({ bolehBuat }: { bolehBuat: boolean }) {
  const { data, galat, memuat, muatUlang } = useApi<Data>("/api/v1/bawah-ambang");
  const [kelas, setKelas] = React.useState("");
  const [mapel, setMapel] = React.useState("");
  const [status, setStatus] = React.useState("");
  const [cari, setCari] = React.useState("");
  const [sasaran, setSasaran] = React.useState<SasaranTindakLanjut | null>(null);

  const baris = React.useMemo(() => {
    const q = cari.trim().toLowerCase();
    return (data?.baris ?? []).filter(
      (b) =>
        (!kelas || b.kelas === kelas) &&
        (!mapel || b.mapel === mapel) &&
        (!status || (status === "BELUM" ? !b.tindakLanjut : b.tindakLanjut?.status === status)) &&
        (!q || b.nama.toLowerCase().includes(q) || b.nis.toLowerCase().includes(q)),
    );
  }, [data, kelas, mapel, status, cari]);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;

  const opsiKelas = [...new Set(data.baris.map((b) => b.kelas))];
  const opsiMapel = [...new Set(data.baris.map((b) => b.mapel))];
  const istilah = data.istilah.length ? data.istilah.join("/") : "kriteria";
  const aksi = (b: Baris) =>
    b.tindakLanjut ? (
      <a href={`/tindak-lanjut/${b.tindakLanjut.id}`} className="inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold">Lihat tindak lanjut</a>
    ) : bolehBuat ? (
      <Button ukuran="sm" varian="garis" className="min-h-10" onClick={() => setSasaran({ sumber: "BAWAH_AMBANG", siswaId: b.siswaId, mapelId: b.mapelId, ringkas: `${b.nama} · ${b.mapel} · nilai ${formatNilai(b.nilai)} (${b.istilah} ${formatNilai(b.ambang)})`, kategoriAwal: "REMEDIAL" })}>
        Catat tindak lanjut
      </Button>
    ) : (
      <span className="text-xs text-muted-foreground">Belum ada</span>
    );

  return (
    <>
      <KepalaHalaman
        judul={`Siswa di bawah ${istilah}`}
        deskripsi={`${data.periode?.label ?? ""}. Dibandingkan dengan ambang resmi per mapel; hanya nilai akhir final. Mapel tanpa ambang tidak dihitung.`}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        <Badge nada={data.jumlahSiswa ? "bahaya" : "sukses"}>{data.jumlahSiswa} siswa</Badge>
        <Badge>{data.baris.length} nilai mapel</Badge>
      </div>
      <fieldset className="mb-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <legend className="sr-only">Saring data</legend>
        <label className="text-xs text-muted-foreground">Cari nama atau NIS
          <input type="search" value={cari} onChange={(e) => setCari(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground" />
        </label>
        <label className="text-xs text-muted-foreground">Kelas
          <select value={kelas} onChange={(e) => setKelas(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground">
            <option value="">Semua kelas</option>
            {opsiKelas.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">Mapel
          <select value={mapel} onChange={(e) => setMapel(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground">
            <option value="">Semua mapel</option>
            {opsiMapel.map((k) => <option key={k}>{k}</option>)}
          </select>
        </label>
        <label className="text-xs text-muted-foreground">Status tindak lanjut
          <select value={status} onChange={(e) => setStatus(e.target.value)} className="mt-1 block min-h-11 w-full rounded-lg border bg-card px-3 text-sm text-foreground">
            <option value="">Semua</option>
            <option value="BELUM">Belum ada tindak lanjut</option>
            {Object.entries(LABEL_STATUS_TL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      </fieldset>

      {baris.length === 0 ? (
        <Kosong judul={data.baris.length ? "Tidak ada data yang cocok dengan saringan" : "Tidak ada siswa di bawah kriteria"}>
          {data.baris.length ? "Ubah atau kosongkan saringan." : "Semua nilai final di cakupan Anda memenuhi ambang, atau ambang belum ditetapkan."}
        </Kosong>
      ) : (
        <>
          <div className="hidden relative overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full min-w-[860px] text-sm">
              <caption className="sr-only">Daftar siswa dengan nilai di bawah kriteria ketuntasan</caption>
              <thead>
                <tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground">
                  <th scope="col" className="px-4 py-3 font-medium">Siswa</th>
                  <th scope="col" className="px-3 py-3 font-medium">Kelas / program</th>
                  <th scope="col" className="px-3 py-3 font-medium">Mapel / komponen</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Nilai</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium">Ambang</th>
                  <th scope="col" className="px-3 py-3 font-medium">Tindak lanjut</th>
                  <th scope="col" className="px-4 py-3 font-medium"><span className="sr-only">Aksi</span></th>
                </tr>
              </thead>
              <tbody>
                {baris.map((b) => (
                  <tr key={`${b.siswaId}-${b.mapelId}`} className="border-b last:border-0 align-top">
                    <td className="px-4 py-3"><p className="font-semibold whitespace-nowrap">{b.nama}</p><p className="text-xs text-muted-foreground">NIS {b.nis}</p></td>
                    <td className="px-3 py-3"><p>{b.kelas}</p><p className="text-xs text-muted-foreground">{b.program}</p></td>
                    <td className="px-3 py-3"><p>{b.mapel}</p><p className="text-xs text-muted-foreground">{b.komponen}{b.guru ? ` · ${b.guru}` : ""}</p></td>
                    <td className="px-3 py-3 text-right font-semibold tabular-nums text-red-700">{formatNilai(b.nilai)}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{b.istilah} {formatNilai(b.ambang)}</td>
                    <td className="px-3 py-3">
                      {b.tindakLanjut ? (
                        <>
                          <Badge>{LABEL_STATUS_TL[b.tindakLanjut.status]}</Badge>
                          <p className="mt-1 text-xs text-muted-foreground">{b.tindakLanjut.penanggungJawab ?? "-"} · {tgl(b.tindakLanjut.diperbaruiPada)}</p>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Belum ada · nilai {tgl(b.diperbaruiPada)}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">{aksi(b)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-3 md:hidden" aria-label="Daftar siswa di bawah kriteria">
            {baris.map((b) => (
              <li key={`${b.siswaId}-${b.mapelId}`} className="rounded-2xl border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold">{b.nama}</p>
                    <p className="text-xs text-muted-foreground">NIS {b.nis} · {b.kelas}</p>
                  </div>
                  <p className="shrink-0 text-right"><span className="block text-lg font-semibold tabular-nums text-red-700">{formatNilai(b.nilai)}</span><span className="text-xs text-muted-foreground">{b.istilah} {formatNilai(b.ambang)}</span></p>
                </div>
                <p className="mt-2 text-sm">{b.mapel} <span className="text-muted-foreground">· {b.komponen}</span></p>
                <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                  <dt className="text-muted-foreground">Program</dt><dd>{b.program}</dd>
                  <dt className="text-muted-foreground">Guru</dt><dd>{b.guru ?? "-"}</dd>
                  <dt className="text-muted-foreground">Tindak lanjut</dt>
                  <dd>{b.tindakLanjut ? `${LABEL_STATUS_TL[b.tindakLanjut.status]} · ${b.tindakLanjut.penanggungJawab ?? "-"} · ${tgl(b.tindakLanjut.diperbaruiPada)}` : "Belum ada"}</dd>
                </dl>
                <div className="mt-3">{aksi(b)}</div>
              </li>
            ))}
          </ul>
        </>
      )}
      <DialogTindakLanjut
        sasaran={sasaran}
        onTutup={() => setSasaran(null)}
        onSelesai={() => {
          setSasaran(null);
          void muatUlang();
        }}
      />
    </>
  );
}
