"use client";

/**
 * Halaman dasbor siswa (`/saya`): menampilkan identitas siswa, grafik perkembangan & capaian nilai,
 * tabel nilai rapor yang dapat diunduh PDF, serta tabel jadwal pelajaran kelas dengan ekspor PDF.
 */
import * as React from "react";
import Link from "next/link";
import { BarChart3, CalendarClock, Download, FileText, Presentation } from "lucide-react";
import { LABEL_KETUNTASAN, type StatusKetuntasan } from "@/domain/nilai";
import type { nilaiSaya } from "@/lib/layanan";
import { cn, formatNilai, inisial } from "@/lib/utils";
import { PratinjauRaporModal } from "../pratinjau-rapor-modal";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { useApi } from "../use-api";
import type { DataJadwal } from "./jadwal";

type Data = Awaited<ReturnType<typeof nilaiSaya>>;
const TAB = [
  { id: "rapor", label: "Tabel Nilai & Rapor" },
  { id: "jadwal", label: "Jadwal Pelajaran" },
  { id: "lainnya", label: "Akademik Lainnya" },
] as const;
type IdTab = (typeof TAB)[number]["id"];

const HARI_URUT = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"] as const;

const NADA: Record<StatusKetuntasan, "bahaya" | "sukses" | "netral" | "peringatan"> = {
  DI_BAWAH: "bahaya",
  TUNTAS: "sukses",
  BELUM_ADA_NILAI: "netral",
  NILAI_BELUM_FINAL: "peringatan",
  AMBANG_BELUM_DITETAPKAN: "netral",
};

