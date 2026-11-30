"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function DeleteRecordButton({
  jenis,
  recordId,
}: {
  readonly jenis: "pelanggaran" | "prestasi";
  readonly recordId: number;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function handleDelete() {
    if (busy) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/v1/records/${jenis}/${recordId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        router.refresh();
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      className="btn-danger-ghost"
      disabled={busy}
      onClick={handleDelete}
    >
      {busy ? "Menghapus..." : "Hapus"}
    </button>
  );
}
