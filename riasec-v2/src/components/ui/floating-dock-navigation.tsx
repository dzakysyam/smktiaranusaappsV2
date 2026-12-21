"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

export interface FloatingDockItem {
  label: string;
  icon: ReactNode;
  href?: string;
  active?: boolean;
  onClick?: () => void;
}

export function FloatingDockNav({
  items,
  ariaLabel = "Navigasi cepat ponsel",
  className = "",
}: {
  items: readonly FloatingDockItem[];
  ariaLabel?: string;
  className?: string;
}) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (items.length === 0) return null;

  const getScale = (index: number) => {
    if (hoveredIndex === null) return 1;
    const distance = Math.abs(hoveredIndex - index);
    if (distance === 0) return 1.32;
    if (distance === 1) return 1.16;
    if (distance === 2) return 1.06;
    return 1;
  };

  return (
    <nav
      aria-label={ariaLabel}
      className={`no-print fixed bottom-4 left-1/2 z-40 -translate-x-1/2 lg:hidden ${className}`}
    >
      <div
        className="rounded-2xl border p-2 shadow-[0_18px_42px_-14px_rgba(15,23,42,0.28)] backdrop-blur-xl"
        style={{
          backgroundColor: "color-mix(in srgb, var(--fy-card, #ffffff) 86%, transparent)",
          borderColor: "var(--fy-line-2, rgba(226, 232, 240, 0.7))",
        }}
      >
        <div className="flex items-end gap-1.5 sm:gap-2">
          {items.map((item, index) => {
            const cls = `relative flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl transition-all duration-300 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D7347]/60 ${
              item.active ? "bg-[#1D7347]/12 text-[#1D7347]" : "hover:bg-black/5 dark:hover:bg-white/10"
            }`;
            const style = {
              transform: `scale(${getScale(index)})`,
              transformOrigin: "bottom",
              color: item.active ? undefined : "var(--fy-ink-2, #334155)",
            };
            const inner = (
              <>
                <span aria-hidden="true">{item.icon}</span>
                {hoveredIndex === index ? (
                  <span className="pointer-events-none absolute bottom-full mb-2 whitespace-nowrap rounded-lg bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-white shadow-lg">
                    {item.label}
                    <span className="absolute left-1/2 top-full -mt-px -translate-x-1/2 border-4 border-transparent border-t-slate-900" />
                  </span>
                ) : null}
                {item.active ? (
                  <span
                    className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-[#1D7347]"
                    aria-hidden="true"
                  />
                ) : null}
              </>
            );

            if (item.href) {
              const isAnchorOrExternal = /^(https?:\/\/|#)/i.test(item.href) || item.href.startsWith("/#");
              if (isAnchorOrExternal) {
                return (
                  <a
                    key={item.label}
                    href={item.href}
                    aria-label={item.label}
                    title={item.label}
                    aria-current={item.active ? "page" : undefined}
                    onMouseEnter={() => setHoveredIndex(index)}
                    onMouseLeave={() => setHoveredIndex(null)}
                    onClick={() => {
                      setHoveredIndex(null);
                      item.onClick?.();
                    }}
                    className={cls}
                    style={style}
                  >
                    {inner}
                  </a>
                );
              }
              return (
                <Link
                  key={item.label}
                  href={item.href}
                  aria-label={item.label}
                  title={item.label}
                  aria-current={item.active ? "page" : undefined}
                  onMouseEnter={() => setHoveredIndex(index)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  onClick={() => {
                    setHoveredIndex(null);
                    item.onClick?.();
                  }}
                  className={cls}
                  style={style}
                >
                  {inner}
                </Link>
              );
            }

            return (
              <button
                key={item.label}
                type="button"
                aria-label={item.label}
                title={item.label}
                aria-pressed={item.active}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onClick={() => {
                  setHoveredIndex(null);
                  item.onClick?.();
                }}
                className={cls}
                style={style}
              >
                {inner}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
