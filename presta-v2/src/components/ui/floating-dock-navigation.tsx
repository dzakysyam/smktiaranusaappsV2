"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import "./floating-dock-navigation.css";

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
}: {
  items: readonly FloatingDockItem[];
  ariaLabel?: string;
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
    <nav aria-label={ariaLabel} className="fdn-root">
      <div className="fdn-bar">
        <div className="fdn-row">
          {items.map((item, index) => {
            const cls = `fdn-item${item.active ? " is-active" : ""}`;
            const style = { transform: `scale(${getScale(index)})` };
            const inner = (
              <>
                <span className="fdn-icon" aria-hidden="true">
                  {item.icon}
                </span>
                {hoveredIndex === index ? <span className="fdn-tooltip">{item.label}</span> : null}
                {item.active ? <span className="fdn-dot" aria-hidden="true" /> : null}
              </>
            );

            if (item.href) {
              if (/^(https?:\/\/|#)/i.test(item.href) || item.href.startsWith("/#") || item.href.startsWith("/api/")) {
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
