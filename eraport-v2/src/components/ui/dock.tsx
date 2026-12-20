"use client";

/**
 * Dock bergaya Magic UI (`@/registry/magicui/dock`, dipakai di contoh DockDemo yang dikirim Syam).
 * Berkas registry aslinya tidak ikut terkirim dan membutuhkan paket `motion`; ini padanan tanpa dependensi
 * dengan API yang sama (Dock + DockIcon, direction, iconSize, iconMagnification, iconDistance).
 * Pembesaran ikon mengikuti jarak penunjuk (mouse); di layar sentuh ikon tetap ukuran normal.
 */
import * as React from "react";
import { cn } from "@/lib/utils";

type DockKonteks = { mouseX: React.RefObject<number>; ukuran: number; besar: number; jarak: number; versi: number };
const Konteks = React.createContext<DockKonteks | null>(null);

export interface DockProps extends React.HTMLAttributes<HTMLDivElement> {
  direction?: "top" | "middle" | "bottom";
  iconSize?: number;
  iconMagnification?: number;
  iconDistance?: number;
}

export const Dock = React.forwardRef<HTMLDivElement, DockProps>(
  ({ className, children, direction = "middle", iconSize = 44, iconMagnification = 56, iconDistance = 120, ...props }, ref) => {
    const mouseX = React.useRef<number>(Number.POSITIVE_INFINITY);
    const [versi, setVersi] = React.useState(0);
    const raf = React.useRef(0);
    const jadwal = () => {
      cancelAnimationFrame(raf.current);
      raf.current = requestAnimationFrame(() => setVersi((v) => v + 1));
    };
    React.useEffect(() => () => cancelAnimationFrame(raf.current), []);
    return (
      <Konteks.Provider value={{ mouseX, ukuran: iconSize, besar: iconMagnification, jarak: iconDistance, versi }}>
        <div
          ref={ref}
          onPointerMove={(e) => {
            if (e.pointerType !== "mouse") return;
            mouseX.current = e.clientX;
            jadwal();
          }}
          onPointerLeave={() => {
            mouseX.current = Number.POSITIVE_INFINITY;
            jadwal();
          }}
          className={cn(
            "mx-auto flex w-max max-w-full gap-1.5 rounded-2xl border bg-background/80 p-1.5 shadow-lg backdrop-blur-md supports-backdrop-blur:bg-white/10",
            direction === "top" ? "items-start" : direction === "bottom" ? "items-end" : "items-center",
            className,
          )}
          {...props}
        >
          {children}
        </div>
      </Konteks.Provider>
    );
  },
);
Dock.displayName = "Dock";

export interface DockIconProps extends React.HTMLAttributes<HTMLDivElement> {
  label?: string;
}

export function DockIcon({ className, children, label, ...props }: DockIconProps) {
  const k = React.useContext(Konteks);
  const ref = React.useRef<HTMLDivElement>(null);
  let lebar = k?.ukuran ?? 44;
  if (k && ref.current && Number.isFinite(k.mouseX.current)) {
    const r = ref.current.getBoundingClientRect();
    const d = Math.abs(k.mouseX.current - (r.left + r.width / 2));
    if (d < k.jarak) lebar = k.ukuran + (k.besar - k.ukuran) * (1 - d / k.jarak);
  }
  return (
    <div
      ref={ref}
      style={{ width: lebar, minHeight: k?.ukuran ?? 44 }}
      className={cn("group relative flex shrink-0 flex-col items-center justify-center transition-[width] duration-150 ease-out", className)}
      {...props}
    >
      {children}
      {label ? (
        <span
          role="tooltip"
          className="pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium whitespace-nowrap text-white group-focus-within:block group-hover:block [@media(pointer:coarse)]:!hidden"
        >
          {label}
        </span>
      ) : null}
    </div>
  );
}

export function DockSeparator() {
  return <div role="separator" aria-orientation="vertical" className="mx-0.5 h-8 w-px self-center bg-border" />;
}
