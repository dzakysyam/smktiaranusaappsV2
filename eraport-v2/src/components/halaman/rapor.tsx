"use client";

import * as React from "react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_STATUS_RAPOR, type AksiRapor, type StatusRapor } from "@/domain/rapor";
import type { daftarRaporKelas } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Bilah, KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof daftarRaporKelas>>;
type Kelas = Data["kelas"][number];
type Sesi = { izin: string[] };

const NADA: Record<StatusRapor, "netral" | "info" | "bahaya" | "sukses"> = { DRAF: "netral", DIAJUKAN: "info", PERLU_REVISI: "bahaya", DISETUJUI: "info", TERBIT: "sukses" };
const LABEL_AKSI: Record<AksiRapor, string> = { AJUKAN: "Diajukan ke Kepala Sekolah", MINTA_REVISI: "Diminta revisi", SETUJUI: "Disetujui", TERBITKAN: "Diterbitkan untuk siswa" };

function KartuKelas({ k, wali, kepsek, onSelesai }: { k: Kelas; wali: boolean; kepsek: boolean; onSelesai: () => void }) {
  const [catatan, setCatatan] = React.useState("");
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [kirim, setKirim] = React.useState(false);
  const [buka, setBuka] = React.useState(false);

  async function aksi(a: AksiRapor) {
    setKirim(true);
    setPesan(null);
    try {
      await panggil("/api/v1/rapor", { method: "POST", body: JSON.stringify({ kelasId: k.kelasId, aksi: a, catatan }) });
      setCatatan("");
      setPesan({ ok: true, teks: LABEL_AKSI[a] + "." });
      onSelesai();
    } catch (e) {
      setPesan({ ok: false, teks: e instanceof GalatApi ? e.message : "Gagal." });
    } finally {
      setKirim(false);
    }
  }

  const bisaAjukan = wali && (k.status === "DRAF" || k.status === "PERLU_REVISI");
  const bisaTerbit = wali && k.status === "DISETUJUI";
  const bisaTinjau = kepsek && k.status === "DIAJUKAN";

  return (
    <li className="rounded-2xl border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold">{k.kelas}</h2>
          <p className="text-xs text-muted-foreground">{k.program} · {k.jumlahSiswaAktif} siswa aktif · Wali kelas: {k.wali ?? "belum ditetapkan"}</p>
        </div>
        <Badge nada={NADA[k.status]}>{LABEL_STATUS_RAPOR[k.status]}</Badge>
      </div>
      <div className="mt-3"><Bilah persen={k.kesiapan.persen} label={`Nilai final ${k.kelas}`} /></div>
      <p className="mt-1 text-xs text-muted-foreground">{k.kesiapan.final} dari {k.kesiapan.total} nilai sudah final{k.kesiapan.lengkap ? " · siap diajukan" : ""}</p>
      <button type="button" onClick={() => setBuka((b) => !b)} aria-expanded={buka} className="mt-2 min-h-10 text-sm font-semibold underline underline-offset-4">
        {buka ? "Sembunyikan rincian mapel" : "Rincian per mapel"}
      </button>
      {buka ? (
        <ul className="mt-2 divide-y rounded-xl border text-sm">
          {k.kesiapan.perMapel.map((m) => (
            <li key={m.mapelId} className="grid gap-1 grid-cols-1 px-3 py-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] sm:items-center">
              <span><span className="font-medium">{m.mapel}</span> <span className="text-xs text-muted-foreground">· {m.guru}</span></span>
              <span className="text-xs text-muted-foreground">{m.final} final · {m.draf} draf · {m.kosong} kosong</span>
            </li>
          ))}
        </ul>
      ) : null}

      {bisaAjukan || bisaTerbit || bisaTinjau ? (
        <div className="mt-4 space-y-3 border-t pt-4">
          {bisaTinjau ? (
            <label className="block text-sm font-medium">Catatan untuk wali kelas <span className="font-normal text-muted-foreground">(wajib bila meminta revisi)</span>
              <textarea value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={500} rows={2} className="mt-1 block w-full rounded-lg border bg-card px-3 py-2 font-normal" />
            </label>
          ) : null}
          <div className="flex flex-wrap gap-2">
            {bisaAjukan ? <Button disabled={kirim || !k.kesiapan.lengkap} onClick={() => void aksi("AJUKAN")}>Ajukan ke Kepala Sekolah</Button> : null}
            {bisaTerbit ? <Button disabled={kirim} onClick={() => void aksi("TERBITKAN")}>Terbitkan untuk siswa</Button> : null}
            {bisaTinjau ? (
              <>
                <Button varian="garis" disabled={kirim} onClick={() => void aksi("MINTA_REVISI")}>Minta revisi</Button>
                <Button disabled={kirim} onClick={() => void aksi("SETUJUI")}>Setujui</Button>
              </>
            ) : null}
          </div>
          {bisaAjukan && !k.kesiapan.lengkap ? <p className="text-xs text-muted-foreground">Tombol aktif setelah semua nilai kelas final.</p> : null}
        </div>
      ) : null}
      {pesan ? <p role={pesan.ok ? "status" : "alert"} className={`mt-3 text-sm ${pesan.ok ? "text-green-700" : "text-red-700"}`}>{pesan.teks}</p> : null}

      {k.riwayat.length ? (
        <details className="mt-4 border-t pt-3">
          <summary className="min-h-10 cursor-pointer text-sm font-semibold">Riwayat laporan & feedback ({k.riwayat.length})</summary>
          <ol className="mt-2 space-y-2">
            {k.riwayat.map((f) => (
              <li key={f.id} className="rounded-lg bg-zinc-50 p-3 text-sm">
                <p className="font-medium">{LABEL_AKSI[f.aksi]}</p>
                <p className="text-xs text-muted-foreground">{f.olehNama} · {formatTanggalIso(f.pada)} {formatJam(f.pada)}</p>
                {f.catatan ? <p className="mt-1">{f.catatan}</p> : null}
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </li>
  );
}

export function HalamanRapor() {
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>("/api/v1/rapor", { intervalMs: 15_000 });
  const sesi = useApi<Sesi>("/api/v1/sesi");
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data || !sesi.data) return <Memuat />;
  const wali = sesi.data.izin.includes("rapor:ajukan");
  const kepsek = sesi.data.izin.includes("rapor:tinjau");
  const bisaLeger = sesi.data.izin.includes("leger:lihat");
  const urut = kepsek ? [...data.kelas].sort((a, b) => Number(b.status === "DIAJUKAN") - Number(a.status === "DIAJUKAN")) : data.kelas;
  return (
    <>
      <KepalaHalaman
        judul={kepsek ? "Tinjauan rapor kelas" : "Kesiapan rapor"}
        deskripsi="Alur: guru menetapkan nilai final → wali kelas mengajukan → Kepala Sekolah meminta revisi atau menyetujui → wali kelas menerbitkan untuk siswa."
        aksi={
          bisaLeger ? (
            <a href="/leger" className="inline-flex min-h-10 items-center rounded-lg border bg-card px-3 text-sm font-semibold hover:bg-zinc-100">
              Buka leger & cetak draf
            </a>
          ) : undefined
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
      {urut.length === 0 ? (
        <Kosong
          judul={
            data.alasanKosong === "PERIODE_BELUM_AKTIF"
              ? "Periode aktif belum ditetapkan"
              : "Belum ada kelas terdaftar pada periode ini"
          }
        >
          {data.alasanKosong === "PERIODE_BELUM_AKTIF"
            ? "Tetapkan periode akademik aktif terlebih dahulu untuk memantau kesiapan rapor kelas."
            : "Tambahkan kelas dan sinkronkan data siswa melalui menu Ruang Kelas."}
        </Kosong>
      ) : (
        <ul className="grid gap-4 grid-cols-1 xl:grid-cols-2">
          {urut.map((k) => <KartuKelas key={k.kelasId} k={k} wali={wali} kepsek={kepsek} onSelesai={() => void muatUlang(false)} />)}
        </ul>
      )}
    </>
  );
}
