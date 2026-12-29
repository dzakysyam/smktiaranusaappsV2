"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Presentation,
  Users,
} from "lucide-react";
import { LABEL_STATUS_FEEDBACK } from "@/domain/feedback";
import { formatJam } from "@/domain/kalender";
import { LABEL_STATUS_RAPOR, type StatusRapor } from "@/domain/rapor";
import { LABEL_STATUS_TL } from "@/domain/tindak-lanjut";
import type { ringkasanDasbor } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Angka, Bilah, KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { useApi } from "../use-api";

type Ringkasan = Awaited<ReturnType<typeof ringkasanDasbor>>;
type Dengan<K extends string> = Extract<Ringkasan, Record<K, unknown>>;

function nadaRapor(s: StatusRapor) {
  return s === "TERBIT" ? "sukses" : s === "PERLU_REVISI" ? "bahaya" : s === "DIAJUKAN" || s === "DISETUJUI" ? "info" : "netral";
}

function GrafikTren({
  data,
  periodeLabel,
}: {
  data: { periode: string; rata: number | null }[];
  periodeLabel: string;
}) {
  const sah = data.filter((d) => d.rata !== null) as { periode: string; rata: number }[];
  const [aktif, setAktif] = React.useState<number | null>(null);

  if (sah.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Belum ada nilai akhir final untuk menampilkan tren periode ({periodeLabel}).
      </p>
    );
  }
  if (sah.length < 2) {
    return (
      <div className="space-y-2 py-4">
        <p className="text-sm text-muted-foreground">
          Baru tersedia 1 periode ({sah[0]!.periode}: <strong className="text-foreground">{formatNilai(sah[0]!.rata)} poin</strong>). Grafik garis muncul setelah minimal 2 periode memiliki nilai final.
        </p>
      </div>
    );
  }

  const min = Math.max(0, Math.floor(Math.min(...sah.map((d) => d.rata)) - 5));
  const max = Math.min(100, Math.ceil(Math.max(...sah.map((d) => d.rata)) + 5));
  const w = 520;
  const h = 175;
  const x = (i: number) => 46 + (i * (w - 80)) / (sah.length - 1);
  const y = (v: number) => 22 + ((max - v) * (h - 52)) / Math.max(1, max - min);
  const pilih = aktif !== null ? sah[aktif] : sah[sah.length - 1];

  return (
    <figure className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Satuan: poin (skala 0–100)</span>
        {pilih ? (
          <span className="rounded-md bg-muted px-2 py-0.5 font-medium text-foreground tabular-nums">
            {pilih.periode}: {formatNilai(pilih.rata)} poin
          </span>
        ) : null}
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-auto w-full text-foreground"
        role="img"
        aria-label={`Tren rata-rata nilai final: ${sah.map((d) => `${d.periode} ${formatNilai(d.rata)} poin`).join(", ")}`}
      >
        <line x1="46" x2={w - 30} y1={h - 30} y2={h - 30} stroke="currentColor" strokeOpacity="0.18" />
        <line x1="46" x2={w - 30} y1="22" y2="22" stroke="currentColor" strokeOpacity="0.1" strokeDasharray="4 4" />
        <text x="38" y="26" textAnchor="end" fontSize="10" fill="currentColor" opacity="0.65">{max}</text>
        <text x="38" y={h - 26} textAnchor="end" fontSize="10" fill="currentColor" opacity="0.65">{min}</text>
        <polyline
          fill="none"
          stroke="#2563eb"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={sah.map((d, i) => `${x(i)},${y(d.rata)}`).join(" ")}
        />
        {sah.map((d, i) => {
          const isHot = aktif === i;
          return (
            <g
              key={d.periode}
              className="cursor-pointer"
              onMouseEnter={() => setAktif(i)}
              onMouseLeave={() => setAktif(null)}
            >
              <circle cx={x(i)} cy={y(d.rata)} r={isHot ? 6.5 : 4.5} fill="#2563eb" />
              <circle cx={x(i)} cy={y(d.rata)} r={12} fill="transparent" />
              <text x={x(i)} y={y(d.rata) - 10} textAnchor="middle" fontSize="11.5" fontWeight="600" fill="currentColor">
                {formatNilai(d.rata)}
              </text>
              <text x={x(i)} y={h - 8} textAnchor="middle" fontSize="10.5" fill="currentColor" opacity="0.72">
                {d.periode.replace(" · Semester ", " ")}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="text-xs text-muted-foreground">
        Rata-rata nilai akhir final siswa aktif lintas periode · Arahkan kursor pada titik untuk detail.
      </figcaption>
    </figure>
  );
}

function GrafikDistribusi({
  data,
  periodeLabel,
}: {
  data: { rentang: string; jumlah: number }[];
  periodeLabel: string;
}) {
  const total = data.reduce((acc, d) => acc + d.jumlah, 0);
  const maks = Math.max(1, ...data.map((d) => d.jumlah));
  const [sorot, setSorot] = React.useState<number | null>(null);

  if (total === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        Belum ada nilai final pada {periodeLabel}.
      </p>
    );
  }

  const warna = ["#dc2626", "#d97706", "#2563eb", "#16a34a"];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>Total: <strong className="text-foreground tabular-nums">{total}</strong> entri nilai final</span>
        <span>Satuan: entri nilai</span>
      </div>
      <div className="space-y-2.5">
        {data.map((item, idx) => {
          const pct = Math.round((item.jumlah / total) * 100);
          const lebar = Math.max(item.jumlah > 0 ? 6 : 0, Math.round((item.jumlah / maks) * 100));
          return (
            <Link
              key={item.rentang}
              href="/leger"
              onMouseEnter={() => setSorot(idx)}
              onMouseLeave={() => setSorot(null)}
              className="block rounded-lg p-1.5 transition-colors hover:bg-muted/70"
            >
              <div className="mb-1 flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Rentang {item.rentang}</span>
                <span className="tabular-nums text-muted-foreground">
                  <strong className="text-foreground">{item.jumlah}</strong> ({pct}%)
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full transition-[width] duration-300"
                  style={{
                    width: `${lebar}%`,
                    backgroundColor: warna[idx] ?? "#2563eb",
                    opacity: sorot === null || sorot === idx ? 1 : 0.55,
                  }}
                />
              </div>
            </Link>
          );
        })}
      </div>
      <p className="text-xs text-muted-foreground">
        Klik batang mana saja untuk membuka leger nilai lengkap ({periodeLabel}).
      </p>
    </div>
  );
}

function GrafikDonatSiswa({
  aktif,
  nonaktif,
}: {
  aktif: number;
  nonaktif: number;
}) {
  const total = aktif + nonaktif;
  if (total === 0) {
    return <p className="py-6 text-center text-sm text-muted-foreground">Belum ada data siswa terdaftar.</p>;
  }
  const r = 46;
  const keliling = 2 * Math.PI * r;
  const pctAktif = Math.round((aktif / total) * 100);
  const pctNonaktif = 100 - pctAktif;
  const panjangAktif = (aktif / total) * keliling;

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-around">
      <Link href="/klasemen" className="group relative flex items-center justify-center" aria-label={`Total ${total} siswa: ${aktif} aktif, ${nonaktif} nonaktif`}>
        <svg width="132" height="132" viewBox="0 0 132 132" className="-rotate-90">
          <circle cx="66" cy="66" r={r} fill="none" stroke="currentColor" strokeOpacity="0.14" strokeWidth="16" />
          <circle
            cx="66"
            cy="66"
            r={r}
            fill="none"
            stroke="#16a34a"
            strokeWidth="16"
            strokeDasharray={`${panjangAktif} ${keliling}`}
            strokeLinecap="butt"
          />
        </svg>
        <div className="absolute text-center">
          <span className="block text-xl font-bold tabular-nums text-foreground">{total}</span>
          <span className="block text-[11px] text-muted-foreground">Total siswa</span>
        </div>
      </Link>

      <dl className="w-full max-w-[220px] space-y-2.5 text-sm">
        <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <span className="inline-block size-2.5 rounded-full bg-emerald-600" aria-hidden="true" />
            <span>Aktif</span>
          </dt>
          <dd className="font-semibold tabular-nums text-foreground">{aktif} ({pctAktif}%)</dd>
        </div>
        <div className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2">
          <dt className="flex items-center gap-2 text-muted-foreground">
            <span className="inline-block size-2.5 rounded-full bg-zinc-400" aria-hidden="true" />
            <span>Nonaktif</span>
          </dt>
          <dd className="font-semibold tabular-nums text-foreground">{nonaktif} ({pctNonaktif}%)</dd>
        </div>
      </dl>
    </div>
  );
}

