"use client";

import { IkonCetak } from "./ikon";

export function TombolCetak() {
  return (
    <button type="button" className="btn btn-primary" onClick={() => window.print()}>
      <IkonCetak size={18} /> Cetak
    </button>
  );
}
