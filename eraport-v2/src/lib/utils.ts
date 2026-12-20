import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Pola shadcn: gabungkan kelas kondisional lalu rapikan bentrok utilitas Tailwind. */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNilai(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "–";
  return new Intl.NumberFormat("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

export function inisial(nama: string): string {
  const b = nama.trim().split(/\s+/).filter(Boolean);
  return ((b[0]?.[0] ?? "") + (b.length > 1 ? (b[b.length - 1]?.[0] ?? "") : "")).toUpperCase() || "?";
}
