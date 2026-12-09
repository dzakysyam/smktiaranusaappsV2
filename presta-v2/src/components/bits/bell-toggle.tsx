"use client";

import "./bits.css";

/**
 * Saklar berbentuk lonceng (pola "Bell Toggle" React Bits, ditulis ulang tanpa dependensi).
 * Lencana hanya muncul bila `jumlah` diberikan dari sumber data aplikasi.
 */
export function BellToggle({
  checked,
  onChange,
  label,
  jumlah,
  disabled = false,
}: {
  readonly checked: boolean;
  readonly onChange: (berikut: boolean) => void;
  readonly label: string;
  readonly jumlah?: number | null;
  readonly disabled?: boolean;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} disabled={disabled} className={`bits-bell ${checked ? "is-on" : ""}`} onClick={() => onChange(!checked)}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="bits-bell-ikon">
        <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2H4.5Z" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10 20.5a2 2 0 0 0 4 0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
        <path className="bits-bell-coret" d="M4 4l16 16" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      {typeof jumlah === "number" && jumlah > 0 ? <span className="bits-bell-badge">{jumlah > 99 ? "99+" : jumlah}</span> : null}
    </button>
  );
}
