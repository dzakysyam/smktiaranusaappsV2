"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import type { PembiayaanJenis, TariffRuleRecord } from "@/lib/tariffs";
import { JENIS_LABEL, formatRupiah } from "@/lib/ui-labels";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/data-table";

export type SerializedTariff = Omit<TariffRuleRecord, "berlakuMulai" | "createdAt"> & {
  berlakuMulai: string;
  createdAt: string;
};

const rupiah = formatRupiah;

export function PengaturanPanel({
  initialTariffs,
}: {
  actor: Actor | ClientActor;
  initialTariffs: SerializedTariff[];
}) {
  const [tariffs, setTariffs] = useState<SerializedTariff[]>(initialTariffs);
  const [jenis, setJenis] = useState<PembiayaanJenis>("SPP");
  const [angkatan, setAngkatan] = useState("2026");
  const [tingkat, setTingkat] = useState("10");
  const [tahunAjaran, setTahunAjaran] = useState("2026/2027");
  const [jurusan, setJurusan] = useState<"" | "TJKT" | "MPLB">("");
  const [nominal, setNominal] = useState("");
  const [catatan, setCatatan] = useState("");

  const [genJenis, setGenJenis] = useState<PembiayaanJenis>("SPP");
  const [genAngkatan, setGenAngkatan] = useState("2026");
  const [genTingkat, setGenTingkat] = useState("10");
  const [genTahunAjaran, setGenTahunAjaran] = useState("2026/2027");
  const [genStartMonth, setGenStartMonth] = useState("");
  const [genPreview, setGenPreview] = useState<{
    targetStudentCount: number;
    newChargeCount: number;
    skippedExistingCount: number;
    missingTariffCount: number;
    totalNominal: number;
  } | null>(null);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const res = await fetch("/api/tariffs");
    if (res.ok) setTariffs(await res.json());
  }

  async function saveTariff(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/tariffs", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jenis,
          angkatan: Number(angkatan),
          tingkat: Number(tingkat) as 10 | 11 | 12,
          tahunAjaran: tahunAjaran.trim(),
          jurusan: jurusan || null,
          nominal: Number(nominal),
          catatan: catatan.trim() || null,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Tarif gagal disimpan");
        return;
      }
      setNotice(`Tarif ${jenis} tersimpan dan berlaku untuk ${json.applicableStudentCount} murid aktif`);
      setNominal("");
      setCatatan("");
      await refresh();
    } finally {
      setBusy(false);
    }
  }

  async function runGenerate(mode: "preview" | "commit") {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/charges/generate", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          jenis: genJenis,
          angkatan: Number(genAngkatan),
          tingkat: Number(genTingkat) as 10 | 11 | 12,
          tahunAjaran: genTahunAjaran.trim(),
          ...(genStartMonth ? { startMonth: genStartMonth } : {}),
          mode,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Penerbitan tagihan gagal diproses, periksa pilihan tarif lalu coba lagi");
        return;
      }
      if (mode === "preview") {
        setGenPreview(json);
      } else {
        setGenPreview(null);
        setNotice(`${json.createdCount} tagihan baru diterbitkan (${json.skippedExistingCount} sudah ada dilewati)`);
      }
    } finally {
      setBusy(false);
    }
  }

  const columns: DataTableColumn<SerializedTariff>[] = useMemo(
    () => [
      {
        key: "jenis",
        label: "Pembiayaan",
        priority: 1,
        sticky: "left",
        sortValue: r => r.jenis,
        render: r => <strong>{JENIS_LABEL[r.jenis] ?? r.jenis}</strong>,
      },
      {
        key: "tahunAjaran",
        label: "Tahun ajaran",
        priority: 1,
        sortValue: r => r.tahunAjaran,
        render: r => r.tahunAjaran,
      },
      {
        key: "target",
        label: "Angkatan & Kelas",
        priority: 2,
        sortValue: r => `${r.angkatan}-${r.tingkat}`,
        render: r => `Angkatan ${r.angkatan} · Kelas ${r.tingkat}${r.jurusan ? ` (${r.jurusan})` : " (Semua jurusan)"}`,
      },
      {
        key: "nominal",
        label: "Nominal",
        priority: 1,
        align: "right",
        sortValue: r => r.nominal,
        render: r => <strong>{rupiah(r.nominal)}</strong>,
      },
      {
        key: "catatan",
        label: "Catatan",
        priority: 3,
        render: r => r.catatan || "-",
      },
    ],
    [],
  );

  const filters: DataTableFilter<SerializedTariff>[] = useMemo(
    () => [
      {
        key: "jenis",
        label: "Jenis",
        options: [
          { value: "PANGKAL", label: "Pangkal" },
          { value: "SPP", label: "SPP" },
          { value: "KEGIATAN", label: "Kegiatan" },
        ],
        match: (r, v) => r.jenis === v,
      },
      {
        key: "tingkat",
        label: "Tingkat",
        options: [
          { value: "10", label: "Kelas 10" },
          { value: "11", label: "Kelas 11" },
          { value: "12", label: "Kelas 12" },
        ],
        match: (r, v) => String(r.tingkat) === v,
      },
    ],
    [],
  );

  return (
    <div className="module-stack">
      <div className="page-head">
        <div>
          <h1>Pengaturan tarif dan tagihan</h1>
          <p className="sub-meta-line">
            Tetapkan besaran Pangkal, SPP, dan Kegiatan per angkatan lalu terbitkan tagihan ke murid aktif
          </p>
        </div>
        <Link href="/master" className="button-secondary dt-touch-btn">
          Kelola penugasan Kepala TU
        </Link>
      </div>

      {error ? (
        <p role="alert" className="alert-banner">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="status-banner">
          {notice}
        </p>
      ) : null}

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Master tarif pembiayaan</h2>
            <p className="sub-meta-line">Mengubah tarif tidak mengubah tagihan yang sudah terbit sebelumnya</p>
          </div>
        </div>

        <form className="form-grid" onSubmit={saveTariff} style={{ marginBottom: "1.25rem" }}>
          <label>
            Jenis pembiayaan
            <select
              value={jenis}
              onChange={e => {
                const v = e.target.value as PembiayaanJenis;
                setJenis(v);
                if (v === "PANGKAL") setTingkat("10");
              }}
            >
              <option value="PANGKAL">Pangkal (Kelas 10)</option>
              <option value="SPP">SPP bulanan</option>
              <option value="KEGIATAN">Kegiatan tahunan</option>
            </select>
          </label>
          <label>
            Tahun ajaran
            <input
              required
              pattern="\d{4}/\d{4}"
              value={tahunAjaran}
              onChange={e => setTahunAjaran(e.target.value)}
              placeholder="2026/2027"
            />
          </label>
          <label>
            Angkatan
            <input
              required
              type="number"
              min="2015"
              max="2040"
              value={angkatan}
              onChange={e => setAngkatan(e.target.value)}
            />
          </label>
          <label>
            Tingkat kelas
            <select
              value={tingkat}
              disabled={jenis === "PANGKAL"}
              onChange={e => setTingkat(e.target.value)}
            >
              <option value="10">Kelas 10</option>
              <option value="11">Kelas 11</option>
              <option value="12">Kelas 12</option>
            </select>
          </label>
          <label>
            Jurusan (opsional)
            <select value={jurusan} onChange={e => setJurusan(e.target.value as "" | "TJKT" | "MPLB")}>
              <option value="">Semua jurusan</option>
              <option value="TJKT">TJKT</option>
              <option value="MPLB">MPLB</option>
            </select>
          </label>
          <label>
            Nominal (Rupiah)
            <input
              required
              type="number"
              min="1"
              step="1"
              value={nominal}
              onChange={e => setNominal(e.target.value)}
              placeholder="Contoh: 250000"
            />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Catatan (opsional)
            <input
              maxLength={200}
              value={catatan}
              onChange={e => setCatatan(e.target.value)}
              placeholder="Keterangan tarif pembiayaan"
            />
          </label>
          <div className="form-actions">
            <button type="submit" disabled={busy}>
              Simpan tarif
            </button>
          </div>
        </form>

        <DataTable
          rows={tariffs}
          rowKey={t => t.id}
          columns={columns}
          filters={filters}
          searchPlaceholder="Cari tahun ajaran atau catatan"
          searchMatch={(t, q) =>
            t.tahunAjaran.toLowerCase().includes(q) ||
            String(t.angkatan).includes(q) ||
            (t.catatan?.toLowerCase().includes(q) ?? false)
          }
          urlPrefix="tarif"
          emptyMessage="Belum ada tarif pembiayaan yang disimpan"
          emptyHint="Tambahkan tarif Pangkal, SPP, atau Kegiatan pada form di atas"
          caption="Daftar master tarif pembiayaan"
        />
      </section>

      <section className="card">
        <div className="card-head">
          <div>
            <h2>Terbitkan tagihan massal</h2>
            <p className="sub-meta-line">Tagihan yang sudah ada akan dilewati otomatis, tinjau jumlahnya dulu sebelum diterbitkan</p>
          </div>
        </div>
        <div className="form-grid">
          <label>
            Jenis pembiayaan
            <select
              value={genJenis}
              onChange={e => {
                const v = e.target.value as PembiayaanJenis;
                setGenJenis(v);
                if (v === "PANGKAL") setGenTingkat("10");
              }}
            >
              <option value="PANGKAL">Pangkal</option>
              <option value="SPP">SPP (12 bulan Juli-Juni)</option>
              <option value="KEGIATAN">Kegiatan (per tahun ajaran)</option>
            </select>
          </label>
          <label>
            Tahun ajaran
            <input
              required
              value={genTahunAjaran}
              onChange={e => setGenTahunAjaran(e.target.value)}
            />
          </label>
          <label>
            Angkatan
            <input
              required
              type="number"
              value={genAngkatan}
              onChange={e => setGenAngkatan(e.target.value)}
            />
          </label>
          <label>
            Tingkat kelas
            <select
              value={genTingkat}
              disabled={genJenis === "PANGKAL"}
              onChange={e => setGenTingkat(e.target.value)}
            >
              <option value="10">Kelas 10</option>
              <option value="11">Kelas 11</option>
              <option value="12">Kelas 12</option>
            </select>
          </label>
          {genJenis === "SPP" ? (
            <label>
              Mulai bulan (opsional, YYYY-MM)
              <input
                value={genStartMonth}
                onChange={e => setGenStartMonth(e.target.value)}
                placeholder="Kosongkan untuk 12 bulan penuh"
              />
            </label>
          ) : null}
          <div className="form-actions">
            <button type="button" className="button-secondary" disabled={busy} onClick={() => void runGenerate("preview")}>
              Pratinjau tagihan
            </button>
            {genPreview && genPreview.newChargeCount > 0 ? (
              <button type="button" disabled={busy} onClick={() => void runGenerate("commit")}>
                Terbitkan {genPreview.newChargeCount} tagihan ({rupiah(genPreview.totalNominal)})
              </button>
            ) : null}
          </div>
        </div>

        {genPreview ? (
          <p className="empty-state" style={{ marginTop: "0.85rem" }}>
            Murid aktif sasaran: {genPreview.targetStudentCount} · Tagihan baru: {genPreview.newChargeCount} · Sudah ada dilewati:{" "}
            {genPreview.skippedExistingCount} · Tanpa tarif: {genPreview.missingTariffCount} · Total nominal: {rupiah(genPreview.totalNominal)}
          </p>
        ) : null}
      </section>
    </div>
  );
}
