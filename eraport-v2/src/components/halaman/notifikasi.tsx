"use client";

import * as React from "react";
import { CheckCheck } from "lucide-react";
import { formatJam, formatTanggalIso } from "@/domain/kalender";
import { LABEL_JENIS_NOTIFIKASI, type Notifikasi } from "@/domain/notifikasi";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { KepalaHalaman, Kosong, Memuat, PesanGalat, StatusPembaruan } from "../status";
import { panggil, useApi } from "../use-api";

type DataNotif = { versi: number; belumDibaca: number; total: number; item: Notifikasi[]; diperbarui: string };

export function HalamanNotifikasi() {
  const { data, galat, memuat, diperbarui, gagalSinkron, muatUlang } = useApi<DataNotif>("/api/v1/notifikasi", { intervalMs: 15_000 });
  const [filter, setFilter] = React.useState<"semua" | "belum">("semua");
  const [kirim, setKirim] = React.useState(false);

  if (galat) return <PesanGalat galat={galat} coba={() => void muatUlang()} />;
  if (memuat || !data) return <Memuat />;

  const tampil = filter === "belum" ? data.item.filter((n) => !n.dibacaPada) : data.item;

  async function tandai(payload: { ids?: string[]; semua?: boolean }) {
    setKirim(true);
    try {
      await panggil("/api/v1/notifikasi", { method: "POST", body: JSON.stringify(payload) });
      await muatUlang(false);
    } finally {
      setKirim(false);
    }
  }

  return (
    <>
      <KepalaHalaman
        judul="Notifikasi"
        deskripsi={`${data.belumDibaca} belum dibaca dari ${data.total} notifikasi untuk akun Anda.`}
        aksi={
          data.belumDibaca > 0 ? (
            <Button disabled={kirim} onClick={() => void tandai({ semua: true })}>
              <CheckCheck className="mr-1.5 size-4" aria-hidden="true" /> Tandai semua dibaca
            </Button>
          ) : undefined
        }
      />
      <StatusPembaruan diperbarui={diperbarui} gagalSinkron={gagalSinkron} onMuatUlang={() => void muatUlang(false)} />

      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setFilter("semua")}
          aria-pressed={filter === "semua"}
          className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${filter === "semua" ? "bg-zinc-900 text-white" : "bg-card text-foreground"}`}
        >
          Semua ({data.total})
        </button>
        <button
          type="button"
          onClick={() => setFilter("belum")}
          aria-pressed={filter === "belum"}
          className={`min-h-10 rounded-lg border px-3 text-sm font-semibold ${filter === "belum" ? "bg-zinc-900 text-white" : "bg-card text-foreground"}`}
        >
          Belum dibaca ({data.belumDibaca})
        </button>
      </div>

      {tampil.length === 0 ? (
        <Kosong judul={filter === "belum" ? "Semua notifikasi sudah dibaca" : "Belum ada notifikasi"} />
      ) : (
        <ul className="space-y-3">
          {tampil.map((n) => (
            <li key={n.id} className={`rounded-2xl border p-4 ${n.dibacaPada ? "bg-card" : "border-blue-200 bg-blue-50/50"}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge nada={n.dibacaPada ? "netral" : "info"}>{LABEL_JENIS_NOTIFIKASI[n.jenis]}</Badge>
                    <span className="text-xs text-muted-foreground">{formatTanggalIso(n.dibuatPada)} {formatJam(n.dibuatPada)}</span>
                  </div>
                  <p className="mt-2 font-semibold">{n.judul}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">{n.ringkasan}</p>
                  <a href={n.tautan} className="mt-2 inline-flex min-h-9 items-center text-sm font-semibold underline underline-offset-4">
                    Buka halaman terkait
                  </a>
                </div>
                {!n.dibacaPada ? (
                  <Button varian="garis" disabled={kirim} onClick={() => void tandai({ ids: [n.id] })}>
                    Tandai dibaca
                  </Button>
                ) : (
                  <span className="text-xs text-muted-foreground">Sudah dibaca</span>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
