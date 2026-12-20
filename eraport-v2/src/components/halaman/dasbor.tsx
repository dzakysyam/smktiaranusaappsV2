"use client";

import * as React from "react";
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

function Tren({ data }: { data: { periode: string; rata: number | null }[] }) {
  const sah = data.filter((d) => d.rata !== null) as { periode: string; rata: number }[];
  if (sah.length < 2) return <p className="text-sm text-muted-foreground">Tren muncul setelah ada nilai final minimal dua periode.</p>;
  const min = Math.max(0, Math.floor(Math.min(...sah.map((d) => d.rata)) - 5));
  const max = Math.min(100, Math.ceil(Math.max(...sah.map((d) => d.rata)) + 5));
  const w = 520;
  const h = 150;
  const x = (i: number) => 40 + (i * (w - 70)) / (sah.length - 1);
  const y = (v: number) => 16 + ((max - v) * (h - 40)) / Math.max(1, max - min);
  return (
    <figure>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full" role="img" aria-label={`Tren rata-rata nilai final: ${sah.map((d) => `${d.periode} ${formatNilai(d.rata)}`).join(", ")}`}>
        <line x1="40" x2={w - 30} y1={h - 24} y2={h - 24} stroke="#e4e4e7" />
        <polyline fill="none" stroke="#18181b" strokeWidth="2" points={sah.map((d, i) => `${x(i)},${y(d.rata)}`).join(" ")} />
        {sah.map((d, i) => (
          <g key={d.periode}>
            <circle cx={x(i)} cy={y(d.rata)} r="4" fill="#18181b" />
            <text x={x(i)} y={y(d.rata) - 10} textAnchor="middle" fontSize="12" fill="#18181b">{formatNilai(d.rata)}</text>
            <text x={x(i)} y={h - 6} textAnchor="middle" fontSize="11" fill="#5f5f68">{d.periode.replace(" · Semester ", " ")}</text>
          </g>
        ))}
      </svg>
      <figcaption className="mt-1 text-xs text-muted-foreground">Rata-rata seluruh nilai akhir final siswa aktif per periode.</figcaption>
    </figure>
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
        <CardTitle>Tindak lanjut terbaru</CardTitle>
        <a href="/tindak-lanjut" className="inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">Lihat semua</a>
      </CardHeader>
      <CardContent>
        {r.tindakLanjut.terbaru.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada tindak lanjut tercatat.</p>
        ) : (
          <ul className="divide-y">
            {r.tindakLanjut.terbaru.map((t) => (
              <li key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <a href={`/tindak-lanjut/${t.id}`} className="min-w-0 text-sm">
                  <span className="font-semibold">{t.siswa}</span> <span className="text-muted-foreground">· {t.mapel}</span>
                </a>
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
  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Angka label="Kelas" nilai={r.hitungan.kelas} />
        <Angka label="Siswa aktif" nilai={r.hitungan.siswaAktif} />
        <Angka label="Guru" nilai={r.hitungan.guru} />
        <Angka label="Mapel diajarkan" nilai={r.hitungan.mapel} keterangan={r.ambang.belum ? `${r.ambang.belum} mapel belum punya ambang` : "Semua mapel punya ambang"} nada={r.ambang.belum ? "peringatan" : "sukses"} />
      </div>
      <KartuRingkas r={r} />
      {r.raporMenunggu ? (
        <p className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          {r.raporMenunggu} rapor kelas menunggu tinjauan Kepala Sekolah. <a href="/rapor" className="font-semibold underline underline-offset-4">Buka kesiapan rapor</a>
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <CardTitle>Kelengkapan nilai & kesiapan rapor per kelas</CardTitle>
        </CardHeader>
        <CardContent>
          {r.kelengkapan.length === 0 ? (
            <Kosong judul="Belum ada kelas pada periode ini" />
          ) : (
            <ul className="divide-y">
              {r.kelengkapan.map((k) => (
                <li key={k.kelasId} className="grid gap-2 grid-cols-1 py-3 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,2fr)_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold">{k.kelas}</p>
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
      <div className="grid gap-5 grid-cols-1 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Capaian per mapel</CardTitle></CardHeader>
          <CardContent className="relative overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead>
                <tr className="border-b text-left text-xs text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Mapel</th>
                  <th className="py-2 pr-3 text-right font-medium">Rata-rata</th>
                  <th className="py-2 text-right font-medium">Tuntas</th>
                </tr>
              </thead>
              <tbody>
                {r.capaian.perMapel.map((m) => (
                  <tr key={m.label} className="border-b last:border-0">
                    <td className="py-2 pr-3">{m.label}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{formatNilai(m.rata)}</td>
                    <td className="py-2 text-right tabular-nums">{m.persenTuntas === null ? <span className="text-xs text-amber-700">Ambang belum ada</span> : `${m.persenTuntas}% (${m.istilah})`}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Tren nilai per periode</CardTitle></CardHeader>
          <CardContent><Tren data={r.capaian.tren} /></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Rata-rata per program keahlian</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {r.capaian.perProgram.map((p) => (
                <li key={p.label} className="flex justify-between gap-3 py-2"><span>{p.label}</span><span className="tabular-nums">{formatNilai(p.rata)}</span></li>
              ))}
            </ul>
          </CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Rata-rata per kelas</CardTitle></CardHeader>
          <CardContent>
            <ul className="divide-y text-sm">
              {r.capaian.perKelas.map((p) => (
                <li key={p.label} className="flex justify-between gap-3 py-2"><span>{p.label}</span><span className="tabular-nums">{formatNilai(p.rata)}</span></li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>
      <TindakLanjutTerbaru r={r} />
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
            <a href="/rapor" className="inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">Kesiapan rapor</a>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {r.wali.map((w) => (
                <li key={w.kelasId} className="grid gap-2 grid-cols-1 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-center">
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
            <ul className="grid gap-3 grid-cols-1 md:grid-cols-2">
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
                  <a href={`/nilai?mapel=${encodeURIComponent(m.mapelId)}&kelas=${encodeURIComponent(m.kelasId)}`} className="mt-3 inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold">
                    Buka lembar nilai
                  </a>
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
        <a href="/feedback" className="inline-flex min-h-10 items-center text-sm font-semibold underline underline-offset-4">Buka feedback</a>
      </CardHeader>
      <CardContent>
        {r.feedbackTerbaru.length === 0 ? (
          <p className="text-sm text-muted-foreground">Belum ada utas feedback pada periode ini.</p>
        ) : (
          <ul className="divide-y">
            {r.feedbackTerbaru.map((f) => (
              <li key={f.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <a href="/feedback" className="min-w-0 text-sm">
                  <span className="font-semibold">{f.subjek}</span>{" "}
                  <span className="text-muted-foreground">· {f.pengirimNama}{f.kelas ? ` · ${f.kelas}` : ""}</span>
                </a>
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
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Ringkasan>("/api/v1/ringkasan", { intervalMs: 15_000 });
  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;
  if (!data.periode) {
    return (
      <>
        <KepalaHalaman judul="Dasbor akademik" />
        <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
        <Kosong judul="Periode aktif belum ditetapkan">Operator perlu mengimpor data dan menandai satu periode sebagai aktif.</Kosong>
      </>
    );
  }
  const notifCount = "notifikasiBelumDibaca" in data ? data.notifikasiBelumDibaca : 0;
  const cakupan = "cakupanLabel" in data ? data.cakupanLabel : "-";
  return (
    <>
      <KepalaHalaman
        judul="Dasbor akademik"
        deskripsi={`${data.periode.label} · Cakupan: ${cakupan} · diperbarui ${formatJam(data.diperbarui)}`}
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
      {notifCount > 0 ? (
        <p className="mb-4 rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
          Anda memiliki <strong>{notifCount}</strong> notifikasi belum dibaca.{" "}
          <a href="/notifikasi" className="font-semibold underline underline-offset-4">Lihat notifikasi</a>
        </p>
      ) : null}
      {"capaian" in data ? <Pimpinan r={data} /> : "mengajar" in data ? <Guru r={data} /> : (
        <div className="space-y-5">
          <KartuRingkas r={data} />
          <p className="text-sm text-muted-foreground">Akses BK di eRapor bersifat lihat. Cakupan tugas BK di eRapor menunggu konfirmasi sekolah.</p>
          <TindakLanjutTerbaru r={data} />
        </div>
      )}
      <div className="mt-5">
        <FeedbackRingkas r={data} />
      </div>
    </>
  );
}
