"use client";

import { useEffect, useMemo, useState } from "react";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { formatTimeWib } from "@/lib/data-table-utils";
import {
  FINANCE_TERM_MAP,
  JENIS_LABEL,
  PAYMENT_STATUS_LABEL,
  STUDENT_PAYMENT_STATUS_LABEL,
  STUDENT_STATUS_LABEL,
  formatMonthLong,
  formatRupiah,
} from "@/lib/ui-labels";
import type { StudentRecord } from "@/lib/students";
import type { OpenChargeItem, CounterPaymentRecord } from "@/lib/counter-payments";
import type { SppAcademicGrid } from "@/lib/student-recap";
import { DataTable, type DataTableColumn } from "./data-table";
import { DownloadSimple, Printer } from "./icons";
import { SentraRobotPoster } from "@/components/robot/SentraRobotPoster";

type PublicPaymentRow = Omit<CounterPaymentRecord, "recordedBy" | "verifiedBy" | "voidedBy" | "buktiPath"> & {
  buktiPath?: string | null;
  hasProof?: boolean;
  recordedByMe?: boolean;
};

type StudentRecapPayload = {
  recap: {
    student: {
      id: string;
      nis: string;
      nama: string;
      angkatan: number;
      jurusan: string;
      tingkat: number;
      rombel: string;
      status: string;
    };
    totals: { billed: number; paid: number; remaining: number; percentText: string };
    byJenis: { jenis: string; billed: number; paid: number; remaining: number; status: string }[];
    sppGrids: SppAcademicGrid[];
    carriedOverArrears: { tingkat: number; label: string; remaining: number }[];
  };
};

const statusCls = (status: string) =>
  status === "DITERIMA" || status === "VERIFIED"
    ? "badge-success"
    : status === "DIBATALKAN" || status === "VOIDED" || status === "REJECTED"
      ? "badge-danger"
      : "badge-warning";

function displayPayStatus(raw: string): string {
  return STUDENT_PAYMENT_STATUS_LABEL[raw as keyof typeof STUDENT_PAYMENT_STATUS_LABEL] ?? raw;
}

