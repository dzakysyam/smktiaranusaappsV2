"use client";

import { useMemo, useState } from "react";
import type { Actor } from "@/lib/workflow";
import type { ClientActor } from "@/lib/public-dto";
import { isTuHead } from "@/lib/roles";
import { formatTimeWib } from "@/lib/data-table-utils";
import { formatRupiah } from "@/lib/ui-labels";
import { DataTable, MobileActionBar, type DataTableColumn, type DataTableFilter } from "./data-table";
import { LoketPanel } from "./loket-panel";
import { ScrollReveal } from "./motion-system";
import { FinanceBalanceSkeleton } from "./skeletons";

type Charge = { id: string; studentRef: string; kind: string; period: string; amount: number };
type Payment = {
  id: string;
  chargeId: string;
  amount: number;
  reference: string;
  recordedBy: string;
  status: string;
  reason?: string;
  replacesPaymentId?: string;
};
type StudentPaymentRow = {
  id: string;
  chargeLabel: string;
  kind: string;
  period: string;
  amount: number;
  reference: string;
  status: string;
  reason: string;
};
type Row = { charge: Charge; payments: Payment[] };
type Balance = { due: number; verified: number; pending: number; remaining: number };
type RecapRow = {
  period: string;
  label: string;
  charges: number;
  verified: number;
  pending: number;
  remaining: number;
  students: number;
  percent: number;
};
type Recap = {
  scope: string;
  label: string;
  rows: RecapRow[];
  totals: Omit<RecapRow, "period" | "label">;
  unallocated: { period: string; charges: number; verified: number; pending: number }[];
  definitions: Record<string, string>;
};

const rupiah = formatRupiah;

const statusMeta: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Menunggu verifikasi", cls: "badge-warning" },
  VERIFIED: { label: "Terverifikasi", cls: "badge-success" },
  REJECTED: { label: "Ditolak", cls: "badge-danger" },
  VOIDED: { label: "Dibatalkan", cls: "badge-neutral" },
};

