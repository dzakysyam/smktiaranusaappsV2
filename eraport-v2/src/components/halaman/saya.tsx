"use client";

/**
 * Halaman siswa. Pola tata letak mengikuti referensi portal akademik (baris kartu identitas lalu tab),
 * dengan identitas visual eRapor. Hanya data milik siswa yang masuk; nilai tampil setelah rapor terbit.
 */
import * as React from "react";
import Link from "next/link";
import { CalendarClock, FileText } from "lucide-react";
import { LABEL_KETUNTASAN, type StatusKetuntasan } from "@/domain/nilai";
import type { nilaiSaya } from "@/lib/layanan";
import { cn, formatNilai, inisial } from "@/lib/utils";
import { PratinjauRaporModal } from "../pratinjau-rapor-modal";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof nilaiSaya>>;
const TAB = [
  { id: "rapor", label: "Rapor & Tabel Nilai" },
  { id: "perkembangan", label: "Perkembangan" },
  { id: "lainnya", label: "Lainnya" },
] as const;
type IdTab = (typeof TAB)[number]["id"];

const NADA: Record<StatusKetuntasan, "bahaya" | "sukses" | "netral" | "peringatan"> = {
  DI_BAWAH: "bahaya", TUNTAS: "sukses", BELUM_ADA_NILAI: "netral", NILAI_BELUM_FINAL: "peringatan", AMBANG_BELUM_DITETAPKAN: "netral",
};

