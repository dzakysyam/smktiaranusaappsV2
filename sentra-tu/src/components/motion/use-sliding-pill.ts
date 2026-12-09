"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Tab geser "Tabs sliding" dari transitions.dev (lisensi Transitions.dev: boleh dipakai dan diubah
 * di proyek sendiri). JS hanya menulis posisi tab aktif ke pill; CSS `.t-tabs-pill` yang mengatur tween.
 *
 * - Lukisan pertama dan perubahan ukuran: pill langsung pindah tanpa animasi.
 * - Tab aktif berganti: pill bergeser memakai --tabs-dur dan --tabs-ease.
 * Sebelum JS siap, tab aktif tetap terlihat lewat latar tombolnya sendiri (lihat style.css).
 * Tebal huruf tab aktif dan tidak aktif sengaja sama supaya lebar tab tidak berubah saat diklik.
 */
function place(bar: HTMLElement, animate: boolean) {
  const pill = bar.querySelector<HTMLElement>(".t-tabs-pill");
  if (!pill) return;
  const tab = bar.querySelector<HTMLElement>('button[aria-pressed="true"]');
  if (!tab) {
    pill.style.opacity = "0";
    return;
  }
  const apply = () => {
    pill.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
    pill.style.width = `${tab.offsetWidth}px`;
    pill.style.height = `${tab.offsetHeight}px`;
    pill.style.opacity = "1";
  };
  if (animate) {
    apply();
    return;
  }
  const prev = pill.style.transition;
  pill.style.transition = "none";
  apply();
  void pill.offsetWidth;
  pill.style.transition = prev;
}

export function useSlidingPill<T extends HTMLElement>(activeKey: string): RefObject<T | null> {
  const barRef = useRef<T | null>(null);
  const firstRef = useRef(true);

  // Ukuran berubah (layar diputar, font selesai dimuat, angka tab berubah): pindah tanpa animasi.
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    const snap = () => place(bar, false);
    bar.setAttribute("data-pill-ready", "");
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", snap);
      return () => window.removeEventListener("resize", snap);
    }
    const observer = new ResizeObserver(snap);
    observer.observe(bar);
    bar.querySelectorAll("button").forEach(button => observer.observe(button));
    return () => observer.disconnect();
  }, []);

  // Tab aktif berganti: geser pill.
  useLayoutEffect(() => {
    const bar = barRef.current;
    if (!bar) return;
    place(bar, !firstRef.current);
    firstRef.current = false;
  }, [activeKey]);

  return barRef;
}