function KartuKpi({
  href,
  label,
  nilai,
  keterangan,
  ikon,
  nadaIkon,
}: {
  href: string;
  label: string;
  nilai: string | number;
  keterangan: string;
  ikon: React.ReactNode;
  nadaIkon: string;
}) {
  return (
    <Link
      href={href}
      className="group block rounded-2xl border bg-card p-4 shadow-xs transition-colors hover:border-blue-400/70"
    >
      <div className="flex items-start justify-between gap-2">
        <span className={`flex size-10 items-center justify-center rounded-xl ${nadaIkon}`} aria-hidden="true">
          {ikon}
        </span>
        <ArrowUpRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
      </div>
      <p className="mt-3 text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 text-2xl font-bold tracking-tight tabular-nums text-foreground">{nilai}</p>
      <p className="mt-1 text-xs text-muted-foreground">{keterangan}</p>
    </Link>
  );
}

function KartuRingkas({ r }: { r: Ringkasan }) {
  if (!("bawahAmbang" in r)) return null;
  const u = r.ujian;
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Angka label="Siswa di bawah kriteria" nilai={r.bawahAmbang.jumlahSiswa} keterangan={`${r.bawahAmbang.jumlahEntri} nilai mapel`} nada={r.bawahAmbang.jumlahSiswa ? "bahaya" : undefined} />
      <Angka label="Tercatat tidak ikut ujian" nilai={u ? u.TIDAK_IKUT : "–"} keterangan={u ? `${u.SUSULAN_DIJADWALKAN} susulan dijadwalkan · ${u.BELUM_DIVERIFIKASI} belum diverifikasi` : undefined} nada={u && u.TIDAK_IKUT ? "peringatan" : undefined} />
      <Angka label="Tindak lanjut terbuka" nilai={r.tindakLanjut?.terbuka ?? "–"} keterangan={r.tindakLanjut ? `${r.tindakLanjut.selesai} selesai` : undefined} />
      <Angka label="Untuk Anda tangani" nilai={r.tindakLanjut?.untukSaya ?? 0} keterangan="Penanggung jawab tindak lanjut" />
    </div>
  );
}

