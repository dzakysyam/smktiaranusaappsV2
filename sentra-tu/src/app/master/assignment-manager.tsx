"use client";

import { useState } from "react";
import type { StaffAssignmentRecord } from "@/lib/assignments";
import { formatDateShort } from "@/lib/ui-labels";

type SerializedAssignment = Omit<StaffAssignmentRecord, "createdAt" | "revokedAt"> & {
  createdAt: string;
  revokedAt: string | null;
};

export function AssignmentManager({
  initialRows,
  canEdit,
}: {
  initialRows: SerializedAssignment[];
  canEdit: boolean;
}) {
  const [rows, setRows] = useState<SerializedAssignment[]>(initialRows);
  const [nip, setNip] = useState("");
  const [note, setNote] = useState("");
  const [confirmRevokeId, setConfirmRevokeId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const res = await fetch("/api/master/assignments");
    if (!res.ok) return;
    const data = (await res.json()) as SerializedAssignment[];
    setRows(data);
  }

  async function handleAssign(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch("/api/master/assignments", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ subjectNip: nip.trim(), note: note.trim() || undefined }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Penugasan gagal disimpan, periksa NIP lalu coba lagi");
        return;
      }
      setNip("");
      setNote("");
      setNotice("Penugasan Kepala TU tersimpan");
      await refresh();
    } catch {
      setError("Koneksi terputus saat menyimpan penugasan, silakan coba lagi");
    } finally {
      setBusy(false);
    }
  }

  async function handleRevoke(id: string) {
    setError("");
    setNotice("");
    setBusy(true);
    try {
      const res = await fetch(`/api/master/assignments/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error || "Penonaktifan gagal diproses, silakan coba lagi");
        return;
      }
      setConfirmRevokeId(null);
      setNotice("Penugasan Kepala TU dinonaktifkan");
      await refresh();
    } catch {
      setError("Koneksi terputus saat menonaktifkan penugasan, silakan coba lagi");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="module-stack" style={{ gap: "1rem" }}>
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

      {canEdit ? (
        <form className="form-inline" onSubmit={handleAssign}>
          <label className="field-md">
            NIP pegawai TU
            <input
              required
              autoComplete="off"
              inputMode="numeric"
              pattern="[0-9]{8,24}"
              value={nip}
              onChange={e => setNip(e.target.value)}
              placeholder="Contoh: 9000000000000006"
            />
          </label>
          <label className="field-md">
            Catatan
            <input
              autoComplete="off"
              maxLength={200}
              value={note}
              onChange={e => setNote(e.target.value)}
              placeholder="Keterangan penugasan"
            />
          </label>
          <button type="submit" disabled={busy}>
            {busy ? "Menyimpan" : "Tetapkan Kepala TU"}
          </button>
        </form>
      ) : null}

      {rows.length === 0 ? (
        <p className="empty-state">Belum ada penugasan Kepala TU yang tercatat</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>NIP pegawai</th>
                <th>Jabatan tugas</th>
                <th>Status</th>
                <th>Ditetapkan oleh</th>
                <th>Catatan</th>
                <th>Tanggal</th>
                {canEdit ? <th>Aksi</th> : null}
              </tr>
            </thead>
            <tbody>
              {rows.map(item => (
                <tr key={item.id}>
                  <td className="num-col">{item.subjectNip}</td>
                  <td>{item.duty === "tu_head" || item.duty === "tu_verifier" ? "Kepala TU" : item.duty}</td>
                  <td>
                    <span className={`badge ${item.active && !item.revokedAt ? "badge-success" : "badge-neutral"}`}>
                      {item.active && !item.revokedAt ? "Aktif" : "Nonaktif"}
                    </span>
                  </td>
                  <td>{item.assignedBy === "seed-demo" ? "Data demo" : item.assignedBy}</td>
                  <td>{item.note || "-"}</td>
                  <td className="num-col">{formatDateShort(item.createdAt)}</td>
                  {canEdit ? (
                    <td>
                      {item.active && !item.revokedAt ? (
                        confirmRevokeId === item.id ? (
                          <div className="confirm-inline">
                            <p className="confirm-inline-text">
                              Nonaktifkan tugas Kepala TU untuk NIP {item.subjectNip}? Pegawai akan kembali memiliki hak Staff TU
                            </p>
                            <div className="action-group">
                              <button
                                type="button"
                                className="button-danger button-sm"
                                disabled={busy}
                                onClick={() => void handleRevoke(item.id)}
                              >
                                Nonaktifkan tugas
                              </button>
                              <button
                                type="button"
                                className="button-secondary button-sm"
                                onClick={() => setConfirmRevokeId(null)}
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="button-danger button-sm"
                            disabled={busy}
                            onClick={() => setConfirmRevokeId(item.id)}
                          >
                            Nonaktifkan
                          </button>
                        )
                      ) : (
                        <span className="muted">-</span>
                      )}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