function GrafikSiswa({
  terbit,
  dipilih,
}: {
  terbit: Data["periode"];
  dipilih?: Data["periode"][number];
}) {
  const nilaiSah = (dipilih?.terbit ? dipilih.nilai : []).filter(
    (n): n is typeof n & { nilai: number } => typeof n.nilai === "number",
  );
  const trenSah = terbit.filter((p): p is typeof p & { rataRata: number } => typeof p.rataRata === "number");

  return (
    <div className="mb-5 grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <BarChart3 className="size-4 text-blue-500" aria-hidden="true" />
            <span>Grafik Nilai per Mata Pelajaran</span>
          </CardTitle>
          {dipilih ? <span className="text-xs text-muted-foreground">{dipilih.periode.label}</span> : null}
        </CardHeader>
        <CardContent>
          {nilaiSah.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Grafik nilai tiap mata pelajaran tampil otomatis setelah rapor periode ini diterbitkan.
            </p>
          ) : (
            <div className="space-y-2.5">
              {nilaiSah.map((n) => {
                const pct = Math.max(0, Math.min(100, n.nilai));
                const bawah = n.ketuntasan === "DI_BAWAH";
                return (
                  <div key={n.mapel} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="truncate font-medium text-foreground">{n.mapel}</span>
                      <span className={cn("font-semibold tabular-nums", bawah ? "text-red-500" : "text-foreground")}>
                        {formatNilai(n.nilai)}
                        {n.ambang !== null ? ` / ${n.istilah} ${formatNilai(n.ambang)}` : ""}
                      </span>
                    </div>
                    <div className="relative h-2.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn("h-full rounded-full transition-all", bawah ? "bg-red-500" : "bg-blue-600")}
                        style={{ width: `${pct}%` }}
                      />
                      {n.ambang !== null ? (
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 w-0.5 bg-foreground/60"
                          style={{ left: `${Math.max(0, Math.min(100, n.ambang))}%` }}
                        />
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Grafik Perkembangan Rata-Rata</CardTitle>
          <span className="text-xs text-muted-foreground">{trenSah.length} periode terbit</span>
        </CardHeader>
        <CardContent>
          {trenSah.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Grafik perkembangan semester tampil otomatis setelah minimal satu periode rapor terbit.
            </p>
          ) : (
            <div className="space-y-3">
              {trenSah.length >= 2 ? (
                <svg viewBox="0 0 420 130" className="h-auto w-full text-foreground" role="img" aria-label="Tren rata-rata rapor siswa">
                  <line x1="36" x2="400" y1="104" y2="104" stroke="currentColor" strokeOpacity="0.16" />
                  <polyline
                    fill="none"
                    stroke="#2563eb"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={trenSah
                      .map((p, idx) => {
                        const x = 44 + (idx * 340) / (trenSah.length - 1);
                        const y = 20 + ((100 - Math.max(0, Math.min(100, p.rataRata))) * 76) / 100;
                        return `${x},${y}`;
                      })
                      .join(" ")}
                  />
                  {trenSah.map((p, idx) => {
                    const x = 44 + (idx * 340) / (trenSah.length - 1);
                    const y = 20 + ((100 - Math.max(0, Math.min(100, p.rataRata))) * 76) / 100;
                    return (
                      <g key={p.periode.id}>
                        <circle cx={x} cy={y} r="4.5" fill="#2563eb" />
                        <text x={x} y={y - 9} textAnchor="middle" fontSize="10.5" fontWeight="600" fill="currentColor">
                          {formatNilai(p.rataRata)}
                        </text>
                        <text x={x} y="120" textAnchor="middle" fontSize="9.5" fill="currentColor" opacity="0.7">
                          {p.periode.label.replace(" · Semester ", " ")}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              ) : null}
              <ul className="space-y-2">
                {trenSah.map((p) => (
                  <li key={p.periode.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
                    <span className="font-medium text-foreground">{p.periode.label}</span>
                    <span className="font-semibold tabular-nums text-foreground">Rata-rata {formatNilai(p.rataRata)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function HalamanSaya() {
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>("/api/v1/saya", { intervalMs: 15_000 });
  const kelasSiswa = data?.siswa.kelas && data.siswa.kelas !== "-" ? data.siswa.kelas : "";
  const jadwalApiUrl = kelasSiswa ? `/api/v1/jadwal?kelas=${encodeURIComponent(kelasSiswa)}` : "/api/v1/jadwal";
  const jadwalRes = useApi<DataJadwal>(jadwalApiUrl, { intervalMs: 30_000 });

  const [tab, setTab] = React.useState<IdTab>("rapor");
  const [periodeId, setPeriodeId] = React.useState("");
  const [bukaCetak, setBukaCetak] = React.useState(false);
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;

  const terbit = data.periode.filter((p) => p.terbit);
  const aktif = data.periode[data.periode.length - 1];
  const dipilih = data.periode.find((p) => p.periode.id === periodeId) ?? terbit[terbit.length - 1] ?? aktif;
  const jadwalList = jadwalRes.data?.item ?? [];
  const kelompokJadwal = HARI_URUT.map((h) => ({
    hari: h,
    rows: jadwalList.filter((j) => j.hari === h),
  })).filter((g) => g.rows.length > 0);

  const geserTab = (e: React.KeyboardEvent, i: number) => {
    const ke =
      e.key === "ArrowRight"
        ? (i + 1) % TAB.length
        : e.key === "ArrowLeft"
          ? (i - 1 + TAB.length) % TAB.length
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TAB.length - 1
              : -1;
    if (ke < 0) return;
    e.preventDefault();
    setTab(TAB[ke]!.id);
    refs.current[ke]?.focus();
  };

  return (
    <>
      <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[22px] font-semibold tracking-tight sm:text-2xl">Dasbor &amp; Rapor Saya</h1>
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={dipilih ? `/api/v1/saya/export-pptx?periodeId=${encodeURIComponent(dipilih.periode.id)}` : "/api/v1/saya/export-pptx"}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-zinc-800"
          >
            <Presentation className="size-4" aria-hidden="true" />
            <span>Unduh PowerPoint (.pptx)</span>
          </a>
          <Link
            href="/jadwal"
            className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
          >
            <CalendarClock className="size-4" aria-hidden="true" />
            <span>Halaman Jadwal</span>
          </Link>
        </div>
      </div>
      <div className="no-print">
        <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
      </div>
      <div className="no-print mb-5 grid gap-3 md:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-lg font-semibold text-white" aria-hidden="true">
            {inisial(data.siswa.nama)}
          </span>
          <div className="min-w-0 text-left">
            <p className="text-xs text-muted-foreground">NIS {data.siswa.nis}</p>
            <p className="truncate font-semibold">{data.siswa.nama}</p>
          </div>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Kelas &amp; wali kelas</p>
          <p className="font-semibold">{data.siswa.kelas} · {data.siswa.program}</p>
          <p className="text-sm text-muted-foreground">Wali kelas: {data.siswa.waliKelas ?? "Belum ditetapkan"}</p>
        </div>
        <div className="rounded-2xl border bg-card p-4">
          <p className="text-xs text-muted-foreground">Rapor &amp; peringkat jurusan</p>
          <p className="font-semibold">{aktif ? aktif.periode.label : "–"}</p>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <Badge nada={aktif?.terbit ? "sukses" : "netral"}>
              {aktif?.terbit ? "Sudah terbit" : "Belum terbit"}
            </Badge>
            {data.peringkatJurusan?.peringkat ? (
              <Badge nada="info">
                Peringkat #{data.peringkatJurusan.peringkat} dari {data.peringkatJurusan.jumlahDiperingkat} ({data.peringkatJurusan.program})
              </Badge>
            ) : data.peringkatJurusan ? (
              <span className="text-xs text-muted-foreground">
                {data.peringkatJurusan.belumLengkap ? `Menunggu ${data.peringkatJurusan.belumLengkap} nilai final` : "Klasemen menunggu nilai final"}
              </span>
            ) : null}
          </div>
        </div>
      </div>

      {/* Grafik perkembangan & nilai langsung terlihat di dasbor siswa */}
      <div className="no-print">
        <GrafikSiswa terbit={terbit} dipilih={dipilih} />
      </div>

      <div role="tablist" aria-label="Bagian dasbor siswa" className="no-print mb-4 flex gap-1 overflow-x-auto border-b">
        {TAB.map((t, i) => (
          <button
            key={t.id}
            ref={(el) => {
              refs.current[i] = el;
            }}
            role="tab"
            id={`tab-${t.id}`}
            aria-selected={tab === t.id}
            aria-controls={`panel-${t.id}`}
            tabIndex={tab === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={(e) => geserTab(e, i)}
            className={cn(
              "min-h-11 shrink-0 border-b-2 px-4 text-sm font-semibold",
              tab === t.id ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === "rapor" ? (
          <section className="space-y-6">
            <div>
              <div className="no-print mb-3 flex flex-wrap items-end justify-between gap-3">
                <label htmlFor="saya-periode" className="w-full max-w-full text-xs text-muted-foreground sm:w-auto">
                  Periode
                  <select
                    id="saya-periode"
                    name="periodeId"
                    value={dipilih?.periode.id ?? ""}
                    onChange={(e) => setPeriodeId(e.target.value)}
                    className="mt-1 block min-h-11 w-full max-w-full rounded-lg border bg-card px-3 text-sm text-foreground sm:w-auto"
                  >
                    {data.periode.map((p) => (
                      <option key={p.periode.id} value={p.periode.id}>
                        {p.periode.label}
                        {p.terbit ? "" : " (belum terbit)"}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="flex flex-wrap items-center gap-3">
                  {dipilih?.rataRata !== null && dipilih?.rataRata !== undefined ? (
                    <p className="text-sm">
                      Rata-rata nilai akhir: <span className="font-semibold tabular-nums">{formatNilai(dipilih.rataRata)}</span>
                    </p>
                  ) : null}
                  {dipilih?.terbit ? (
                    <Button varian="garis" onClick={() => setBukaCetak(true)}>
                      <FileText className="mr-1.5 size-4" aria-hidden="true" /> Pratinjau &amp; Unduh PDF Rapor
                    </Button>
                  ) : null}
                </div>
              </div>
              {!dipilih || !dipilih.terbit ? (
                <Kosong judul="Rapor periode ini belum terbit">
                  Nilai tampil setelah wali kelas menerbitkan rapor yang sudah disetujui Kepala Sekolah.
                </Kosong>
              ) : dipilih.nilai.length === 0 ? (
                <Kosong judul="Belum ada nilai final pada periode ini" />
              ) : (
                <div className="overflow-x-auto rounded-2xl border bg-card">
                  <table className="w-full text-sm">
                    <caption className="sr-only">Nilai rapor {dipilih.periode.label}</caption>
                    <thead>
                      <tr className="border-b bg-muted/60 text-left text-xs text-muted-foreground">
                        <th scope="col" className="px-4 py-3 font-medium">Mata pelajaran</th>
                        <th scope="col" className="px-3 py-3 text-right font-medium">Nilai</th>
                        <th scope="col" className="hidden px-3 py-3 text-right font-medium sm:table-cell">Ambang</th>
                        <th scope="col" className="px-4 py-3 font-medium">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dipilih.nilai.map((n) => (
                        <tr key={n.mapel} className="border-b last:border-0">
                          <td className="px-4 py-2.5">
                            {n.mapel}
                            <span className="block text-xs text-muted-foreground sm:hidden">
                              {n.ambang !== null ? `${n.istilah} ${formatNilai(n.ambang)}` : ""}
                            </span>
                          </td>
                          <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{formatNilai(n.nilai)}</td>
                          <td className="hidden px-3 py-2.5 text-right tabular-nums sm:table-cell">
                            {n.ambang !== null ? `${n.istilah} ${formatNilai(n.ambang)}` : "–"}
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge nada={NADA[n.ketuntasan]} className="whitespace-normal">
                              {LABEL_KETUNTASAN[n.ketuntasan]}
                            </Badge>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Tabel Jadwal Pelajaran Kelas langsung di Dasbor Siswa */}
            <div>
              <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold">Jadwal Pelajaran {kelasSiswa ? `Kelas ${kelasSiswa}` : ""}</h2>
                  <p className="text-xs text-muted-foreground">Pantau jadwal pelajaran terbaru yang diunggah oleh guru.</p>
                </div>
                <Button varian="garis" onClick={() => window.print()} disabled={jadwalList.length === 0}>
                  <Download className="mr-1.5 size-4" aria-hidden="true" /> Unduh Jadwal PDF
                </Button>
              </div>
              {kelompokJadwal.length === 0 ? (
                <Kosong judul="Belum ada jadwal pelajaran kelas Anda">
                  Jadwal akan muncul otomatis di tabel ini setelah diunggah oleh guru atau operator sekolah.
                </Kosong>
              ) : (
                <div className="space-y-3">
                  {kelompokJadwal.map((g) => (
                    <div key={g.hari} className="overflow-hidden rounded-2xl border bg-card">
                      <div className="border-b bg-muted/60 px-4 py-2">
                        <h3 className="text-sm font-semibold">{g.hari}</h3>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[480px] text-sm">
                          <thead>
                            <tr className="border-b text-left text-xs text-muted-foreground">
                              <th className="px-4 py-2 font-medium">Waktu</th>
                              <th className="px-3 py-2 font-medium">Mata pelajaran</th>
                              <th className="px-3 py-2 font-medium">Guru</th>
                              <th className="px-3 py-2 font-medium">Ruang</th>
                            </tr>
                          </thead>
                          <tbody>
                            {g.rows.map((r) => (
                              <tr key={r.id} className="border-b last:border-0">
                                <td className="px-4 py-2 font-medium tabular-nums">
                                  {r.jamMulai} – {r.jamSelesai}
                                </td>
                                <td className="px-3 py-2 font-semibold">{r.mapelNama}</td>
                                <td className="px-3 py-2 text-muted-foreground">{r.guruNama}</td>
                                <td className="px-3 py-2 text-muted-foreground">{r.ruang || "–"}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : tab === "jadwal" ? (
          <section>
            <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">
                Jadwal pelajaran aktif untuk {kelasSiswa ? `kelas ${kelasSiswa}` : "sekolah"}.
              </p>
              <Button varian="garis" onClick={() => window.print()} disabled={jadwalList.length === 0}>
                <Download className="mr-1.5 size-4" aria-hidden="true" /> Unduh Jadwal PDF
              </Button>
            </div>
            {kelompokJadwal.length === 0 ? (
              <Kosong judul="Belum ada jadwal pelajaran">
                Guru dapat mengunggah jadwal pelajaran melalui menu Jadwal Pelajaran agar langsung tampil di sini.
              </Kosong>
            ) : (
              <div className="space-y-4">
                {kelompokJadwal.map((g) => (
                  <div key={g.hari} className="overflow-hidden rounded-2xl border bg-card">
                    <div className="border-b bg-muted/60 px-4 py-2.5">
                      <h2 className="text-sm font-semibold">{g.hari}</h2>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-sm">
                        <thead>
                          <tr className="border-b text-left text-xs text-muted-foreground">
                            <th className="px-4 py-2.5 font-medium">Waktu</th>
                            <th className="px-3 py-2.5 font-medium">Kelas</th>
                            <th className="px-3 py-2.5 font-medium">Mata pelajaran</th>
                            <th className="px-3 py-2.5 font-medium">Guru pengampu</th>
                            <th className="px-3 py-2.5 font-medium">Ruang</th>
                          </tr>
                        </thead>
                        <tbody>
                          {g.rows.map((r) => (
                            <tr key={r.id} className="border-b last:border-0">
                              <td className="px-4 py-2.5 font-medium tabular-nums">
                                {r.jamMulai} – {r.jamSelesai}
                              </td>
                              <td className="px-3 py-2.5">{r.kelasNama}</td>
                              <td className="px-3 py-2.5 font-semibold">{r.mapelNama}</td>
                              <td className="px-3 py-2.5 text-muted-foreground">{r.guruNama}</td>
                              <td className="px-3 py-2.5 text-muted-foreground">{r.ruang || "–"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        ) : (
          <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Link href="/jadwal" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Jadwal pelajaran</p>
              <p className="text-sm text-muted-foreground">Lihat jadwal seluruh kelas dan unduh PDF.</p>
            </Link>
            <Link href="/klasemen" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Klasemen kelas</p>
              <p className="text-sm text-muted-foreground">Podium tiga besar dan peringkatmu pada periode aktif.</p>
            </Link>
            <Link href="/kalender" className="rounded-2xl border bg-card p-4 transition-colors hover:border-primary/40">
              <p className="font-semibold">Kalender akademik</p>
              <p className="text-sm text-muted-foreground">Jadwal ujian, remedial, dan pembagian rapor.</p>
            </Link>
          </section>
        )}
      </div>
      {bukaCetak && dipilih?.terbit ? (
        <PratinjauRaporModal siswaId={data.siswa.id} periodeId={dipilih.periode.id} onTutup={() => setBukaCetak(false)} />
      ) : null}
    </>
  );
}