export function LoketPanel({ actor }: { actor: Actor | ClientActor }) {
  const isHead = isTuHead(actor.role);
  const [searchQ, setSearchQ] = useState("");
  const [searchDone, setSearchDone] = useState(false);
  const [matches, setMatches] = useState<StudentRecord[]>([]);
  const [selectedId, setSelectedId] = useState("");
  const [recap, setRecap] = useState<StudentRecapPayload["recap"] | null>(null);
  const [openCharges, setOpenCharges] = useState<OpenChargeItem[]>([]);
  const [studentPayments, setStudentPayments] = useState<PublicPaymentRow[]>([]);
  const [selectedChargeIds, setSelectedChargeIds] = useState<string[]>([]);
  const [nominal, setNominal] = useState("");
  const [metode, setMetode] = useState<"TUNAI" | "TRANSFER">("TUNAI");
  const [reference, setReference] = useState("");
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<{
    period: string;
    billed: number;
    paid: number;
    remaining: number;
    status: string;
  } | null>(null);
  const [lastReceipt, setLastReceipt] = useState<PublicPaymentRow | null>(null);

  const [todayPayments, setTodayPayments] = useState<PublicPaymentRow[]>([]);
  const [voidReasons, setVoidReasons] = useState<Record<string, string>>({});
  const [confirmVoidId, setConfirmVoidId] = useState<string | null>(null);
  const [todayUpdated, setTodayUpdated] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function selectStudent(id: string) {
    setSelectedId(id);
    setError("");
    setSelectedMonth(null);
    const [rRes, pRes] = await Promise.all([
      fetch(`/api/loket/recap/students/${encodeURIComponent(id)}`),
      fetch(`/api/loket/payments?studentId=${encodeURIComponent(id)}`),
    ]);
    if (rRes.ok) {
      const rJson = (await rRes.json()) as StudentRecapPayload;
      setRecap(rJson.recap);
    }
    if (pRes.ok) {
      const pJson = (await pRes.json()) as {
        charges: OpenChargeItem[];
        payments: PublicPaymentRow[];
      };
      setOpenCharges(pJson.charges.filter(c => c.remaining > 0));
      setStudentPayments(pJson.payments);
      setSelectedChargeIds([]);
    }
  }

  async function loadToday() {
    const res = await fetch("/api/loket/payments");
    if (res.ok) {
      setTodayPayments(await res.json());
      setTodayUpdated(formatTimeWib());
    }
  }

  useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const sid = sp.get("studentId");
    if (!sid) return;
    let active = true;
    void Promise.all([
      fetch(`/api/loket/recap/students/${encodeURIComponent(sid)}`),
      fetch(`/api/loket/payments?studentId=${encodeURIComponent(sid)}`),
    ]).then(async ([rRes, pRes]) => {
      if (!active) return;
      setSelectedId(sid);
      if (rRes.ok) {
        const rJson = (await rRes.json()) as StudentRecapPayload;
        if (active) setRecap(rJson.recap);
      }
      if (pRes.ok) {
        const pJson = (await pRes.json()) as {
          charges: OpenChargeItem[];
          payments: CounterPaymentRecord[];
        };
        if (active) {
          setOpenCharges(pJson.charges.filter(c => c.remaining > 0));
          setStudentPayments(pJson.payments);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  async function findStudents(q: string) {
    setError("");
    const res = await fetch(`/api/students?q=${encodeURIComponent(q.trim())}`);
    if (!res.ok) {
      setError("Pencarian murid belum berhasil dimuat, silakan coba lagi");
      return;
    }
    const list = (await res.json()) as StudentRecord[];
    setMatches(list);
    setSearchDone(true);
    if (list.length === 1) {
      await selectStudent(list[0].id);
    }
  }

  async function submitCounterPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setError("");
    setNotice("");
    setBusy(true);
    try {
      let res: Response;
      if (proofFile) {
        const fd = new FormData();
        fd.append("studentId", selectedId);
        fd.append("amount", String(Number(nominal)));
        fd.append("metode", metode);
        if (reference.trim()) fd.append("reference", reference.trim());
        for (const cid of selectedChargeIds) fd.append("chargeIds", cid);
        fd.append("proof", proofFile);
        res = await fetch("/api/loket/payments", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/loket/payments", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            studentId: selectedId,
            ...(selectedChargeIds.length > 0 ? { chargeIds: selectedChargeIds } : {}),
            amount: Number(nominal),
            metode,
            ...(reference.trim() ? { reference: reference.trim() } : {}),
          }),
        });
      }
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Pembayaran gagal dicatat, periksa nominal lalu coba lagi");
        return;
      }
      setLastReceipt(json);
      setNotice(`Pembayaran ${formatRupiah(json.amount)} tercatat pada kwitansi ${json.receiptNo}`);
      setNominal("");
      setReference("");
      setProofFile(null);
      await selectStudent(selectedId);
      if (isHead) await loadToday();
    } finally {
      setBusy(false);
    }
  }

  async function handleVoid(paymentId: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/loket/payments/${encodeURIComponent(paymentId)}/void`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reason: (voidReasons[paymentId] ?? "").trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Pembatalan kwitansi gagal diproses, pastikan alasan sudah diisi");
        return;
      }
      setConfirmVoidId(null);
      setNotice(`Kwitansi ${json.receiptNo} dibatalkan dan tunggakan murid kembali tercatat`);
      await loadToday();
      if (selectedId) await selectStudent(selectedId);
    } finally {
      setBusy(false);
    }
  }

  const todayColumns: DataTableColumn<PublicPaymentRow>[] = useMemo(
    () => [
      {
        key: "receiptNo",
        label: "Kwitansi",
        priority: 1,
        sticky: "left",
        sortValue: p => p.receiptNo,
        render: p => <strong className="num-col">{p.receiptNo}</strong>,
      },
      {
        key: "murid",
        label: "Murid",
        priority: 1,
        sortValue: p => p.studentNama ?? p.studentNis ?? "",
        render: p => (
          <div>
            <strong>{p.studentNama || p.studentNis || "-"}</strong>
            <div className="muted" style={{ fontSize: "12px" }}>
              {p.studentRombel || "-"}, {p.metode === "TRANSFER" ? "Transfer" : "Tunai"}
            </div>
          </div>
        ),
      },
      {
        key: "amount",
        label: "Nominal",
        priority: 1,
        align: "right",
        sortValue: p => p.amount,
        render: p => <strong className="num-col">{formatRupiah(p.amount)}</strong>,
      },
      {
        key: "status",
        label: "Status",
        priority: 2,
        render: p => (
          <span className={`badge ${statusCls(p.status)}`}>
            {PAYMENT_STATUS_LABEL[p.status] ?? p.status}
          </span>
        ),
      },
      ...(isHead
        ? [
            {
              key: "void",
              label: "Pembatalan",
              priority: 1 as const,
              sticky: "right" as const,
              render: (p: PublicPaymentRow) => {
                if (p.status !== "DITERIMA" && p.status !== "VERIFIED") {
                  return <span className="muted">{p.reason || "-"}</span>;
                }
                const confirming = confirmVoidId === p.id;
                const studentLabel = p.studentNama || p.studentNis || "murid ini";
                return confirming ? (
                  <div className="confirm-inline">
                    <p className="confirm-inline-text">
                      Batalkan kwitansi {p.receiptNo} senilai {formatRupiah(p.amount)}? Tunggakan {studentLabel} akan kembali
                    </p>
                    <input
                      autoComplete="off"
                      maxLength={200}
                      aria-label="Alasan pembatalan kwitansi"
                      value={voidReasons[p.id] ?? ""}
                      onChange={e => setVoidReasons(s => ({ ...s, [p.id]: e.target.value }))}
                      placeholder="Tuliskan alasan pembatalan"
                    />
                    <div className="action-group">
                      <button
                        type="button"
                        className="button-danger dt-touch-btn"
                        disabled={busy}
                        onClick={() => void handleVoid(p.id)}
                      >
                        Batalkan kwitansi
                      </button>
                      <button
                        type="button"
                        className="button-secondary dt-touch-btn"
                        onClick={() => setConfirmVoidId(null)}
                      >
                        Tutup
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="button-danger dt-touch-btn"
                    onClick={() => setConfirmVoidId(p.id)}
                  >
                    Batalkan kwitansi
                  </button>
                );
              },
            },
          ]
        : []),
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isHead, confirmVoidId, voidReasons, busy],
  );

  return (
    <div className="module-stack">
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
            <h2>Cari murid</h2>
            <p className="sub-meta-line">Pembayaran yang dicatat di loket langsung mengurangi tunggakan</p>
          </div>
        </div>

        <form
          className="form-inline"
          onSubmit={e => {
            e.preventDefault();
            void findStudents(searchQ);
          }}
        >
          <label className="field-md">
            NIS atau nama murid
            <input
              autoComplete="off"
              value={searchQ}
              onChange={e => setSearchQ(e.target.value)}
              placeholder="Cari NIS atau nama"
            />
          </label>
          <button type="submit">Cari murid</button>
        </form>

        {matches.length > 0 ? (
          <div className="toolbar-inline" style={{ marginTop: "0.85rem" }}>
            {matches.slice(0, 8).map(m => (
              <button
                key={m.id}
                type="button"
                className={selectedId === m.id ? "dt-touch-btn" : "button-secondary dt-touch-btn"}
                onClick={() => void selectStudent(m.id)}
              >
                {m.nis} · {m.nama} ({m.rombel})
              </button>
            ))}
          </div>
        ) : searchDone ? (
          <div className="dt-state dt-state-empty dt-state-with-robot" style={{ marginTop: "0.85rem" }}>
            <SentraRobotPoster expression="shrug" size="sm" staticOnly />
            <div>
              <strong>Murid tidak ditemukan</strong>
              <p>Periksa kembali NIS atau ejaan nama murid lalu cari ulang</p>
            </div>
          </div>
        ) : null}
      </section>

      {recap ? (
        <>
          <section className="card">
            <div className="card-head">
              <div>
                <h2>
                  {recap.student.nama} ({recap.student.nis})
                </h2>
                <p className="sub-meta-line">
                  {recap.student.rombel}, angkatan {recap.student.angkatan}, status{" "}
                  {(STUDENT_STATUS_LABEL[recap.student.status] ?? recap.student.status).toLowerCase()}
                </p>
              </div>
              <div className="action-group">
                <a
                  href={`/api/finance/export?scope=student&studentId=${encodeURIComponent(recap.student.id)}`}
                  download
                  className="button-secondary dt-touch-btn"
                >
                  <DownloadSimple size={15} weight="regular" aria-hidden="true" />
                  <span>Unduh Excel</span>
                </a>
                <button type="button" className="button-secondary dt-touch-btn" onClick={() => window.print()}>
                  <Printer size={15} weight="regular" aria-hidden="true" />
                  <span>Cetak rekap</span>
                </button>
              </div>
            </div>

            {recap.carriedOverArrears.length > 0 ? (
              <div className="dt-chips" style={{ marginBottom: "0.85rem" }}>
                {recap.carriedOverArrears.map(c => (
                  <span key={c.tingkat} className="badge badge-warning">
                    {c.label}: {formatRupiah(c.remaining)}
                  </span>
                ))}
              </div>
            ) : null}

            <div className="metric-hero-grid">
              <div className="metric-hero-primary">
                <span className="metric-label">{FINANCE_TERM_MAP.arrears.uiLabel}</span>
                <strong className="metric-figure-lg num-col">{formatRupiah(recap.totals.remaining)}</strong>
                <span className="metric-sub">
                  {recap.totals.billed > 0
                    ? `${recap.totals.percentText.replace(".", ",")} lunas (${formatRupiah(recap.totals.paid)} dari ${formatRupiah(recap.totals.billed)})`
                    : "Belum ada tagihan"}
                </span>
              </div>
              <div className="metric-hero-support metric-hero-support-2">
                <div className="metric-support-item">
                  <span className="metric-label">{FINANCE_TERM_MAP.billed.uiLabel}</span>
                  <strong className="metric-figure-md num-col">{formatRupiah(recap.totals.billed)}</strong>
                </div>
                <div className="metric-support-item">
                  <span className="metric-label">{FINANCE_TERM_MAP.received.uiLabel}</span>
                  <strong className="metric-figure-md num-col">{formatRupiah(recap.totals.paid)}</strong>
                </div>
              </div>
            </div>

            <div className="scroll" style={{ marginTop: "1rem" }}>
              <table>
                <thead>
                  <tr>
                    <th>Pembiayaan</th>
                    <th className="num-col">{FINANCE_TERM_MAP.billed.uiLabel}</th>
                    <th className="num-col">{FINANCE_TERM_MAP.received.uiLabel}</th>
                    <th className="num-col">{FINANCE_TERM_MAP.arrears.uiLabel}</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recap.byJenis.map(row => (
                    <tr key={row.jenis}>
                      <td>
                        <strong>{JENIS_LABEL[row.jenis] ?? row.jenis}</strong>
                      </td>
                      <td className="num-col">{formatRupiah(row.billed)}</td>
                      <td className="num-col">{formatRupiah(row.paid)}</td>
                      <td className="num-col">{formatRupiah(row.remaining)}</td>
                      <td>
                        <span
                          className={`badge ${
                            row.status === "Lunas"
                              ? "badge-success"
                              : row.status === "Sebagian"
                                ? "badge-info"
                                : row.status === "Belum bayar"
                                  ? "badge-warning"
                                  : "badge-neutral"
                          }`}
                        >
                          {displayPayStatus(row.status)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {recap.sppGrids.map(grid => (
              <div key={grid.tahunAjaran} style={{ marginTop: "1.25rem" }}>
                <h3 style={{ marginBottom: "0.55rem" }}>SPP tahun ajaran {grid.tahunAjaran}</h3>
                <div className="spp-grid">
                  {grid.months.map(cell => (
                    <button
                      key={cell.period}
                      type="button"
                      className={`spp-cell ${
                        cell.status === "Lunas"
                          ? "is-paid"
                          : cell.status === "Belum bayar" || cell.status === "Sebagian"
                            ? "is-due"
                            : "is-empty"
                      }`}
                      onClick={() => setSelectedMonth(cell)}
                    >
                      <strong>{cell.monthLabel}</strong>
                      <span>{displayPayStatus(cell.status)}</span>
                      {cell.billed > 0 ? (
                        <span className="num-col">
                          {formatRupiah(cell.remaining > 0 ? cell.remaining : cell.billed)}
                        </span>
                      ) : null}
                    </button>
                  ))}
                </div>
              </div>
            ))}

            {selectedMonth ? (
              <p className="empty-state" style={{ marginTop: "0.85rem" }}>
                {formatMonthLong(selectedMonth.period)}: Tagihan {formatRupiah(selectedMonth.billed)}, Sudah dibayar{" "}
                {formatRupiah(selectedMonth.paid)}, Sisa tunggakan {formatRupiah(selectedMonth.remaining)} (
                {displayPayStatus(selectedMonth.status)})
              </p>
            ) : null}
          </section>

          <section className="card">
            <div className="card-head">
              <div>
                <h2>Catat pembayaran</h2>
                <p className="sub-meta-line">
                  Bila tagihan tidak dipilih manual, sistem menutup tunggakan paling lama lebih dulu
                </p>
              </div>
            </div>

            {openCharges.length === 0 ? (
              <p className="empty-state">Semua tagihan murid ini sudah lunas</p>
            ) : (
              <form className="form-grid" onSubmit={submitCounterPayment}>
                <div style={{ gridColumn: "1 / -1" }}>
                  <span style={{ display: "block", fontWeight: 500, marginBottom: "0.45rem", fontSize: "13.5px" }}>
                    Tagihan yang belum lunas (opsional)
                  </span>
                  <div className="toolbar-inline">
                    {openCharges.map(c => {
                      const checked = selectedChargeIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          aria-pressed={checked}
                          className={checked ? "dt-touch-btn" : "button-secondary dt-touch-btn"}
                          onClick={() =>
                            setSelectedChargeIds(prev =>
                              prev.includes(c.id) ? prev.filter(x => x !== c.id) : [...prev, c.id],
                            )
                          }
                        >
                          {JENIS_LABEL[c.jenis] ?? c.jenis} {c.period} · Sisa {formatRupiah(c.remaining)}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <label>
                  Nominal bayar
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
                <label>
                  Metode pembayaran
                  <select value={metode} onChange={e => setMetode(e.target.value as "TUNAI" | "TRANSFER")}>
                    <option value="TUNAI">Tunai di loket</option>
                    <option value="TRANSFER">Transfer bank</option>
                  </select>
                </label>
                <label>
                  Nomor referensi bukti (opsional)
                  <input
                    maxLength={100}
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder="Kosongkan untuk nomor kwitansi otomatis"
                  />
                </label>
                <label>
                  Unggah bukti bayar JPG, PNG, atau PDF (opsional, maks 5 MB)
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.pdf"
                    onChange={e => setProofFile(e.target.files?.[0] ?? null)}
                  />
                </label>
                <div className="form-actions">
                  <button type="submit" disabled={busy}>
                    {busy ? "Menyimpan" : "Catat pembayaran"}
                  </button>
                </div>
              </form>
            )}

            {lastReceipt ? (
              <div className="receipt-box receipt-box-with-robot" style={{ marginTop: "1rem" }}>
                <SentraRobotPoster expression="celebrate" stamp="Diterima" size="sm" staticOnly />
                <div className="receipt-box-body">
                  <strong>Kwitansi {lastReceipt.receiptNo}</strong>
                  <span>
                    {lastReceipt.studentNama} ({lastReceipt.studentNis}), {lastReceipt.metode === "TRANSFER" ? "Transfer bank" : "Tunai"}
                  </span>
                  <span>
                    Sudah dibayar: <strong className="num-col">{formatRupiah(lastReceipt.amount)}</strong> (
                    {PAYMENT_STATUS_LABEL[lastReceipt.status] ?? lastReceipt.status})
                  </span>
                  <div className="action-group" style={{ marginTop: "0.35rem" }}>
                    <button type="button" className="button-secondary dt-touch-btn" onClick={() => window.print()}>
                      <Printer size={15} weight="regular" aria-hidden="true" />
                      <span>Cetak kwitansi</span>
                    </button>
                  </div>
                </div>
              </div>
            ) : null}

            {studentPayments.length > 0 ? (
              <div className="scroll" style={{ marginTop: "1.1rem" }}>
                <table>
                  <thead>
                    <tr>
                      <th>Kwitansi</th>
                      <th>Metode</th>
                      <th className="num-col">Nominal</th>
                      <th>Status</th>
                      <th>Catatan pembatalan</th>
                      <th>Bukti</th>
                    </tr>
                  </thead>
                  <tbody>
                    {studentPayments.map(p => (
                      <tr key={p.id}>
                        <td>
                          <strong className="num-col">{p.receiptNo}</strong>
                        </td>
                        <td>{p.metode === "TRANSFER" ? "Transfer" : "Tunai"}</td>
                        <td className="num-col">{formatRupiah(p.amount)}</td>
                        <td>
                          <span className={`badge ${statusCls(p.status)}`}>
                            {PAYMENT_STATUS_LABEL[p.status] ?? p.status}
                          </span>
                        </td>
                        <td>{p.reason || "-"}</td>
                        <td>
                          {p.hasProof || p.buktiPath ? (
                            <a href={`/api/loket/proofs/${p.id}`} target="_blank" rel="noreferrer">
                              Lihat bukti
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : null}
          </section>
        </>
      ) : null}

      {isHead ? (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Pembayaran hari ini</h2>
              <p className="sub-meta-line">Tinjau kwitansi yang masuk hari ini atau batalkan bila ada kekeliruan</p>
            </div>
            <button type="button" className="button-secondary dt-touch-btn" onClick={() => void loadToday()}>
              Muat pembayaran hari ini
            </button>
          </div>
          <DataTable
            rows={todayPayments}
            rowKey={p => p.id}
            columns={todayColumns}
            searchPlaceholder="Cari kwitansi atau nama murid"
            searchMatch={(p, q) =>
              p.receiptNo.toLowerCase().includes(q) ||
              (p.studentNama?.toLowerCase().includes(q) ?? false) ||
              (p.studentNis?.toLowerCase().includes(q) ?? false)
            }
            urlPrefix="hariini"
            emptyMessage="Belum ada pembayaran hari ini yang dimuat"
            emptyHint="Klik Muat pembayaran hari ini untuk memeriksa transaksi loket"
            updatedAt={todayUpdated}
            caption="Daftar pembayaran hari ini"
          />
        </section>
      ) : null}
    </div>
  );
}
