"use client";

import * as React from "react";
import { Plus, Trash2, UserCheck } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import type { daftarPenugasan } from "@/lib/layanan";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { GalatApi, panggil, useApi } from "../use-api";

type Data = Awaited<ReturnType<typeof daftarPenugasan>>;

export function HalamanPenugasan() {
  const [periodeId, setPeriodeId] = React.useState("");
  const url = `/api/v1/penugasan${periodeId ? `?periode=${encodeURIComponent(periodeId)}` : ""}`;
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<Data>(url);

  const [pesan, setPesan] = React.useState<{ ok: boolean; teks: string } | null>(null);
  const [sibuk, setSibuk] = React.useState(false);

  const [guruForm, setGuruForm] = React.useState({ nama: "", username: "", nip: "" });
  const [waliForm, setWaliForm] = React.useState({ kelasId: "", guruId: "", catatan: "" });
  const [pengampuForm, setPengampuForm] = React.useState({ kelasId: "", mapelId: "", guruId: "", catatan: "" });

  async function kirim(payload: Record<string, unknown>, okTeks: string) {
    setSibuk(true);
    setPesan(null);
    try {
      await panggil("/api/v1/penugasan", { method: "POST", body: JSON.stringify(payload) });
      setPesan({ ok: true, teks: okTeks });
      await muatUlang(false);
    } catch (e) {
      setPesan({ ok: false, teks: e instanceof GalatApi ? e.message : "Gagal menyimpan penugasan." });
    } finally {
      setSibuk(false);
    }
  }

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat && !data) return <Memuat />;
  if (!data) return <Kosong judul="Data penugasan belum tersedia" />;

  return (
    <>
      <KepalaHalaman
        judul="Guru & Wali Kelas"
        deskripsi="Kelola penautan akun SSO guru, penugasan wali kelas, dan guru pengampu per periode. Hanya Admin IT dan Kepala Sekolah yang dapat mengubah penugasan."
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

      {pesan ? (
        <p role={pesan.ok ? "status" : "alert"} className={`mb-4 rounded-xl border px-4 py-2.5 text-sm ${pesan.ok ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-red-200 bg-red-50 text-red-900"}`}>
          {pesan.teks}
        </p>
      ) : null}

      {data.opsiPeriode.length > 0 ? (
        <div className="mb-4 flex items-center gap-3">
          <label className="text-xs text-muted-foreground">
            Periode penugasan
            <select value={periodeId || data.periode?.id || ""} onChange={(e) => setPeriodeId(e.target.value)} className="mt-1 block min-h-10 rounded-lg border bg-card px-3 text-sm text-foreground">
              {data.opsiPeriode.map((p) => (
                <option key={p.id} value={p.id}>{p.label}{p.aktif ? " (Aktif)" : ""}</option>
              ))}
            </select>
          </label>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Daftar Guru Tertaut SSO ({data.guru.length})</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void kirim({ aksi: "simpan_guru", ...guruForm }, "Data guru SSO disimpan.").then(() => setGuruForm({ nama: "", username: "", nip: "" }));
              }}
              className="grid gap-2 rounded-xl border bg-muted/40 p-3 sm:grid-cols-2"
            >
              <input required value={guruForm.nama} onChange={(e) => setGuruForm({ ...guruForm, nama: e.target.value })} placeholder="Nama lengkap guru" className="min-h-10 rounded-lg border bg-card px-3 text-sm sm:col-span-2" />
              <input value={guruForm.username} onChange={(e) => setGuruForm({ ...guruForm, username: e.target.value })} placeholder="Username SSO (tanpa spasi)" className="min-h-10 rounded-lg border bg-card px-3 text-sm" />
              <input value={guruForm.nip} onChange={(e) => setGuruForm({ ...guruForm, nip: e.target.value })} placeholder="NIP (opsional)" className="min-h-10 rounded-lg border bg-card px-3 text-sm" />
              <Button type="submit" disabled={sibuk} className="sm:col-span-2">
                <Plus className="mr-1.5 size-4" aria-hidden="true" /> Daftarkan / tautkan guru SSO
              </Button>
            </form>
            {data.guru.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada guru terdaftar di eRapor.</p>
            ) : (
              <div className="max-h-80 overflow-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Nama</th>
                      <th className="px-3 py-2 font-medium">Username SSO</th>
                      <th className="px-3 py-2 text-right font-medium">Tugas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.guru.map((g) => (
                      <tr key={g.id} className="border-t">
                        <td className="px-3 py-2 font-medium">{g.nama}{g.nip ? <span className="block text-xs text-muted-foreground">NIP {g.nip}</span> : null}</td>
                        <td className="px-3 py-2 font-mono text-xs">{g.username ?? "–"}</td>
                        <td className="px-3 py-2 text-right text-xs">
                          {g.jumlahKelasWali > 0 ? <Badge nada="info" className="mr-1">{g.jumlahKelasWali} wali</Badge> : null}
                          <Badge nada="netral">{g.jumlahMapelDiampu} mapel</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Tetapkan Wali Kelas ({data.periode?.label ?? "Periode belum aktif"})</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {!data.periode ? (
              <Kosong judul="Periode aktif belum ditetapkan" />
            ) : (
              <>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void kirim({ aksi: "tetapkan_wali", periodeId: data.periode?.id, ...waliForm }, "Wali kelas diperbarui.").then(() => setWaliForm({ kelasId: "", guruId: "", catatan: "" }));
                  }}
                  className="grid gap-2 rounded-xl border bg-muted/40 p-3"
                >
                  <select required value={waliForm.kelasId} onChange={(e) => setWaliForm({ ...waliForm, kelasId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                    <option value="">Pilih kelas</option>
                    {data.kelas.map((k) => <option key={k.id} value={k.id}>{k.nama} ({k.program})</option>)}
                  </select>
                  <select value={waliForm.guruId} onChange={(e) => setWaliForm({ ...waliForm, guruId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                    <option value="">— Kosongkan wali kelas —</option>
                    {data.guru.map((g) => <option key={g.id} value={g.id}>{g.nama}{g.username ? ` (${g.username})` : ""}</option>)}
                  </select>
                  <input value={waliForm.catatan} onChange={(e) => setWaliForm({ ...waliForm, catatan: e.target.value })} placeholder="Catatan / dasar SK (opsional)" className="min-h-10 rounded-lg border bg-card px-3 text-sm" />
                  <Button type="submit" disabled={sibuk}>
                    <UserCheck className="mr-1.5 size-4" aria-hidden="true" /> Simpan wali kelas
                  </Button>
                </form>

                <div className="max-h-72 overflow-auto rounded-xl border">
                  <table className="w-full text-sm">
                    <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Kelas</th>
                        <th className="px-3 py-2 font-medium">Wali Kelas</th>
                        <th className="px-3 py-2 font-medium">Ditetapkan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.kelas.map((k) => {
                        const w = data.wali.find((x) => x.kelasId === k.id);
                        return (
                          <tr key={k.id} className="border-t">
                            <td className="px-3 py-2 font-medium">{k.nama}</td>
                            <td className="px-3 py-2">{w ? w.guruNama : <span className="text-xs text-amber-700">Belum ada</span>}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">{w?.ditetapkanOleh ? `${w.ditetapkanOleh}${w.ditetapkanPada ? ` · ${formatTanggalIso(w.ditetapkanPada)}` : ""}` : "–"}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {data.periode ? (
        <Card className="mt-5">
          <CardHeader><CardTitle className="text-base">Penugasan Guru Pengampu Mapel ({data.pengampu.length})</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            {data.mapel.length === 0 ? (
              <p className="text-sm text-muted-foreground">Belum ada mata pelajaran terdaftar di eRapor. Tambahkan atau migrasikan mata pelajaran terlebih dahulu agar penugasan pengampu dapat dipilih.</p>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void kirim({ aksi: "tetapkan_pengampu", periodeId: data.periode?.id, ...pengampuForm }, "Pengampu mapel disimpan.").then(() => setPengampuForm({ kelasId: "", mapelId: "", guruId: "", catatan: "" }));
                }}
                className="grid gap-2 rounded-xl border bg-muted/40 p-3 sm:grid-cols-2 lg:grid-cols-4"
              >
                <select required value={pengampuForm.kelasId} onChange={(e) => setPengampuForm({ ...pengampuForm, kelasId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                  <option value="">Pilih kelas</option>
                  {data.kelas.map((k) => <option key={k.id} value={k.id}>{k.nama}</option>)}
                </select>
                <select required value={pengampuForm.mapelId} onChange={(e) => setPengampuForm({ ...pengampuForm, mapelId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                  <option value="">Pilih mapel</option>
                  {data.mapel.map((m) => <option key={m.id} value={m.id}>{m.nama}</option>)}
                </select>
                <select required value={pengampuForm.guruId} onChange={(e) => setPengampuForm({ ...pengampuForm, guruId: e.target.value })} className="min-h-10 rounded-lg border bg-card px-3 text-sm">
                  <option value="">Pilih guru</option>
                  {data.guru.map((g) => <option key={g.id} value={g.id}>{g.nama}</option>)}
                </select>
                <Button type="submit" disabled={sibuk}>Tetapkan pengampu</Button>
              </form>
            )}

            {data.pengampu.length > 0 ? (
              <div className="max-h-72 overflow-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-muted text-left text-xs text-muted-foreground">
                    <tr>
                      <th className="px-3 py-2 font-medium">Kelas</th>
                      <th className="px-3 py-2 font-medium">Mapel</th>
                      <th className="px-3 py-2 font-medium">Guru Pengampu</th>
                      <th className="px-3 py-2 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.pengampu.map((p) => (
                      <tr key={`${p.kelasId}-${p.mapelId}`} className="border-t">
                        <td className="px-3 py-2">{p.kelasNama}</td>
                        <td className="px-3 py-2 font-medium">{p.mapelNama}</td>
                        <td className="px-3 py-2">{p.guruNama}</td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            disabled={sibuk}
                            onClick={() => void kirim({ aksi: "hapus_pengampu", periodeId: data.periode?.id, kelasId: p.kelasId, mapelId: p.mapelId }, "Penugasan pengampu dihapus.")}
                            className="inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-xs text-red-700 hover:bg-red-50"
                          >
                            <Trash2 className="size-3.5" aria-hidden="true" /> Hapus
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {data.riwayat.length > 0 ? (
        <Card className="mt-5">
          <CardHeader><CardTitle className="text-base">Riwayat Perubahan Penugasan</CardTitle></CardHeader>
          <CardContent>
            <ul className="space-y-2 text-xs">
              {data.riwayat.map((r) => (
                <li key={r.id} className="rounded-lg border bg-muted/30 px-3 py-2">
                  <span className="font-semibold">{r.jenis === "WALI_KELAS" ? "Wali kelas" : `Pengampu ${r.mapelNama ?? ""}`}</span> · {r.kelasNama} ({r.aksi}): {r.guruLamaNama ?? "–"} → <strong>{r.guruBaruNama ?? "–"}</strong>
                  <span className="block text-muted-foreground">Oleh {r.olehNama} · {formatTanggalIso(r.pada)} {formatJam(r.pada)}{r.catatan ? ` · ${r.catatan}` : ""}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </>
  );
}