export function HalamanSaya() {
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>("/api/v1/saya", { intervalMs: 15_000 });
  const [tab, setTab] = React.useState<IdTab>("rapor");
  const [periodeId, setPeriodeId] = React.useState("");
  const [bukaCetak, setBukaCetak] = React.useState(false);
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;

  const terbit = data.periode.filter((p) => p.terbit);
  const aktif = data.periode[data.periode.length - 1];
  const dipilih = data.periode.find((p) => p.periode.id === periodeId) ?? terbit[terbit.length - 1] ?? aktif;

  const geserTab = (e: React.KeyboardEvent, i: number) => {
    const ke = e.key === "ArrowRight" ? (i + 1) % TAB.length : e.key === "ArrowLeft" ? (i - 1 + TAB.length) % TAB.length : e.key === "Home" ? 0 : e.key === "End" ? TAB.length - 1 : -1;
    if (ke < 0) return;
    e.preventDefault();
    setTab(TAB[ke]!.id);
    refs.current[ke]?.focus();
  };

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold tracking-tight sm:text-2xl">Dasbor &amp; Rapor Saya</h1>
        <Link
          href="/jadwal"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
        >
          <CalendarClock className="size-4" aria-hidden="true" />
          <span>Lihat Jadwal Pelajaran</span>
        </Link>
      </div>
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
      <div className="mb-5 grid gap-3 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-lg font-semibold text-white" aria-hidden="true">{inisial(data.siswa.nama)}</span>
          <div className="min-w-0 text-left">
            <p className="text-xs text-muted-foreground">NIS {data.siswa.nis}</p>
            <p className="truncate font-semibold">{data.siswa.nama}</p>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Program keahlian</p>
          <p className="font-semibold">{data.siswa.program}</p>
          <p className="text-sm text-muted-foreground">Kelas {data.siswa.kelas}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Rapor periode berjalan</p>
          <p className="font-semibold">{aktif ? aktif.periode.label : "–"}</p>
          <Badge nada={aktif?.terbit ? "sukses" : "netral"} className="mt-1">{aktif?.terbit ? "Sudah terbit" : "Belum terbit"}</Badge>
        </div>
      </div>

      <div role="tablist" aria-label="Bagian rapor" className="mb-4 flex gap-1 overflow-x-auto border-b">
        {TAB.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => { refs.current[i] = el; }}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => geserTab(e, i)}
            className={cn("min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold", tab === t.id ? "border-zinc-900 text-foreground" : "border-transparent text-muted-foreground hover:text-foreground")}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "rapor" ? (
          <section>
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <label className="w-full max-w-full text-xs text-muted-foreground sm:w-auto">Periode
                <select value={dipilih?.periode.id ?? ""} onChange={(e) => setPeriodeId(e.target.value)} className="mt-1 block min-h-11 w-full max-w-full rounded-lg border bg-card px-3 text-sm text-foreground sm:w-auto">
                  {data.periode.map((p) => <option key={p.periode.id} value={p.periode.id}>{p.periode.label}{p.terbit ? "" : " (belum terbit)"}</option>)}
                </select>
              </label>
              <div className="flex flex-wrap items-center gap-3">
                {dipilih?.rataRata !== null && dipilih?.rataRata !== undefined ? <p className="text-sm">Rata-rata nilai akhir: <span className="font-semibold tabular-nums">{formatNilai(dipilih.rataRata)}</span></p> : null}
                {dipilih?.terbit ? (
                  <Button varian="garis" onClick={() => setBukaCetak(true)}>
                    <FileText className="mr-1.5 size-4" aria-hidden="true" /> Pratinjau & Cetak PDF (Draf)
                  </Button>
                ) : null}
              </div>
            </div>
            {!dipilih || !dipilih.terbit ? (
              <Kosong judul="Rapor periode ini belum terbit">Nilai tampil setelah wali kelas menerbitkan rapor yang sudah disetujui Kepala Sekolah.</Kosong>
            ) : dipilih.nilai.length === 0 ? (
              <Kosong judul="Belum ada nilai final pada periode ini" />
            ) : (
              <div className="overflow-hidden rounded-2xl border bg-card">
                <table className="w-full text-sm">
                  <caption className="sr-only">Nilai rapor {dipilih.periode.label}</caption>
                  <thead><tr className="border-b bg-zinc-50 text-left text-xs text-muted-foreground"><th scope="col" className="px-4 py-3 font-medium">Mata pelajaran</th><th scope="col" className="px-3 py-3 text-right font-medium">Nilai</th><th scope="col" className="hidden px-3 py-3 text-right font-medium sm:table-cell">Ambang</th><th scope="col" className="px-4 py-3 font-medium">Keterangan</th></tr></thead>
                  <tbody>
                    {dipilih.nilai.map((n) => (
                      <tr key={n.mapel} className="border-b last:border-0">
                        <td className="px-4 py-2.5">{n.mapel}<span className="block text-xs text-muted-foreground sm:hidden">{n.ambang !== null ? `${n.istilah} ${formatNilai(n.ambang)}` : ""}</span></td>
                        <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatNilai(n.nilai)}</td>
                        <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">{n.ambang !== null ? `${n.istilah} ${formatNilai(n.ambang)}` : "–"}</td>
                        <td className="px-4 py-2.5"><Badge nada={NADA[n.ketuntasan]} className="whitespace-normal">{LABEL_KETUNTASAN[n.ketuntasan]}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ) : tab === "perkembangan" ? (
          <section>
            {terbit.length === 0 ? <Kosong judul="Belum ada rapor yang terbit" /> : (
              <ul className="space-y-3">
                {terbit.map((p) => (
                  <li key={p.periode.id} className="rounded-2xl border bg-card p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{p.periode.label}</p>
                      <p className="tabular-nums">{formatNilai(p.rataRata)}</p>
                    </div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-100" aria-hidden="true"><div className="h-full rounded-full bg-zinc-800" style={{ width: `${p.rataRata ?? 0}%` }} /></div>
                    <p className="mt-2 text-xs text-muted-foreground">{p.nilai.filter((n) => n.ketuntasan === "TUNTAS").length} dari {p.nilai.length} mapel tuntas</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="grid gap-3 grid-cols-1 sm:grid-cols-3">
            <Link href="/jadwal" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Jadwal pelajaran</p>
              <p className="text-sm text-muted-foreground">Pantau jadwal pelajaran kelas dan unduh versi PDF.</p>
            </Link>
            <Link href="/klasemen" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Klasemen kelas</p>
              <p className="text-sm text-muted-foreground">Podium tiga besar dan posisimu sendiri (belum resmi).</p>
            </Link>
            <Link href="/kalender" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Kalender akademik</p>
              <p className="text-sm text-muted-foreground">Jadwal ujian, remedial, dan pembagian rapor.</p>
            </Link>
          </section>
        )}
      </div>
      {bukaCetak && dipilih?.terbit ? (
        <PratinjauRaporModal
          siswaId={data.siswa.id}
          periodeId={dipilih.periode.id}
          onTutup={() => setBukaCetak(false)}
        />
      ) : null}
    </>
  );
}
