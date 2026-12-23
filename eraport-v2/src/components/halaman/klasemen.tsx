"use client";

/**
 * Klasemen akademik real-time: dihitung ulang di server dari nilai final; halaman memeriksa perubahan tiap
 * 15 detik (berhenti saat tab tersembunyi, memakai ETag/304). Bukan informasi publik: akses dibatasi peran.
 */
import * as React from "react";
import { formatJam } from "@/domain/kalender";
import type { klasemen } from "@/lib/layanan";
import { formatNilai } from "@/lib/utils";
import { Badge } from "../ui/badge";
import { LeaderboardCard } from "../ui/leaderboard-card";
import { Kosong, KepalaHalaman, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { useApi } from "../use-api";

type Data = NonNullable<Awaited<ReturnType<typeof klasemen>>>;
const SELANG = 15_000;

export function HalamanKlasemen() {
  const [cakupan, setCakupan] = React.useState<"program" | "kelas">("program");
  const [nilai, setNilai] = React.useState("");
  const [tingkat, setTingkat] = React.useState("");
  const [periode, setPeriode] = React.useState("");
  const q = new URLSearchParams({
    cakupan,
    ...(nilai ? { nilai } : {}),
    ...(cakupan === "program" && tingkat ? { tingkat } : {}),
    ...(periode ? { periode } : {}),
  });
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data & { kosong?: true }>(`/api/v1/klasemen?${q}`, { intervalMs: SELANG });
  const [umumkan, setUmumkan] = React.useState("");
  const posisiLama = React.useRef<number | null>(null);

  React.useEffect(() => {
    const p = data?.saya?.peringkat ?? null;
    if (posisiLama.current !== null && p !== null && p !== posisiLama.current) setUmumkan(`Peringkat kamu berubah menjadi ${p}.`);
    posisiLama.current = p;
  }, [data?.saya?.peringkat]);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat && !data) return <Memuat />;
  if (!data || data.kosong) return <Kosong judul="Periode aktif belum ditetapkan" />;

  const siswa = data.pilihan === null;
  const opsiNilai = data.pilihan ? (cakupan === "kelas" ? data.pilihan.kelas : data.pilihan.program) : [];
  const bisaPilihJurusan = Boolean(data.pilihan && data.pilihan.program.length > 0);
  const opsiTingkat = data.pilihan?.tingkat ?? [];

  return (
    <>
      <KepalaHalaman
        judul="Klasemen akademik"
        deskripsi={
          siswa
            ? "Posisimu dihitung per jurusan dan periode aktif. Nilai pribadi siswa lain tidak ditampilkan."
            : "Peringkat dipisahkan per jurusan dan periode aktif. Dihitung dari nilai akhir final."
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />
      <p className="sr-only" aria-live="polite">{umumkan}</p>

      {siswa ? (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCakupan("program")}
            className={`min-h-10 rounded-lg border px-3.5 text-sm font-medium ${cakupan === "program" ? "bg-zinc-900 text-white" : "bg-card text-foreground hover:bg-muted"}`}
          >
            Jurusan saya
          </button>
          <button
            type="button"
            onClick={() => setCakupan("kelas")}
            className={`min-h-10 rounded-lg border px-3.5 text-sm font-medium ${cakupan === "kelas" ? "bg-zinc-900 text-white" : "bg-card text-foreground hover:bg-muted"}`}
          >
            Kelas saya
          </button>
          {data.waliKelas ? (
            <span className="ml-auto text-xs text-muted-foreground">Wali kelas: <strong className="text-foreground">{data.waliKelas}</strong></span>
          ) : null}
        </div>
      ) : (
        <fieldset className="mb-4 flex flex-wrap items-end gap-3">
          <legend className="sr-only">Cakupan pembanding</legend>
          {bisaPilihJurusan ? (
            <label className="text-xs text-muted-foreground">Bandingkan per
              <select value={cakupan} onChange={(e) => { setCakupan(e.target.value as "program" | "kelas"); setNilai(""); setTingkat(""); }} className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground">
                <option value="program">Jurusan (terpisah)</option>
                <option value="kelas">Kelas</option>
              </select>
            </label>
          ) : null}
          {opsiNilai.length ? (
            <label className="text-xs text-muted-foreground">{cakupan === "kelas" ? "Kelas" : "Jurusan"}
              <select value={nilai || data.nilaiCakupan} onChange={(e) => { setNilai(e.target.value); setTingkat(""); }} className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground">
                {opsiNilai.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          ) : null}
          {cakupan === "program" && opsiTingkat.length > 0 ? (
            <label className="text-xs text-muted-foreground">Tingkat (opsional)
              <select value={tingkat} onChange={(e) => setTingkat(e.target.value)} className="mt-1 block min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground">
                <option value="">Semua tingkat di jurusan ini</option>
                {opsiTingkat.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
          ) : null}
        </fieldset>
      )}

      <div className="grid gap-5 grid-cols-1 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <LeaderboardCard
          title={`Klasemen ${data.labelCakupan}`}
          fromDate={data.periode.mulai || data.periode.label}
          toDate={data.periode.selesai || data.periode.label}
          runOptions={data.periodeTersedia}
          selectedRunId={data.periode.id}
          onRunChange={setPeriode}
          currentUserId={data.saya?.siswaId}
          badge={<Badge nada="peringatan">BELUM RESMI</Badge>}
          podiumRankings={data.podium.map((p) => ({ userId: p.siswaId, userName: p.nama, rank: p.peringkat, value: p.rataRata }))}
          rankings={data.daftar ? data.daftar.map((p) => ({ userId: p.siswaId, rank: p.peringkat, userName: p.nama, byline: `${p.kelasNama} · ${p.program}`, value: p.rataRata, displayed: true })) : null}
        >
          {siswa ? (
            <div className="rounded-xl border-2 border-zinc-900 bg-zinc-50 p-4" aria-label="Posisi kamu">
              {data.saya ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted-foreground">Posisi kamu</p>
                    <p className="text-2xl font-semibold tabular-nums">{data.saya.peringkat} <span className="text-base font-normal text-muted-foreground">dari {data.jumlahDiperingkat}</span></p>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted-foreground">Rata-rata mapel wajib</p>
                    <p className="text-lg font-semibold tabular-nums">{formatNilai(data.saya.rataRata)}</p>
                  </div>
                </div>
              ) : (
                <p className="text-sm">
                  Kamu belum masuk klasemen karena {data.sayaBelumLengkap ? `${data.sayaBelumLengkap} nilai mapel wajib belum final` : "nilai mapel wajib belum lengkap"}. Posisimu tampil setelah semua nilai final.
                </p>
              )}
            </div>
          ) : null}
        </LeaderboardCard>

        <aside className="space-y-4">
          <section className="rounded-2xl border bg-card p-5" aria-labelledby="judul-rumus">
            <h2 id="judul-rumus" className="font-semibold">Cara menghitung</h2>
            <p className="mt-1 text-sm">{data.rumus.judul} <span className="text-xs text-muted-foreground">({data.rumus.kode})</span></p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
              {data.rumus.aturan.map((a) => <li key={a}>{a}</li>)}
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Label BELUM RESMI tetap tampil sampai rumus dan cakupan disetujui sekolah.</p>
          </section>
          <section className="rounded-2xl border bg-card p-5" aria-labelledby="judul-data">
            <h2 id="judul-data" className="font-semibold">Kelengkapan data</h2>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-y-1.5 text-sm">
              <dt className="text-muted-foreground">Periode</dt><dd className="text-right">{data.periode.label}</dd>
              <dt className="text-muted-foreground">Cakupan</dt><dd className="text-right">{data.labelCakupan}</dd>
              <dt className="text-muted-foreground">Diperingkat</dt><dd className="text-right tabular-nums">{data.jumlahDiperingkat} siswa</dd>
              <dt className="text-muted-foreground">Nilai belum lengkap</dt><dd className="text-right tabular-nums">{data.belumLengkap} siswa</dd>
              <dt className="text-muted-foreground">Tidak aktif (tidak dihitung)</dt><dd className="text-right tabular-nums">{data.tidakAktif} siswa</dd>
              <dt className="text-muted-foreground">Dihitung</dt><dd className="text-right">{formatJam(data.dihitungPada)}</dd>
              <dt className="text-muted-foreground">Diperiksa</dt><dd className="text-right">{diperbarui ? formatJam(diperbarui.toISOString()) : "–"}</dd>
            </dl>
            {data.wajibBelumTerkonfirmasi ? (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">Status wajib/pilihan sebagian mapel masih hasil impor dan belum dikonfirmasi sekolah.</p>
            ) : null}
            <p className="mt-3 text-xs text-muted-foreground">Halaman memeriksa perubahan nilai final setiap 15 detik selama tab terbuka.</p>
          </section>
        </aside>
      </div>
    </>
  );
}
