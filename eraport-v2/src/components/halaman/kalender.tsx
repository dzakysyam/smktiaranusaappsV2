"use client";

/**
 * Kalender akademik (id-ID, Asia/Jakarta, Senin di awal minggu). Referensi `tear-off-calendar.tsx` tidak ikut
 * terkirim; nuansa "kalender sobek" diambil sebagai kartu tanggal terpilih. Fitur catatan/tambah/hapus/pin
 * pribadi sengaja tidak ada: agenda hanya dari data kalender akademik sekolah.
 */
import * as React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  agendaPadaTanggal,
  formatRentang,
  formatTanggal,
  geserBulan,
  kisiBulan,
  KATEGORI_AGENDA,
  LABEL_KATEGORI_AGENDA,
  NAMA_BULAN,
  NAMA_HARI_PENDEK,
  type Agenda,
  type KategoriAgenda,
} from "@/domain/kalender";
import type { kalender } from "@/lib/layanan";
import { cn } from "@/lib/utils";
import { KepalaHalaman, Memuat, PesanGalat } from "../status";
import { useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof kalender>>;

const WARNA: Record<KategoriAgenda, string> = {
  UJIAN: "bg-red-600",
  TENGGAT_NILAI: "bg-amber-500",
  REVIEW_RAPOR: "bg-blue-600",
  PEMBAGIAN_RAPOR: "bg-green-600",
  REMEDIAL_SUSULAN: "bg-violet-600",
  LAINNYA: "bg-zinc-500",
};

function KartuSobek({ tanggal }: { tanggal: string }) {
  const [y, m, d] = tanggal.split("-").map(Number);
  const hari = formatTanggal(tanggal, { weekday: "long" });
  return (
    <div className="overflow-hidden rounded-2xl border bg-card shadow-sm" aria-hidden="true">
      <div className="flex justify-center gap-6 bg-zinc-900 py-2">
        {[0, 1, 2].map((i) => <span key={i} className="size-2.5 rounded-full bg-zinc-600" />)}
      </div>
      <div className="px-4 pt-3 pb-4 text-center">
        <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{NAMA_BULAN[(m ?? 1) - 1]} {y}</p>
        <p className="text-6xl leading-none font-bold tabular-nums">{d}</p>
        <p className="mt-1 text-sm text-muted-foreground capitalize">{hari}</p>
      </div>
      <div className="h-2 border-t border-dashed" />
    </div>
  );
}

function DaftarAgenda({ agenda, onPilih, pilihan }: { agenda: Agenda[]; onPilih: (a: Agenda) => void; pilihan: Agenda | null }) {
  if (agenda.length === 0) return <p className="text-sm text-muted-foreground">Tidak ada agenda.</p>;
  return (
    <ul className="space-y-2">
      {agenda.map((a) => (
        <li key={a.id}>
          <button
            type="button"
            onClick={() => onPilih(a)}
            aria-expanded={pilihan?.id === a.id}
            className={cn("flex w-full items-start gap-3 rounded-xl border bg-card p-3 text-left hover:border-zinc-400", pilihan?.id === a.id && "border-zinc-900")}
          >
            <span className={cn("mt-1.5 size-2.5 shrink-0 rounded-full", WARNA[a.kategori])} aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold">{a.judul}</span>
              <span className="block text-xs text-muted-foreground">{LABEL_KATEGORI_AGENDA[a.kategori]} · {formatRentang(a.mulai, a.selesai)}</span>
            </span>
          </button>
          {pilihan?.id === a.id ? (
            <div className="mt-1 rounded-xl bg-zinc-50 p-3 text-sm">
              {a.keterangan ? <p>{a.keterangan}</p> : null}
              <p className="mt-1 text-xs text-muted-foreground">Sumber: {a.sumber}</p>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function HalamanKalender() {
  const [bulanTahun, setBulanTahun] = React.useState<{ tahun: number; bulan: number } | null>(null);
  const [kategori, setKategori] = React.useState<KategoriAgenda | "">("");
  const [mode, setMode] = React.useState<"bulan" | "daftar">("bulan");
  const [tanggal, setTanggal] = React.useState<string | null>(null);
  const [pilihan, setPilihan] = React.useState<Agenda | null>(null);
  const q = new URLSearchParams({ ...(bulanTahun ? { tahun: String(bulanTahun.tahun), bulan: String(bulanTahun.bulan) } : {}), ...(kategori ? { kategori } : {}) });
  const { data, galat, memuat, muatUlang } = useApi<Data>(`/api/v1/kalender?${q}`);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (!data) return <Memuat />;

  const { tahun, bulan, hariIni } = data;
  const kisi = kisiBulan(tahun, bulan);
  const terpilih = tanggal ?? (hariIni.startsWith(`${tahun}-${String(bulan).padStart(2, "0")}`) ? hariIni : `${tahun}-${String(bulan).padStart(2, "0")}-01`);
  const agendaHari = agendaPadaTanggal(data.agenda, terpilih);
  const geser = (delta: number) => {
    setBulanTahun(geserBulan(tahun, bulan, delta));
    setTanggal(null);
    setPilihan(null);
  };

  return (
    <>
      <KepalaHalaman judul="Kalender akademik" deskripsi="Agenda dari kalender akademik sekolah: ujian, tenggat nilai, review dan pembagian rapor, remedial/susulan." />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => geser(-1)} aria-label="Bulan sebelumnya" className="flex size-11 items-center justify-center rounded-lg border bg-card"><ChevronLeft className="size-5" /></button>
          <h2 className="min-w-[8.5rem] text-center text-base font-semibold sm:min-w-[10.5rem] sm:text-lg" aria-live="polite">{NAMA_BULAN[bulan - 1]} {tahun}</h2>
          <button type="button" onClick={() => geser(1)} aria-label="Bulan berikutnya" className="flex size-11 items-center justify-center rounded-lg border bg-card"><ChevronRight className="size-5" /></button>
          <button type="button" onClick={() => { setBulanTahun(null); setTanggal(null); }} className="min-h-11 rounded-lg border bg-card px-3 text-sm font-semibold">Hari ini</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="kat">Jenis agenda</label>
          <select id="kat" value={kategori} onChange={(e) => setKategori(e.target.value as KategoriAgenda | "")} className="min-h-11 rounded-lg border bg-card px-3 text-sm">
            <option value="">Semua jenis agenda</option>
            {KATEGORI_AGENDA.map((k) => <option key={k} value={k}>{LABEL_KATEGORI_AGENDA[k]}</option>)}
          </select>
          <div className="flex rounded-lg border bg-card p-0.5" role="group" aria-label="Tampilan">
            {(["bulan", "daftar"] as const).map((m) => (
              <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("min-h-10 rounded-md px-3 text-sm font-semibold", mode === m ? "bg-zinc-900 text-white" : "text-zinc-600")}>
                {m === "bulan" ? "Bulan" : "Daftar"}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-5 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_300px]">
        {mode === "bulan" ? (
          <div className={cn("rounded-2xl border bg-card p-2 sm:p-3", memuat && "opacity-60")}>
            <table className="w-full table-fixed border-separate border-spacing-1">
              <caption className="sr-only">Kalender {NAMA_BULAN[bulan - 1]} {tahun}</caption>
              <thead>
                <tr>{NAMA_HARI_PENDEK.map((h) => <th key={h} scope="col" className="pb-1 text-xs font-medium text-muted-foreground">{h}</th>)}</tr>
              </thead>
              <tbody>
                {kisi.map((minggu, i) => (
                  <tr key={i}>
                    {minggu.map((sel) => {
                      const ag = agendaPadaTanggal(data.agenda, sel.tanggal);
                      const aktif = sel.tanggal === terpilih;
                      return (
                        <td key={sel.tanggal} className="p-0 align-top">
                          <button
                            type="button"
                            onClick={() => { setTanggal(sel.tanggal); setPilihan(null); }}
                            aria-pressed={aktif}
                            aria-label={`${formatTanggal(sel.tanggal, { weekday: "long", day: "numeric", month: "long" })}${ag.length ? `, ${ag.length} agenda` : ""}`}
                            className={cn(
                              "flex h-14 w-full flex-col items-center justify-start gap-1 rounded-lg border border-transparent pt-1.5 text-sm sm:h-20 sm:items-start sm:px-2",
                              !sel.diBulanIni && "text-zinc-400",
                              sel.tanggal === hariIni && "font-bold text-blue-700",
                              aktif ? "border-zinc-900 bg-zinc-50" : "hover:bg-zinc-50",
                            )}
                          >
                            <span className="tabular-nums">{sel.hari}</span>
                            <span className="flex flex-wrap justify-center gap-0.5 sm:hidden" aria-hidden="true">
                              {ag.slice(0, 3).map((a) => <span key={a.id} className={cn("size-1.5 rounded-full", WARNA[a.kategori])} />)}
                            </span>
                            <span className="hidden w-full space-y-0.5 sm:block" aria-hidden="true">
                              {ag.slice(0, 2).map((a) => (
                                <span key={a.id} className="flex items-center gap-1 truncate text-[11px] font-normal text-zinc-700">
                                  <span className={cn("size-1.5 shrink-0 rounded-full", WARNA[a.kategori])} />
                                  <span className="truncate">{a.judul}</span>
                                </span>
                              ))}
                              {ag.length > 2 ? <span className="block text-[11px] font-normal text-muted-foreground">+{ag.length - 2} lagi</span> : null}
                            </span>
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
            <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-1 pb-1 text-xs text-muted-foreground" aria-label="Keterangan warna">
              {KATEGORI_AGENDA.map((k) => (
                <li key={k} className="flex items-center gap-1.5"><span className={cn("size-2 rounded-full", WARNA[k])} aria-hidden="true" />{LABEL_KATEGORI_AGENDA[k]}</li>
              ))}
            </ul>
          </div>
        ) : (
          <section className="rounded-2xl border bg-card p-4" aria-label={`Agenda ${NAMA_BULAN[bulan - 1]} ${tahun}`}>
            <DaftarAgenda agenda={data.agenda} onPilih={(a) => setPilihan(pilihan?.id === a.id ? null : a)} pilihan={pilihan} />
          </section>
        )}

        <aside className="space-y-4">
          <KartuSobek tanggal={terpilih} />
          <section aria-labelledby="ag-hari">
            <h2 id="ag-hari" className="mb-2 text-sm font-semibold">Agenda {formatTanggal(terpilih, { day: "numeric", month: "long" })}</h2>
            <DaftarAgenda agenda={agendaHari} onPilih={(a) => setPilihan(pilihan?.id === a.id ? null : a)} pilihan={pilihan} />
          </section>
          <section aria-labelledby="ag-datang">
            <h2 id="ag-datang" className="mb-2 text-sm font-semibold">Akan datang</h2>
            <ul className="space-y-1.5 text-sm">
              {data.mendatang.length === 0 ? <li className="text-muted-foreground">Tidak ada agenda mendatang.</li> : data.mendatang.map((a) => (
                <li key={a.id} className="flex items-start gap-2"><span className={cn("mt-1.5 size-2 shrink-0 rounded-full", WARNA[a.kategori])} aria-hidden="true" /><span><span className="font-medium">{a.judul}</span><span className="block text-xs text-muted-foreground">{formatRentang(a.mulai, a.selesai)}</span></span></li>
              ))}
            </ul>
          </section>
        </aside>
      </div>
    </>
  );
}