export function KeuanganPanel({ actor }: { actor: Actor | ClientActor }) {
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [studentRef, setStudentRef] = useState("");
  const [rows, setRows] = useState<Row[]>([]);
  const [balance, setBalance] = useState<Balance | null>(null);
  const [kind, setKind] = useState("SPP");
  const [period, setPeriod] = useState("");
  const [amount, setAmount] = useState("");
  const [chargeId, setChargeId] = useState("");
  const [reference, setReference] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [replaces, setReplaces] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState<Payment[]>([]);
  const [verified, setVerified] = useState<Payment[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [scope, setScope] = useState("monthly");
  const [year, setYear] = useState(String(new Date().getFullYear()));
  const [recap, setRecap] = useState<Recap | null>(null);
  const [loading, setLoading] = useState(false);
  const [queueLoading, setQueueLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState("");
  const [queueUpdatedAt, setQueueUpdatedAt] = useState("");
  const [confirmAction, setConfirmAction] = useState<{
    id: string;
    type: "reject" | "void";
    amount: number;
    reference: string;
  } | null>(null);

  async function api(path: string, method = "GET", body?: unknown) {
    setError("");
    setNotice("");
    try {
      const resp = await fetch(`/api/${path}`, {
        method,
        headers: { "content-type": "application/json" },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await resp.text();
      const x = text ? JSON.parse(text) : null;
      if (!resp.ok) {
        throw new Error(x?.error || "Permintaan belum berhasil diproses, periksa isian lalu coba lagi");
      }
      return x;
    } catch (e) {
      setError(
        e instanceof Error
          ? e.message.replace(/\.+$/, "")
          : "Terjadi gangguan jaringan, periksa koneksi lalu coba lagi",
      );
      return null;
    }
  }

  async function loadStudent(ref: string) {
    const target = ref.trim();
    if (!target) return;
    setLoading(true);
    const data = await api(`finance/students/${encodeURIComponent(target)}/payments`);
    const saldo = await api(`finance/students/${encodeURIComponent(target)}`);
    setRows(data ?? []);
    setBalance(saldo ?? null);
    setUpdatedAt(formatTimeWib());
    setLoading(false);
  }

  async function loadQueue() {
    if (!isTuHead(actor.role)) return;
    setQueueLoading(true);
    const antrean = await api("finance/payments?status=PENDING");
    const sah = await api("finance/payments?status=VERIFIED");
    setPending(antrean ?? []);
    setVerified(sah ?? []);
    setQueueUpdatedAt(formatTimeWib());
    setQueueLoading(false);
  }

  async function submitCharge(e: React.FormEvent) {
    e.preventDefault();
    const data = await api("finance/charges", "POST", {
      studentRef: studentRef.trim(),
      kind,
      period: period.trim(),
      amount: Number(amount),
    });
    if (!data) return;
    setNotice(`Tagihan ${kind} ${period} untuk ${studentRef.trim()} disimpan`);
    setPeriod("");
    setAmount("");
    await loadStudent(studentRef);
  }

  async function submitPayment(e: React.FormEvent) {
    e.preventDefault();
    const body: {
      chargeId: string;
      amount: number;
      reference: string;
      replacesPaymentId?: string;
      reason?: string;
    } = { chargeId, amount: Number(paymentAmount), reference: reference.trim() };
    if (replaces) {
      body.replacesPaymentId = replaces;
      body.reason = reason.trim();
    }
    const data = await api("finance/payments", "POST", body);
    if (!data) return;
    const label = statusMeta[data.status]?.label ?? data.status;
    setNotice(`Pembayaran ${rupiah(Number(paymentAmount))} dicatat dengan status ${label}`);
    setReference("");
    setPaymentAmount("");
    setReplaces("");
    setReason("");
    await loadStudent(studentRef);
  }

  async function verify(id: string) {
    const data = await api(`finance/payments/${id}/verify`, "POST", {});
    if (!data) return;
    setNotice("Pembayaran berhasil diverifikasi");
    await loadQueue();
    await loadStudent(studentRef);
  }

  async function reject(id: string) {
    const data = await api(`finance/payments/${id}/reject`, "POST", {
      reason: (reasons[id] || "").trim(),
    });
    if (!data) return;
    setConfirmAction(null);
    setNotice("Pembayaran ditolak dan alasannya sudah dicatat");
    await loadQueue();
    await loadStudent(studentRef);
  }

  async function voidPayment(id: string) {
    const data = await api(`finance/payments/${id}/void`, "POST", {
      reason: (reasons[id] || "").trim(),
    });
    if (!data) return;
    setConfirmAction(null);
    setNotice("Pembayaran dibatalkan dan alasannya sudah dicatat");
    await loadQueue();
    await loadStudent(studentRef);
  }

  async function loadRecap() {
    const data = await api(`finance/reports?scope=${scope}&year=${year}`);
    if (data) setRecap(data);
  }

  const studentPaymentRows: StudentPaymentRow[] = useMemo(
    () =>
      rows.flatMap(r =>
        r.payments.map(p => ({
          id: p.id,
          chargeLabel: `${r.charge.kind} ${r.charge.period}`,
          kind: r.charge.kind,
          period: r.charge.period,
          amount: p.amount,
          reference: p.reference,
          status: p.status,
          reason: p.reason ? p.reason.replace(/\.+$/, "") : "-",
        })),
      ),
    [rows],
  );

  const studentFilters: DataTableFilter<StudentPaymentRow>[] = [
    {
      key: "status",
      label: "Status",
      options: [
        { value: "PENDING", label: "Menunggu verifikasi" },
        { value: "VERIFIED", label: "Terverifikasi" },
        { value: "REJECTED", label: "Ditolak" },
        { value: "VOIDED", label: "Dibatalkan" },
      ],
      match: (r, v) => r.status === v,
    },
    {
      key: "kind",
      label: "Jenis",
      options: [
        { value: "SPP", label: "SPP" },
        { value: "SPMB", label: "SPMB" },
        { value: "TAHUNAN", label: "Tahunan" },
      ],
      match: (r, v) => r.kind === v,
    },
  ];

  const studentColumns: DataTableColumn<StudentPaymentRow>[] = [
    {
      key: "charge",
      label: "Tagihan",
      priority: 1,
      sticky: "left",
      sortValue: r => r.chargeLabel,
      render: r => <strong>{r.chargeLabel}</strong>,
    },
    {
      key: "amount",
      label: "Nominal",
      priority: 1,
      align: "right",
      sortValue: r => r.amount,
      render: r => rupiah(r.amount),
    },
    {
      key: "reference",
      label: "Referensi",
      priority: 2,
      sortValue: r => r.reference,
      render: r => r.reference,
    },
    {
      key: "status",
      label: "Status",
      priority: 1,
      sortValue: r => r.status,
      render: r => {
        const meta = statusMeta[r.status] ?? { label: r.status, cls: "badge-neutral" };
        return <span className={`badge ${meta.cls}`}>{meta.label}</span>;
      },
    },
    {
      key: "reason",
      label: "Alasan",
      priority: 3,
      render: r => r.reason,
    },
  ];

  const pendingColumns: DataTableColumn<Payment>[] = [
    {
      key: "reference",
      label: "Referensi",
      priority: 1,
      sticky: "left",
      sortValue: p => p.reference,
      render: p => <strong>{p.reference}</strong>,
    },
    {
      key: "amount",
      label: "Nominal",
      priority: 1,
      align: "right",
      sortValue: p => p.amount,
      render: p => <strong>{rupiah(p.amount)}</strong>,
    },
    {
      key: "recordedBy",
      label: "Dicatat oleh",
      priority: 3,
      sortValue: p => p.recordedBy,
      render: p => p.recordedBy,
    },
    {
      key: "reason",
      label: "Alasan penolakan",
      priority: 2,
      render: p => (
        <input
          autoComplete="off"
          maxLength={200}
          aria-label="Alasan penolakan"
          value={reasons[p.id] ?? ""}
          onChange={e => setReasons(s => ({ ...s, [p.id]: e.target.value }))}
          placeholder="Wajib diisi bila ditolak"
        />
      ),
    },
    {
      key: "actions",
      label: "Aksi",
      priority: 1,
      sticky: "right",
      render: p => {
        const askingReject = confirmAction?.id === p.id && confirmAction.type === "reject";
        return askingReject ? (
          <div className="action-group">
            <button
              type="button"
              className="button-danger dt-touch-btn"
              onClick={() => void reject(p.id)}
            >
              Konfirmasi tolak {rupiah(p.amount)}
            </button>
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              onClick={() => setConfirmAction(null)}
            >
              Batal
            </button>
          </div>
        ) : (
          <div className="action-group">
            <button type="button" className="dt-touch-btn" onClick={() => void verify(p.id)}>
              Verifikasi
            </button>
            <button
              type="button"
              className="button-danger dt-touch-btn"
              onClick={() =>
                setConfirmAction({
                  id: p.id,
                  type: "reject",
                  amount: p.amount,
                  reference: p.reference,
                })
              }
            >
              Tolak
            </button>
          </div>
        );
      },
    },
  ];

  const verifiedColumns: DataTableColumn<Payment>[] = [
    {
      key: "reference",
      label: "Referensi",
      priority: 1,
      sticky: "left",
      sortValue: p => p.reference,
      render: p => <strong>{p.reference}</strong>,
    },
    {
      key: "amount",
      label: "Nominal",
      priority: 1,
      align: "right",
      sortValue: p => p.amount,
      render: p => <strong>{rupiah(p.amount)}</strong>,
    },
    {
      key: "reason",
      label: "Alasan pembatalan",
      priority: 2,
      render: p => (
        <input
          autoComplete="off"
          maxLength={200}
          aria-label="Alasan pembatalan"
          value={reasons[p.id] ?? ""}
          onChange={e => setReasons(s => ({ ...s, [p.id]: e.target.value }))}
          placeholder="Wajib diisi"
        />
      ),
    },
    {
      key: "actions",
      label: "Aksi",
      priority: 1,
      sticky: "right",
      render: p => {
        const askingVoid = confirmAction?.id === p.id && confirmAction.type === "void";
        return askingVoid ? (
          <div className="action-group">
            <button
              type="button"
              className="button-danger dt-touch-btn"
              onClick={() => void voidPayment(p.id)}
            >
              Konfirmasi batalkan {rupiah(p.amount)}
            </button>
            <button
              type="button"
              className="button-secondary dt-touch-btn"
              onClick={() => setConfirmAction(null)}
            >
              Batal
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="button-danger dt-touch-btn"
            onClick={() =>
              setConfirmAction({
                id: p.id,
                type: "void",
                amount: p.amount,
                reference: p.reference,
              })
            }
          >
            Batalkan
          </button>
        );
      },
    },
  ];

  const rejected = rows.flatMap(r =>
    r.payments
      .filter(p => p.status === "REJECTED" || p.status === "VOIDED")
      .map(p => ({ ...p, chargeId: r.charge.id })),
  );
  const openCharge = rows.find(r => r.charge.id === chargeId);
  const openRemaining = openCharge
    ? openCharge.charge.amount -
      openCharge.payments
        .filter(p => p.status === "PENDING" || p.status === "VERIFIED")
        .reduce((s, p) => s + p.amount, 0)
    : 0;
  const exceedsRemaining = Boolean(openCharge && Number(paymentAmount) > openRemaining);
  const pendingRoom = rows.reduce(
    (sum, r) =>
      sum + r.payments.filter(p => p.status === "PENDING").reduce((s, p) => s + p.amount, 0),
    0,
  );

  return (
    <div className="module-stack">
      <div className="page-head">
        <div>
          <h1>Loket pembayaran</h1>
          <p className="sub-meta-line">
            {actor.role === "principal"
              ? "Rekap pembiayaan siswa dalam mode pengawasan pimpinan"
              : "Catat pembayaran murid di loket, lihat rekap per murid, dan cetak kwitansi"}
          </p>
        </div>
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

      {actor.role === "principal" ? (
        <section className="card">
          <div className="card-head">
            <h2>Akses pengawasan keuangan</h2>
            <span className="badge badge-info">Pengawasan Pimpinan</span>
          </div>
          <p className="empty-state">
            Kepala Sekolah dapat membaca rekap agregat keuangan siswa tanpa mengubah tagihan atau
            memverifikasi pembayaran yang menjadi kewenangan Staff TU dan Kepala TU
          </p>
        </section>
      ) : (
        <>
          <LoketPanel actor={actor} />
          <section className="card">
          <div className="card-head">
            <h2>Cari tagihan berdasarkan referensi siswa</h2>
            <span className="muted" style={{ fontSize: "12.5px" }}>
              Pakai referensi siswa resmi, bukan nama atau NISN
            </span>
          </div>

          <form
            className="form-inline"
            onSubmit={e => {
              e.preventDefault();
              void loadStudent(studentRef);
            }}
          >
            <label className="field-md">
              Referensi siswa
              <input
                required
                autoComplete="off"
                spellCheck={false}
                maxLength={100}
                value={studentRef}
                onChange={e => setStudentRef(e.target.value)}
                placeholder="Masukkan referensi resmi siswa"
              />
            </label>
            <button type="submit" disabled={loading}>
              {loading ? "Memuat" : "Cari tagihan"}
            </button>
          </form>

          {loading ? <FinanceBalanceSkeleton /> : null}

          {!balance && !loading && !error && (
            <p className="empty-state" style={{ marginTop: "1rem" }}>
              Belum ada data tagihan yang ditampilkan, cari siswa untuk memuat saldo dari sumber data
            </p>
          )}

          {!loading && balance ? (
            <div className="kpi-strip" aria-label="Ringkasan kewajiban siswa">
              <div className="kpi-box">
                <span>Total tagihan</span>
                <strong>{rupiah(balance.due)}</strong>
              </div>
              <div className="kpi-box kpi-verified">
                <span>Terverifikasi</span>
                <strong>{rupiah(balance.verified)}</strong>
              </div>
              <div className="kpi-box kpi-pending">
                <span>Menunggu verifikasi</span>
                <strong>{rupiah(balance.pending)}</strong>
              </div>
              <div className="kpi-box kpi-remaining">
                <span>Sisa kewajiban</span>
                <strong>{rupiah(balance.remaining)}</strong>
              </div>
            </div>
          ) : null}
        </section>
        </>
      )}

      {actor.role === "tu_staff" ? (
        <>
          <ScrollReveal>
            <section className="card">
              <div className="card-head">
                <h2>Buat tagihan</h2>
                <span className="badge badge-neutral">SPP · SPMB · Tahunan</span>
              </div>
              <form className="form-grid" onSubmit={submitCharge}>
                <label>
                  Referensi siswa
                  <input
                    required
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={100}
                    value={studentRef}
                    onChange={e => setStudentRef(e.target.value)}
                    placeholder="Referensi resmi siswa"
                  />
                </label>
                <label>
                  Jenis tagihan
                  <select value={kind} onChange={e => setKind(e.target.value)}>
                    <option value="SPP">SPP bulanan</option>
                    <option value="SPMB">SPMB</option>
                    <option value="TAHUNAN">Tahunan</option>
                  </select>
                </label>
                <label>
                  Periode
                  <input
                    required
                    autoComplete="off"
                    maxLength={40}
                    aria-describedby="hint-periode"
                    value={period}
                    onChange={e => setPeriod(e.target.value)}
                    placeholder="Contoh: 2026-11"
                  />
                  <span id="hint-periode" className="field-hint">
                    Format YYYY-MM untuk tagihan bulanan
                  </span>
                </label>
                <label>
                  Nominal (Rupiah)
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    aria-describedby="hint-nominal"
                    value={amount}
                    onChange={e => setAmount(e.target.value)}
                    placeholder="Masukkan angka tanpa titik"
                  />
                  <span id="hint-nominal" className="field-hint">
                    Angka bulat dalam rupiah
                  </span>
                </label>
                <div className="form-actions">
                  <button type="submit">Simpan tagihan</button>
                </div>
              </form>
            </section>
          </ScrollReveal>

          <ScrollReveal delay={0.05}>
            <section id="form-catat-pembayaran" className="card">
              <div className="card-head">
                <h2>Catat pembayaran</h2>
                <span className="badge badge-warning">Status awal: Menunggu verifikasi</span>
              </div>
              {rows.length === 0 ? (
                <p className="empty-state">
                  Cari siswa lebih dahulu untuk melihat tagihan yang tersedia
                </p>
              ) : null}
              <form className="form-grid" onSubmit={submitPayment}>
                <label>
                  Tagihan
                  <select required value={chargeId} onChange={e => setChargeId(e.target.value)}>
                    <option value="">Pilih tagihan</option>
                    {rows.map(r => (
                      <option key={r.charge.id} value={r.charge.id}>
                        {r.charge.kind} {r.charge.period} · {rupiah(r.charge.amount)} · sisa{" "}
                        {rupiah(
                          r.charge.amount -
                            r.payments
                              .filter(p => p.status === "PENDING" || p.status === "VERIFIED")
                              .reduce((s, p) => s + p.amount, 0),
                        )}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Nominal pembayaran
                  <input
                    required
                    type="number"
                    inputMode="numeric"
                    min="1"
                    step="1"
                    aria-invalid={exceedsRemaining || undefined}
                    value={paymentAmount}
                    onChange={e => setPaymentAmount(e.target.value)}
                    placeholder="Masukkan nominal bayar"
                  />
                  {exceedsRemaining ? (
                    <span className="field-error">
                      Nominal melebihi sisa tagihan yang bisa dicatat ({rupiah(openRemaining)})
                    </span>
                  ) : null}
                </label>
                <label>
                  Referensi bukti
                  <input
                    required
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={100}
                    value={reference}
                    onChange={e => setReference(e.target.value)}
                    placeholder="Contoh: BUKTI-2026-11-001"
                  />
                </label>
                <label>
                  Koreksi pembayaran ditolak
                  <select value={replaces} onChange={e => setReplaces(e.target.value)}>
                    <option value="">Bukan koreksi</option>
                    {rejected.map(p => (
                      <option key={p.id} value={p.id}>
                        {statusMeta[p.status]?.label ?? p.status} · {rupiah(p.amount)} ·{" "}
                        {p.reference}
                      </option>
                    ))}
                  </select>
                </label>
                {replaces ? (
                  <label style={{ gridColumn: "1 / -1" }}>
                    Alasan koreksi
                    <input
                      required
                      maxLength={200}
                      autoComplete="off"
                      value={reason}
                      onChange={e => setReason(e.target.value)}
                      placeholder="Jelaskan koreksi nominal atau referensi bukti"
                    />
                  </label>
                ) : null}
                <div className="form-actions">
                  <button type="submit" disabled={!chargeId || exceedsRemaining}>
                    Catat pembayaran
                  </button>
                </div>
              </form>

              <div style={{ marginTop: "1.25rem" }}>
                <h3 style={{ marginBottom: "0.65rem" }}>Riwayat pembayaran siswa ini</h3>
                <DataTable
                  rows={studentPaymentRows}
                  rowKey={r => r.id}
                  columns={studentColumns}
                  filters={studentFilters}
                  searchPlaceholder="Cari referensi atau periode"
                  searchMatch={(r, q) =>
                    r.chargeLabel.toLowerCase().includes(q) ||
                    r.reference.toLowerCase().includes(q) ||
                    r.reason.toLowerCase().includes(q)
                  }
                  urlPrefix="riwayat"
                  loading={loading}
                  error={error}
                  onRetry={() => void loadStudent(studentRef)}
                  emptyMessage="Belum ada riwayat pembayaran untuk siswa ini"
                  emptyHint="Cari referensi siswa atau catat pembayaran pertama di atas"
                  updatedAt={updatedAt}
                  caption="Riwayat pembayaran siswa"
                />
              </div>
            </section>
          </ScrollReveal>
        </>
      ) : null}

      {isTuHead(actor.role) ? (
        <>
          <ScrollReveal>
            <section className="card">
              <div className="card-head">
                <h2>Antrean verifikasi</h2>
                <button
                  type="button"
                  className="button-secondary dt-touch-btn"
                  onClick={() => void loadQueue()}
                >
                  Muat antrean
                </button>
              </div>
              <DataTable
                rows={pending}
                rowKey={p => p.id}
                columns={pendingColumns}
                searchPlaceholder="Cari referensi atau pencatat"
                searchMatch={(p, q) =>
                  p.reference.toLowerCase().includes(q) ||
                  p.recordedBy.toLowerCase().includes(q)
                }
                urlPrefix="antrean"
                loading={queueLoading}
                error={error}
                onRetry={() => void loadQueue()}
                emptyMessage="Belum ada pembayaran yang menunggu verifikasi"
                emptyHint="Tekan Muat antrean untuk memeriksa kiriman terbaru dari loket TU"
                updatedAt={queueUpdatedAt}
                caption="Antrean verifikasi pembayaran"
              />
            </section>
          </ScrollReveal>

          <ScrollReveal delay={0.05}>
            <section className="card">
              <div className="card-head">
                <h2>Pembayaran terverifikasi</h2>
                <span className="muted" style={{ fontSize: "12.5px" }}>
                  Pembatalan mengembalikan nominal ke sisa tagihan dan wajib diberi alasan
                </span>
              </div>
              <DataTable
                rows={verified}
                rowKey={p => p.id}
                columns={verifiedColumns}
                searchPlaceholder="Cari referensi pembayaran"
                searchMatch={(p, q) => p.reference.toLowerCase().includes(q)}
                urlPrefix="sah"
                loading={queueLoading}
                error={error}
                onRetry={() => void loadQueue()}
                emptyMessage="Belum ada pembayaran terverifikasi yang dimuat"
                emptyHint="Tekan Muat antrean di atas untuk menampilkan daftar pembayaran sah"
                updatedAt={queueUpdatedAt}
                caption="Daftar pembayaran terverifikasi"
              />
            </section>
          </ScrollReveal>
        </>
      ) : null}

      <ScrollReveal delay={0.08}>
        <section className="card">
          <div className="card-head">
            <h2>Rekap pembayaran</h2>
            <span className="badge badge-neutral">Bulanan & Semester</span>
          </div>

          <form
            className="form-inline"
            onSubmit={e => {
              e.preventDefault();
              void loadRecap();
            }}
          >
            <label className="field-sm">
              Jenis rekap
              <select value={scope} onChange={e => setScope(e.target.value)}>
                <option value="monthly">Bulanan</option>
                <option value="semester">Semester</option>
              </select>
            </label>
            <label className="field-xs">
              Tahun
              <input
                required
                type="number"
                inputMode="numeric"
                min="2000"
                max="2100"
                value={year}
                onChange={e => setYear(e.target.value)}
              />
            </label>
            <button type="submit">Tampilkan rekap</button>
          </form>

          {recap ? (
            <div style={{ marginTop: "1.2rem" }}>
              <h3 style={{ marginBottom: "0.65rem" }}>{recap.label}</h3>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Periode</th>
                      <th className="num-col">Tagihan</th>
                      <th className="num-col">Terverifikasi</th>
                      <th className="num-col">Menunggu</th>
                      <th className="num-col">Sisa</th>
                      <th className="num-col">Siswa</th>
                      <th className="num-col">Persen</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recap.rows.map(r => (
                      <tr key={r.period}>
                        <td>{r.label}</td>
                        <td className="num-col">{rupiah(r.charges)}</td>
                        <td className="num-col">{rupiah(r.verified)}</td>
                        <td className="num-col">{rupiah(r.pending)}</td>
                        <td className="num-col">{rupiah(r.remaining)}</td>
                        <td className="num-col">{r.students}</td>
                        <td className="num-col">{r.percent}%</td>
                      </tr>
                    ))}
                    <tr>
                      <th>Total</th>
                      <th className="num-col">{rupiah(recap.totals.charges)}</th>
                      <th className="num-col">{rupiah(recap.totals.verified)}</th>
                      <th className="num-col">{rupiah(recap.totals.pending)}</th>
                      <th className="num-col">{rupiah(recap.totals.remaining)}</th>
                      <th className="num-col">{recap.totals.students}</th>
                      <th className="num-col">{recap.totals.percent}%</th>
                    </tr>
                  </tbody>
                </table>
              </div>

              {recap.unallocated.length ? (
                <div style={{ marginTop: "1.1rem" }}>
                  <h3 style={{ marginBottom: "0.55rem" }}>Belum dialokasikan ke periode</h3>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          <th>Periode tagihan</th>
                          <th className="num-col">Tagihan</th>
                          <th className="num-col">Terverifikasi</th>
                          <th className="num-col">Menunggu</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recap.unallocated.map(u => (
                          <tr key={u.period}>
                            <td>{u.period}</td>
                            <td className="num-col">{rupiah(u.charges)}</td>
                            <td className="num-col">{rupiah(u.verified)}</td>
                            <td className="num-col">{rupiah(u.pending)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : null}

              <div style={{ marginTop: "1.1rem" }}>
                <h3>Definisi metrik</h3>
                <ul className="def-list">
                  {Object.entries(recap.definitions).map(([k, v]) => (
                    <li key={k}>
                      <strong>{k}</strong>: {v.replace(/\.+$/, "")}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}
        </section>
      </ScrollReveal>

      {pendingRoom > 0 ? (
        <p className="muted">Ada {rupiah(pendingRoom)} yang masih menunggu verifikasi</p>
      ) : null}

      <MobileActionBar>
        {actor.role === "tu_staff" ? (
          <a href="#form-catat-pembayaran" className="dt-mobile-primary">
            Catat pembayaran
          </a>
        ) : isTuHead(actor.role) ? (
          <button
            type="button"
            className="dt-mobile-primary"
            onClick={() => void loadQueue()}
          >
            Muat antrean verifikasi
          </button>
        ) : (
          <button
            type="button"
            className="dt-mobile-primary"
            onClick={() => void loadRecap()}
          >
            Tampilkan rekap keuangan
          </button>
        )}
      </MobileActionBar>
    </div>
  );
}
