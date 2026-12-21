"use client";

import { useCallback, useRef } from "react";
import { flushSync } from "react-dom";
import { Moon, Sun } from "lucide-react";

/**
 * Tombol tema terang/gelap beranimasi (pola Magic UI AnimatedThemeToggler, konsisten dengan SENTRA/PRESTA/lainnya).
 * Memakai View Transition API: lingkaran membesar dari posisi tombol ke seluruh layar.
 */
export function AnimatedThemeToggler({
  theme,
  onThemeChange,
  className,
  duration = 450,
}: {
  theme: "light" | "dark";
  onThemeChange: (next: "light" | "dark") => void;
  className?: string;
  duration?: number;
}) {
  const buttonRef = useRef<HTMLButtonElement | null>(null);
  const isDark = theme === "dark";

  const toggle = useCallback(() => {
    const next = isDark ? "light" : "dark";
    const doc = document as Document & {
      startViewTransition?: (cb: () => void) => { ready: Promise<void> };
    };
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (!doc.startViewTransition || reduce || !buttonRef.current) {
      onThemeChange(next);
      return;
    }
    const transition = doc.startViewTransition(() => {
      flushSync(() => onThemeChange(next));
    });
    const { top, left, width, height } = buttonRef.current.getBoundingClientRect();
    const x = left + width / 2;
    const y = top + height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    void transition.ready.then(() => {
      document.documentElement.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
      );
    });
  }, [isDark, onThemeChange, duration]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={toggle}
      className={
        className ??
        "flex size-11 cursor-pointer select-none items-center justify-center rounded-xl border bg-card text-foreground transition-colors hover:bg-accent"
      }
      aria-label={isDark ? "Aktifkan mode terang" : "Aktifkan mode gelap"}
      title={isDark ? "Mode terang" : "Mode gelap"}
    >
      {isDark ? <Sun className="size-[18px]" aria-hidden="true" /> : <Moon className="size-[18px]" aria-hidden="true" />}
    </button>
  );
}
