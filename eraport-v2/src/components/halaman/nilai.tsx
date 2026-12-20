"use client";

import * as React from "react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_KETUNTASAN, type StatusKetuntasan } from "@/domain/nilai";
import type { lembarNilai, ringkasanDasbor } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Lembar = Awaited<ReturnType<typeof lembarNilai>>;
type Ringkasan = Extract<Awaited<ReturnType<typeof ringkasanDasbor>>, { mengajar: unknown }>;

const NADA: Record<StatusKetuntasan, "bahaya" | "sukses" | "netral" | "peringatan"> = {
  DI_BAWAH: "bahaya",
  TUNTAS: "sukses",
  BELUM_ADA_NILAI: "netral",
  NILAI_BELUM_FINAL: "peringatan",
  AMBANG_BELUM_DITETAPKAN: "netral",
};

function bacaAngka(v: string): number | null | "galat" {
  const t = v.trim().replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? n : "galat";
}

function Lembar({ mapel, kelas }: { mapel: string; kelas: string }) {
  const { data, galat, memuat, muatUlang } = useApi<Lembar>(`/api/v1/nilai?mapel=${encodeURIComponent(mapel)}&kelas=${encodeURIComponent(kelas)}`);
  const [isian, setIsian] = React.useState<Record<string, string>>({});
  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [kirim, setKirim] = React.useState(false);

  React.useEffect(() => {
    if (!data) return;
    setIsian(Object.fromEntries(data.baris.map((b) => [b.siswaId, b.nilaiAkhir === null ? "" : String(b.nilaiAkhir).replace(".", ",")])));
  }, [data]);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  const salah = data.baris.filter((b) => bacaAngka(isian[b.siswaId] ?? "") === "galat").map((b) => b.siswaId);
  const kosong = data.baris.filter((b) => bacaAngka(isian[b.siswaId] ?? "") === null).length;

  async function simpan(status: "DRAF" | "FINAL") {
    if (salah.length) return setPesan({ ok: false, teks: "Perbaiki nilai yang ditandai (angka 0–100)." });
    if (status === "FINAL" && kosong) return setPesan({ ok: false, teks: `${kosong} siswa belum diisi. Nilai kosong tidak bisa ditetapkan final.` });
    setKirim(true);
    setPesan(null);
    try {
      const entri = data!.baris.map((b) => ({ siswaId: b.siswaId, nilaiAkhir: bacaAngka(isian[b.siswaId] ?? "") as number | null }));
      const r = await panggil<{ berubah: number }>("/api/v1/nilai", { method: "POST", body: JSON.stringify({ mapelId: mapel, kelasId: kelas, status, entri }) });
      setPesan({ ok: true, teks: r.berubah ? `${r.berubah} nilai ${status === "FINAL" ? "ditetapkan final" : "disimpan sebagai draf"}. Klasemen ikut diperbarui.` : "Tidak ada perubahan." });
      await muatUlang();
    } catch (e) {
      setPesan({ ok: false, teks: e instanceof GalatApi ? e.message : "Gagal menyimpan." });
    } finally {
      setKirim(false);
    }
  }

  const input = (b: Lembar["baris"][number]) => (
    <input
      inputMode="decimal"
      aria-label={`Nilai akhir ${b.nama}`}
      aria-invalid={salah.includes(b.siswaId)}
      disabled={data.terkunci}
      value={isian[b.siswaId] ?? ""}
      onChange={(e) => setIsian((s) => ({ ...s, [b.siswaId]: e.target.value }))}
      className="min-h-11 w-24 rounded-lg border bg-card px-3 text-right tabular-nums aria-[invalid=true]:border-red-500 aria-[invalid=true]:bg-red-50 disabled:bg-zinc-100"
    />
  );

  return (
    <>
      <KepalaHalaman
        judul={`${data.mapel} · ${data.kelas}`}
        deskripsi={`${data.periode.label}. Ambang: ${data.ambang ? `${data.ambang.istilah} ${formatNilai(data.ambang.nilai)}` : "belum ditetapkan sekolah"}.`}
        aksi={
          data.terkunci ? <Badge nada="info">Terkunci: rapor kelas sudah diajukan</Badge> : (
            <>
              <Button varian="garis" disabled={kirim} onClick={() => void simpan("DRAF")}>Simpan draf</Button>
              <Button disabled={kirim} onClick={() => void simpan("FINAL")}>Tetapkan final</Button>
            </>
          )
        }
      />
      {pesan ? <p role={pesan.ok ? "status" : "alert"} className={`mb-4 rounded-lg border px-3 py-2 text-sm ${pesan.ok ? "border-green-200 bg-green-50 text-green-900" : "border-red-200 bg-red-50 text-red-900"}`}>{pesan.teks}</p> : null}
      <p className="mb-3 text-xs text-muted-foreground">Gunakan koma atau titik untuk desimal; nilai disimpan dua desimal. Kosongkan bila belum ada nilai. Kosong tidak berarti tidak ikut ujian.</p>
      {data.baris.length === 0 ? <Kosong judul="Belum ada siswa aktif di kelas ini" /> : (
        <>
          <div className="hidden relative overflow-x-auto rounded-2xl border bg-card md:block">
            <table className="w-full min-w-[640px] text-sm">
              <caption className="sr-only">Lembar nilai {data.mapel} {data.kelas}</caption>
              <thead><tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground"><th scope="col" className="px-4 py-3 font-medium">Siswa</th><th scope="col" className="px-3 py-3 font-medium">Nilai akhir</th><th scope="col" className="px-3 py-3 font-medium">Status tersimpan</th><th scope="col" className="px-4 py-3 font-medium">Ketuntasan</th></tr></thead>
              <tbody>
                {data.baris.map((b) => (
                  <tr key={b.siswaId} className="border-b last:border-0">
                    <td className="px-4 py-2"><p className="font-semibold">{b.nama}</p><p className="text-xs text-muted-foreground">NIS {b.nis}</p></td>
                    <td className="px-3 py-2">{input(b)}</td>
                    <td className="px-3 py-2">{b.status ? <Badge nada={b.status === "FINAL" ? "sukses" : "peringatan"}>{b.status === "FINAL" ? "Final" : "Draf"}</Badge> : <span className="text-xs text-muted-foreground">Belum ada</span>}</td>
                    <td className="px-4 py-2"><Badge nada={NADA[b.ketuntasan]}>{LABEL_KETUNTASAN[b.ketuntasan]}</Badge></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="space-y-2 md:hidden" aria-label="Lembar nilai">
            {data.baris.map((b) => (
              <li key={b.siswaId} className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold">{b.nama}</p>
                  <p className="text-xs text-muted-foreground">NIS {b.nis} · {b.status === "FINAL" ? "Final" : b.status === "DRAF" ? "Draf" : "Belum ada"}</p>
                  <Badge nada={NADA[b.ketuntasan]} className="mt-1">{LABEL_KETUNTASAN[b.ketuntasan]}</Badge>
                </div>
                {input(b)}
              </li>
            ))}
          </ul>
        </>
      )}
      <Card className="mt-5">
        <CardHeader><CardTitle>Riwayat perubahan nilai</CardTitle></CardHeader>
        <CardContent>
          {data.riwayat.length === 0 ? <p className="text-sm text-muted-foreground">Belum ada perubahan di eRapor v2.</p> : (
            <ul className="divide-y text-sm">
              {data.riwayat.map((r) => (
                <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span><span className="font-medium">{r.nama}</span>: {formatNilai(r.nilaiLama)} → {formatNilai(r.nilaiBaru)} ({r.statusBaru === "FINAL" ? "final" : "draf"})</span>
                  <span className="text-xs text-muted-foreground">{r.olehNama} · {formatTanggalIso(r.pada)} {formatJam(r.pada)}</span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </>
  );
}

export function HalamanNilai({ mapel, kelas }: { mapel?: string; kelas?: string }) {
  const { data, galat, memuat } = useApi<Ringkasan>(mapel && kelas ? null : "/api/v1/ringkasan");
  if (mapel && kelas) return <><a href="/nilai" className="mb-3 inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">← Pilih mapel lain</a><Lembar mapel={mapel} kelas={kelas} /></>;
  if (galat) return <PesanGalat galat={galat} />;
  if (memuat || !data) return <Memuat />;
  const daftar = "mengajar" in data ? data.mengajar : [];
  return (
    <>
      <KepalaHalaman judul="Input nilai" deskripsi="Pilih mapel dan kelas yang Anda ampu." />
      {daftar.length === 0 ? <Kosong judul="Belum ada penugasan mengajar" /> : (
        <ul className="grid gap-3 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3">
          {daftar.map((m) => (
            <li key={`${m.mapelId}-${m.kelasId}`}>
              <a href={`/nilai?mapel=${encodeURIComponent(m.mapelId)}&kelas=${encodeURIComponent(m.kelasId)}`} className="block rounded-2xl border bg-card p-4 hover:border-zinc-400">
                <p className="font-semibold">{m.mapel}</p>
                <p className="text-sm text-muted-foreground">{m.kelas}</p>
                <p className="mt-2 text-xs text-muted-foreground">{m.final}/{m.total} final{m.terkunci ? " · terkunci" : ""}</p>
              </a>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
