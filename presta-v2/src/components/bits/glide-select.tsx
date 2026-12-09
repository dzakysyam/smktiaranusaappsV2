"use client";

import { useRef, type CSSProperties, type KeyboardEvent } from "react";
import "./bits.css";

/**
 * Pilihan pendek dengan penanda yang meluncur (pola "Glide Select" React Bits, ditulis ulang tanpa dependensi).
 * Berperilaku sebagai radiogroup: panah kiri/kanan, Home, End.
 */
export function GlideSelect<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className = "",
}: {
  readonly options: readonly { value: T; label: string }[];
  readonly value: T;
  readonly onChange: (v: T) => void;
  readonly ariaLabel: string;
  readonly className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const idx = Math.max(0, options.findIndex((o) => o.value === value));
  function tombol(e: KeyboardEvent<HTMLDivElement>) {
    let n = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") n = (idx + 1) % options.length;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") n = (idx - 1 + options.length) % options.length;
    else if (e.key === "Home") n = 0;
    else if (e.key === "End") n = options.length - 1;
    else return;
    e.preventDefault();
    onChange(options[n]!.value);
    ref.current?.querySelectorAll<HTMLButtonElement>("[role=radio]")[n]?.focus();
  }
  return (
    <div ref={ref} role="radiogroup" aria-label={ariaLabel} className={`bits-glide ${className}`} style={{ ["--i" as string]: idx, ["--n" as string]: options.length } as CSSProperties} onKeyDown={tombol}>
      <span className="bits-glide-penanda" aria-hidden="true" />
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} tabIndex={o.value === value ? 0 : -1} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
