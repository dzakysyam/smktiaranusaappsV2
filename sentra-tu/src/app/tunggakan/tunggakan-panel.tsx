"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import type { ArrearSummaryRow } from "@/lib/student-recap";
import { FINANCE_TERM_MAP, STUDENT_STATUS_LABEL, formatRupiah } from "@/lib/ui-labels";
import { DataTable, type DataTableColumn, type DataTableFilter } from "@/app/data-table";
import { DownloadSimple } from "@/app/icons";

export function TunggakanPanel({
  actor,
  initialRows,
  initialTotals,
}: {
  actor: Actor | ClientActor;
  initialRows: ArrearSummaryRow[];
  initialTotals: {
    pangkalArrears: number;
    sppMonthsDue: number;
    sppArrears: number;
    kegiatanArrears: number;
    totalBilled?: number;
    totalPaid?: number;
    totalArrears: number;
  };
}) {
  const [rows, setRows] = useState<ArrearSummaryRow[]>(initialRows);
  const [totals, setTotals] = useState(initialTotals);
  const [jenis, setJenis] = useState("");
  const [tahunAjaran, setTahunAjaran] = useState("");
  const [loading, setLoading] = useState(false);

  const isPrincipal = actor.role === "principal";
  const sppStudentsCount = useMemo(() => rows.filter(r => r.sppMonthsDue > 0).length, [rows]);

  const firstRunRef = useRef(true);
  useEffect(() => {
    if (firstRunRef.current) {
      firstRunRef.current = false;
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const qs = new URLSearchParams();
        if (jenis) qs.set("jenis", jenis);
        if (tahunAjaran.trim()) qs.set("tahunAjaran", tahunAjaran.trim());
        const res = await fetch(`/api/loket/arrears?${qs.toString()}`, { signal: controller.signal });
        if (res.ok) {
          const json = await res.json();
          setRows(json.rows);
          setTotals(json.totals);
        }
      } catch {
        // dibatalkan oleh perubahan filter berikutnya
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [jenis, tahunAjaran]);

  const columns: DataTableColumn<ArrearSummaryRow>[] = useMemo(
    () => [
      {
        key: "nis",
        label: "NIS",
        priority: 1,
        sticky: "left",
        sortValue: r => r.nis,
        render: r => <strong className="num-col">{r.nis}</strong>,
      },
      {
        key: "nama",
        label: "Nama murid",
        priority: 1,
        sortValue: r => r.nama,
        render: r => (
          <div>
            <strong>{r.nama}</strong>
            <div className="muted" style={{ fontSize: "12px" }}>
              {r.rombel}, angkatan {r.angkatan}
            </div>
          </div>
        ),
      },
      {
        key: "status",
        label: "Status murid",
        priority: 2,
        sortValue: r => r.status,
        render: r => (
          <span className={`badge ${r.status === "AKTIF" ? "badge-success" : "badge-warning"}`}>
            {STUDENT_STATUS_LABEL[r.status] ?? r.status}
          </span>
        ),
      },
      {
        key: "pangkal",
        label: "Biaya SPMB",
        priority: 3,
        align: "right",
        sortValue: r => r.pangkalArrears,
        render: r => <span className="num-col">{formatRupiah(r.pangkalArrears)}</span>,
      },
      {
        key: "spp",
        label: "SPP",
        priority: 2,
        align: "right",
        sortValue: r => r.sppArrears,
        render: r => (
          <span className="num-col">
            {r.sppMonthsDue > 0 ? `${r.sppMonthsDue} bulan (${formatRupiah(r.sppArrears)})` : formatRupiah(0)}
          </span>
        ),
      },
      {
        key: "kegiatan",
        label: "Biaya Tahunan",
        priority: 3,
        align: "right",
        sortValue: r => r.kegiatanArrears,
        render: r => <span className="num-col">{formatRupiah(r.kegiatanArrears)}</span>,
      },
      {
        key: "paid",
        label: "Total pembayaran",
        priority: 2,
        align: "right",
        sortValue: r => r.totalPaid ?? 0,
        render: r => <span className="num-col">{formatRupiah(r.totalPaid ?? 0)}</span>,
      },
      {
        key: "total",
        label: FINANCE_TERM_MAP.arrears.uiLabel,
        priority: 1,
        align: "right",
        sortValue: r => r.totalArrears,
        render: r => <strong className="num-col">{formatRupiah(r.totalArrears)}</strong>,
      },
      {
        key: "aksi",
        label: "Aksi",
        priority: 1,
        sticky: "right",
        render: r => (
          <Link href={`/keuangan?studentId=${encodeURIComponent(r.studentId)}`} className="button-secondary dt-touch-btn">
            {isPrincipal ? "Lihat rincian" : "Catat pembayaran"}
          </Link>
        ),
      },
    ],
    [isPrincipal],
  );

  const filters: DataTableFilter<ArrearSummaryRow>[] = useMemo(
    () => [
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
      {
        key: "jurusan",
        label: "Jurusan",
        options: [
          { value: "TJKT", label: "TJKT" },
          { value: "MPLB", label: "MPLB" },
        ],
        match: (r, v) => r.jurusan === v,
      },
      {
        key: "status",
        label: "Status murid",
        options: [
          { value: "AKTIF", label: "Aktif" },
          { value: "LULUS", label: "Lulus" },
          { value: "KELUAR", label: "Keluar" },
          { value: "PINDAH", label: "Pindah" },
        ],
        match: (r, v) => r.status === v,
      },
    ],
    [],
  );

  return (
    <div className="module-stack">
      <div className="page-head">
        <div>
          <h1>Tunggakan murid</h1>
          <p className="sub-meta-line">
            {rows.length > 0
              ? `${rows.length} murid memiliki tagihan belum lunas, diurutkan dari nominal terbesar`
              : "Semua tagihan murid saat ini sudah lunas"}
          </p>
        </div>
        <a
          href={`/api/finance/export?scope=arrears${jenis ? `&jenis=${jenis}` : ""}${tahunAjaran ? `&tahunAjaran=${encodeURIComponent(tahunAjaran)}` : ""}`}
          download
          className="button-secondary dt-touch-btn"
        >
          <DownloadSimple size={15} weight="regular" aria-hidden="true" />
          <span>Unduh Excel</span>
        </a>
      </div>

      <section className="card">
        <div className="metric-hero-grid" style={{ marginTop: 0 }}>
          <div className="metric-hero-primary">
            <span className="metric-label">{FINANCE_TERM_MAP.arrears.uiLabel}</span>
            <strong className="metric-figure-lg num-col">{formatRupiah(totals.totalArrears)}</strong>
            <span className="metric-sub">
              {rows.length > 0 ? `Dari ${rows.length} murid di semua tingkat` : "Tidak ada tunggakan aktif"}
            </span>
          </div>
          <div className="metric-hero-support">
            <div className="metric-support-item">
              <span className="metric-label">Total pembayaran</span>
              <strong className="metric-figure-md num-col">{formatRupiah(totals.totalPaid ?? 0)}</strong>
            </div>
            <div className="metric-support-item">
              <span className="metric-label">Biaya SPMB</span>
              <strong className="metric-figure-md num-col">{formatRupiah(totals.pangkalArrears)}</strong>
            </div>
            <div className="metric-support-item">
              <span className="metric-label">SPP</span>
              <strong className="metric-figure-md num-col">{formatRupiah(totals.sppArrears)}</strong>
              <span className="metric-hint">
                {totals.sppMonthsDue > 0
                  ? `${totals.sppMonthsDue} bulan dari ${sppStudentsCount} murid`
                  : "Belum ada kekurangan SPP"}
              </span>
            </div>
            <div className="metric-support-item">
              <span className="metric-label">Biaya Tahunan</span>
              <strong className="metric-figure-md num-col">{formatRupiah(totals.kegiatanArrears)}</strong>
            </div>
          </div>
        </div>

        <div className="filter-bar-primary" style={{ marginTop: "1rem" }}>
          <label className="field-sm">
            Pembiayaan
            <select value={jenis} onChange={e => setJenis(e.target.value)}>
              <option value="">Semua pembiayaan</option>
              <option value="PANGKAL">Biaya SPMB</option>
              <option value="SPP">SPP</option>
              <option value="KEGIATAN">Biaya Tahunan</option>
            </select>
          </label>
          <label className="field-sm">
            Tahun ajaran
            <input
              value={tahunAjaran}
              onChange={e => setTahunAjaran(e.target.value)}
              placeholder="Contoh: 2026/2027"
            />
          </label>
          {jenis || tahunAjaran ? (
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              onClick={() => {
                setJenis("");
                setTahunAjaran("");
              }}
            >
              Atur ulang
            </button>
          ) : null}
        </div>
      </section>

      <section className="card">
        <DataTable
          rows={rows}
          rowKey={r => r.studentId}
          columns={columns}
          filters={filters}
          loading={loading}
          searchPlaceholder="Cari NIS, nama, atau rombel"
          searchMatch={(r, q) =>
            r.nis.toLowerCase().includes(q) ||
            r.nama.toLowerCase().includes(q) ||
            r.rombel.toLowerCase().includes(q)
          }
          urlPrefix="tunggakan"
          emptyMessage="Tidak ada tunggakan pada pilihan filter ini"
          emptyHint="Ubah filter pembiayaan atau tahun ajaran untuk memeriksa periode lain"
          caption="Daftar tunggakan semua murid"
        />
      </section>
    </div>
  );
}