function TindakLanjutTerbaru({ r }: { r: Ringkasan }) {
  if (!("tindakLanjut" in r) || !r.tindakLanjut) return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Aktivitas & tindak lanjut terbaru</CardTitle>
        <Link href="/tindak-lanjut" className="inline-flex min-h-9 items-center text-sm font-semibold text-blue-600 hover:underline">
          Lihat semua
        </Link>
      </CardHeader>
      <CardContent>
        {r.tindakLanjut.terbaru.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada tindak lanjut tercatat pada periode ini.</p>
        ) : (
          <ul className="divide-y">
            {r.tindakLanjut.terbaru.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <Link href={`/tindak-lanjut/${t.id}`} className="min-w-0 text-sm hover:underline">
                  <span className="font-semibold text-foreground">{t.siswa}</span>{" "}
                  <span className="text-muted-foreground">· {t.mapel}</span>
                </Link>
                <Badge>{LABEL_STATUS_TL[t.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

function Pimpinan({ r }: { r: Dengan<"capaian"> }) {
  const totalFinal = r.kelengkapan.reduce((s, k) => s + k.final, 0);
  const totalNilai = r.kelengkapan.reduce((s, k) => s + k.total, 0);
  const persenFinal = totalNilai > 0 ? Math.round((totalFinal / totalNilai) * 100) : 0;
  const raporSiap = r.kelengkapan.filter((k) => k.status === "DISETUJUI" || k.status === "TERBIT").length;
  const periodeLabel = r.periode?.label ?? "-";

  return (
    <div className="space-y-5">
      {/* 4 Kartu KPI Utama (adaptasi layout kartu ringkasan modern) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <KartuKpi
          href="/klasemen"
          label="Siswa aktif"
          nilai={r.hitungan.siswaAktif}
          keterangan={`${r.hitungan.siswaNonaktif} nonaktif · ${r.hitungan.kelas} kelas`}
          ikon={<Users className="size-5" />}
          nadaIkon="bg-blue-500/12 text-blue-600"
        />
        <KartuKpi
          href="/leger"
          label="Kelengkapan nilai"
          nilai={`${persenFinal}%`}
          keterangan={`${totalFinal}/${totalNilai} nilai final · ${r.hitungan.mapel} mapel`}
          ikon={<CheckCircle2 className="size-5" />}
          nadaIkon="bg-emerald-500/12 text-emerald-600"
        />
        <KartuKpi
          href="/rapor"
          label="Kesiapan rapor"
          nilai={`${raporSiap}/${r.kelengkapan.length}`}
          keterangan={r.raporMenunggu ? `${r.raporMenunggu} kelas menunggu tinjauan` : "Semua pengajuan sudah ditinjau"}
          ikon={<ClipboardCheck className="size-5" />}
          nadaIkon="bg-violet-500/12 text-violet-600"
        />
        <KartuKpi
          href="/bawah-ambang"
          label="Siswa di bawah ambang"
          nilai={r.bawahAmbang.jumlahSiswa}
          keterangan={`${r.bawahAmbang.jumlahEntri} nilai mapel perlu perhatian`}
          ikon={<AlertTriangle className="size-5" />}
          nadaIkon={r.bawahAmbang.jumlahSiswa > 0 ? "bg-amber-500/15 text-amber-600" : "bg-emerald-500/12 text-emerald-600"}
        />
      </div>

      {r.raporMenunggu ? (
        <p className="rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-foreground">
          <strong>{r.raporMenunggu} rapor kelas</strong> menunggu tinjauan Kepala Sekolah.{" "}
          <Link href="/rapor" className="font-semibold text-blue-600 underline underline-offset-4">
            Buka kesiapan rapor
          </Link>
        </p>
      ) : null}

      {/* Baris Grafik 1: Tren Rata-Rata & Distribusi Nilai */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Tren rata-rata nilai per periode</CardTitle>
            <span className="text-xs text-muted-foreground">{r.cakupanLabel}</span>
          </CardHeader>
          <CardContent>
            <GrafikTren data={r.capaian.tren} periodeLabel={periodeLabel} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribusi nilai final siswa</CardTitle>
            <span className="text-xs text-muted-foreground">{periodeLabel}</span>
          </CardHeader>
          <CardContent>
            <GrafikDistribusi data={r.capaian.distribusiNilai} periodeLabel={periodeLabel} />
          </CardContent>
        </Card>
      </div>

      {/* Baris Grafik 2: Perbandingan Kesiapan Rapor antar Kelas & Proporsi Siswa Aktif/Nonaktif */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Perbandingan kesiapan rapor antar kelas</CardTitle>
            <Link href="/rapor" className="inline-flex min-h-9 items-center text-sm font-semibold text-blue-600 hover:underline">
              Kelola rapor
            </Link>
          </CardHeader>
          <CardContent>
            {r.kelengkapan.length === 0 ? (
              <Kosong judul="Belum ada kelas pada periode ini" />
            ) : (
              <ul className="divide-y">
                {r.kelengkapan.map((k) => (
                  <li key={k.kelasId} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto] sm:items-center">
                    <div className="min-w-0">
                      <Link href={`/klasemen?kelas=${encodeURIComponent(k.kelasId)}`} className="text-sm font-semibold hover:underline">
                        {k.kelas}
                      </Link>
                      <p className="text-xs text-muted-foreground">{k.program} · {k.final}/{k.total} nilai final</p>
                    </div>
                    <Bilah persen={k.persen} label={`Kelengkapan ${k.kelas}`} />
                    <Badge nada={nadaRapor(k.status)} className="justify-self-start">{LABEL_STATUS_RAPOR[k.status]}</Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Proporsi siswa aktif & nonaktif</CardTitle>
          </CardHeader>
          <CardContent>
            <GrafikDonatSiswa aktif={r.hitungan.siswaAktif} nonaktif={r.hitungan.siswaNonaktif} />
          </CardContent>
        </Card>
      </div>

      {/* Baris Bawah: Aktivitas Tindak Lanjut & Capaian per Mapel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <TindakLanjutTerbaru r={r} />

        <Card>
          <CardHeader>
            <CardTitle>Capaian per mata pelajaran</CardTitle>
            <Link href="/leger" className="inline-flex min-h-9 items-center text-sm font-semibold text-blue-600 hover:underline">
              Buka leger
            </Link>
          </CardHeader>
          <CardContent className="relative overflow-x-auto">
            <table className="w-full min-w-[380px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Mapel</th>
                  <th className="py-2 pr-3 text-right font-medium">Rata-rata</th>
                  <th className="py-2 text-right font-medium">Ketuntasan</th>
                </tr>
              </thead>
              <tbody>
                {r.capaian.perMapel.map((m) => (
                  <tr key={m.label} className="border-b last:border-0">
                    <td className="py-2 pr-3 font-medium">{m.label}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatNilai(m.rata)}</td>
                    <td className="py-2 text-right tabular-nums">
                      {m.persenTuntas === null ? (
                        <span className="text-xs text-amber-600">Ambang belum ada</span>
                      ) : (
                        `${m.persenTuntas}% (${m.istilah})`
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Guru({ r }: { r: Dengan<"mengajar"> }) {
  return (
    <div className="space-y-5">
      <KartuRingkas r={r} />
      {r.wali.length ? (
        <Card>
          <CardHeader>
            <CardTitle>Kelas binaan (wali kelas)</CardTitle>
            <Link href="/rapor" className="inline-flex min-h-9 items-center text-sm font-semibold text-blue-600 hover:underline">
              Kesiapan rapor
            </Link>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {r.wali.map((w) => (
                <li key={w.kelasId} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-center">
                  <p className="text-sm font-semibold">{w.kelas}</p>
                  <Bilah persen={w.persen} label={`Kelengkapan ${w.kelas}`} />
                  <Badge nada={nadaRapor(w.status)} className="justify-self-start">{LABEL_STATUS_RAPOR[w.status]}</Badge>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
      <Card>
        <CardHeader><CardTitle>Mapel dan kelas yang Anda ampu</CardTitle></CardHeader>
        <CardContent>
          {r.mengajar.length === 0 ? (
            <Kosong judul="Belum ada penugasan mengajar pada periode aktif" />
          ) : (
            <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {r.mengajar.map((m) => (
                <li key={`${m.mapelId}-${m.kelasId}`} className="rounded-xl border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold">{m.mapel}</p>
                      <p className="text-xs text-muted-foreground">{m.kelas} · {m.ambang ? `${m.ambang.istilah} ${formatNilai(m.ambang.nilai)}` : "Ambang belum ditetapkan"}</p>
                    </div>
                    {m.terkunci ? <Badge nada="info">Terkunci</Badge> : null}
                  </div>
                  <div className="mt-3"><Bilah persen={m.persen} label={`Nilai final ${m.mapel} ${m.kelas}`} /></div>
                  <p className="mt-2 text-xs text-muted-foreground">{m.final} final · {m.draf} draf · {m.kosong} belum diisi</p>
                  <Link href={`/nilai?mapel=${encodeURIComponent(m.mapelId)}&kelas=${encodeURIComponent(m.kelasId)}`} className="mt-3 inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold hover:bg-accent">
                    Buka lembar nilai
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
      <TindakLanjutTerbaru r={r} />
    </div>
  );
}

function FeedbackRingkas({ r }: { r: Ringkasan }) {
  if (!("feedbackTerbaru" in r) || !r.feedbackTerbaru) return null;
  if (r.peran !== "GURU" && r.peran !== "KEPALA_SEKOLAH") return null;
  return (
    <Card>
      <CardHeader>
        <CardTitle>Feedback terbaru</CardTitle>
        <Link href="/feedback" className="inline-flex min-h-9 items-center text-sm font-semibold text-blue-600 hover:underline">
          Buka feedback
        </Link>
      </CardHeader>
      <CardContent>
        {r.feedbackTerbaru.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada utas feedback pada periode ini.</p>
        ) : (
          <ul className="divide-y">
            {r.feedbackTerbaru.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <Link href="/feedback" className="min-w-0 text-sm hover:underline">
                  <span className="font-semibold">{f.subjek}</span>{" "}
                  <span className="text-muted-foreground">· {f.pengirimNama}{f.kelas ? ` · ${f.kelas}` : ""}</span>
                </Link>
                <Badge>{LABEL_STATUS_FEEDBACK[f.status]}</Badge>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

export function HalamanDasbor() {
  const [periodeId, setPeriodeId] = React.useState("");
  const [kelasId, setKelasId] = React.useState("");

  const query = React.useMemo(() => {
    const p = new URLSearchParams();
    if (periodeId) p.set("periode", periodeId);
    if (kelasId) p.set("kelas", kelasId);
    const qs = p.toString();
    return qs ? `/api/v1/ringkasan?${qs}` : "/api/v1/ringkasan";
  }, [periodeId, kelasId]);

  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Ringkasan>(query, { intervalMs: 15_000 });
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  if (!data.periode) {
    return (
      <>
        <KepalaHalaman
          judul="Dasbor akademik"
          deskripsi="Ringkasan capaian nilai, kesiapan rapor, dan tindak lanjut akademik SMK Tiara Nusa One"
          aksi={
            <Link
              href="/jadwal"
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border bg-card px-3.5 text-sm font-semibold text-foreground transition-colors hover:bg-accent"
            >
              <CalendarClock className="size-4" aria-hidden="true" />
              <span>Jadwal Pelajaran</span>
            </Link>
          }
        />
        <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <KartuKpi
              href="/klasemen"
              label="Total siswa aktif"
              nilai={0}
              keterangan="Menunggu periode aktif"
              ikon={<Users className="size-5 text-blue-500" />}
              nadaIkon="bg-blue-500/10"
            />
            <KartuKpi
              href="/leger"
              label="Kelengkapan nilai final"
              nilai="0%"
              keterangan="0 dari 0 entri nilai"
              ikon={<CheckCircle2 className="size-5 text-emerald-500" />}
              nadaIkon="bg-emerald-500/10"
            />
            <KartuKpi
              href="/rapor"
              label="Kesiapan rapor kelas"
              nilai="0/0"
              keterangan="Kelas disetujui atau terbit"
              ikon={<ClipboardCheck className="size-5 text-indigo-500" />}
              nadaIkon="bg-indigo-500/10"
            />
            <KartuKpi
              href="/bawah-ambang"
              label="Siswa di bawah kriteria"
              nilai={0}
              keterangan="Perlu tindak lanjut akademik"
              ikon={<AlertTriangle className="size-5 text-amber-500" />}
              nadaIkon="bg-amber-500/10"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Tren rata-rata nilai final</CardTitle>
              </CardHeader>
              <CardContent>
                <GrafikTren data={[]} periodeLabel="Periode aktif belum ditetapkan" />
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Status siswa terdaftar</CardTitle>
              </CardHeader>
              <CardContent>
                <GrafikDonatSiswa aktif={0} nonaktif={0} />
              </CardContent>
            </Card>
          </div>

          <Kosong judul="Periode aktif belum ditetapkan">
            Belum ada periode akademik yang aktif. Tetapkan periode semester aktif untuk mulai menampilkan grafik dan ringkasan nilai sekolah.
          </Kosong>
        </div>
      </>
    );
  }

  const notifCount = "notifikasiBelumDibaca" in data ? data.notifikasiBelumDibaca : 0;
  const cakupan = "cakupanLabel" in data ? data.cakupanLabel : "-";
  const bisaFilter = "capaian" in data && (data.opsiPeriode.length > 0 || data.opsiKelas.length > 0);
  const pptxParams = new URLSearchParams();
  if (periodeId || data.periode.id) pptxParams.set("periodeId", periodeId || data.periode.id);
  if (kelasId) pptxParams.set("kelasId", kelasId);
  const pptxUrl = `/api/v1/ringkasan/export-pptx?${pptxParams.toString()}`;

  return (
    <>
      <KepalaHalaman
        judul="Dasbor akademik"
        deskripsi={`${data.periode.label} · Cakupan: ${cakupan} · diperbarui ${formatJam(data.diperbarui)}`}
        aksi={
          <a
            href={pptxUrl}
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-primary px-3.5 text-sm font-semibold text-primary-foreground transition-colors hover:bg-zinc-800"
          >
            <Presentation className="size-4" aria-hidden="true" />
            <span>Unduh PowerPoint (.pptx)</span>
          </a>
        }
      >
        {data.isDataUji ? (
          <Badge nada="peringatan">Data Uji</Badge>
        ) : null}
      </KepalaHalaman>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

        {bisaFilter ? (
          <div className="flex flex-wrap items-center gap-2">
            {data.opsiPeriode.length > 1 ? (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>Periode</span>
                <select
                  aria-label="Filter periode"
                  value={periodeId || data.periode.id}
                  onChange={(e) => setPeriodeId(e.target.value)}
                  className="min-h-9 rounded-lg border bg-card px-2.5 text-xs font-medium text-foreground"
                >
                  {data.opsiPeriode.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}{p.aktif ? " (Aktif)" : ""}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
            {data.opsiKelas.length > 1 ? (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span>Kelas</span>
                <select
                  aria-label="Filter kelas"
                  value={kelasId}
                  onChange={(e) => setKelasId(e.target.value)}
                  className="min-h-9 rounded-lg border bg-card px-2.5 text-xs font-medium text-foreground"
                >
                  <option value="">Semua kelas</option>
                  {data.opsiKelas.map((k) => (
                    <option key={k.id} value={k.id}>
                      {k.nama}
                    </option>
                  ))}
                </select>
              </label>
            ) : null}
          </div>
        ) : null}
      </div>

      {notifCount > 0 ? (
        <p className="mb-4 rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-3 text-sm text-foreground">
          Anda memiliki <strong>{notifCount}</strong> notifikasi belum dibaca.{" "}
          <Link href="/notifikasi" className="font-semibold text-blue-600 underline underline-offset-4">
            Lihat notifikasi
          </Link>
        </p>
      ) : null}

      {"capaian" in data ? <Pimpinan r={data} /> : "mengajar" in data ? <Guru r={data} /> : (
        <div className="space-y-5">
          <KartuRingkas r={data} />
          <p className="text-sm text-muted-foreground">Akses BK di eRapor berfokus pada pemantauan nilai dan tindak lanjut akademik siswa.</p>
          <TindakLanjutTerbaru r={data} />
        </div>
      )}
      <div className="mt-5">
        <FeedbackRingkas r={data} />
      </div>
    </>
  );
}
