import * as React from "react";
import { cn } from "@/lib/utils";

type Nada = "netral" | "bahaya" | "peringatan" | "sukses" | "info";
const NADA: Record<Nada, string> = {
  netral: "border-zinc-200 bg-zinc-100 text-zinc-700",
  bahaya: "border-red-200 bg-red-50 text-red-800",
  peringatan: "border-amber-200 bg-amber-50 text-amber-800",
  sukses: "border-green-200 bg-green-50 text-green-800",
  info: "border-blue-200 bg-blue-50 text-blue-800",
};

export function Badge({ nada = "netral", className, ...props }: React.HTMLAttributes<HTMLSpanElement> & { nada?: Nada }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", NADA[nada], className)} {...props} />;
}
