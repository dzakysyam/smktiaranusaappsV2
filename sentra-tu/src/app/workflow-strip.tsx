"use client";

import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CaretLeft, CaretRight } from "./icons";
import { useLenisInstance } from "./motion-system";

gsap.registerPlugin(ScrollTrigger);

const steps = [
  {
    step: "Tahap 1",
    code: "DRAFT",
    title: "Petugas menyusun draf",
    detail: "Surat keluar, tagihan, atau catatan pembayaran dibuat oleh petugas TU sesuai kewenangan",
    note: "Hanya pembuat yang dapat mengajukan draf miliknya",
  },
  {
    step: "Tahap 2",
    code: "SUBMITTED",
    title: "Pengajuan masuk antrean",
    detail: "Dokumen atau pembayaran berstatus menunggu agar pemeriksa langsung melihat pekerjaan prioritas",
    note: "Pembayaran menunggu belum mengurangi sisa tagihan siswa",
  },
  {
    step: "Tahap 3",
    code: "VERIFIED",
    title: "Pemeriksa memverifikasi",
    detail: "Petugas berbeda meninjau keabsahan data dengan pemisahan tugas yang dijaga di server",
    note: "Setiap perubahan status tersimpan dalam jejak audit",
  },
  {
    step: "Tahap 4",
    code: "APPROVED",
    title: "Laporan berversi ke Humanis",
    detail: "Ringkasan agregat dikirim berversi dan keputusan Kepala Sekolah dicatat kembali di SENTRA",
    note: "Integrasi lintas aplikasi masih menunggu konfigurasi OIDC sekolah",
  },
] as const;

export function WorkflowStrip() {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const pinTriggerRef = useRef<ScrollTrigger | null>(null);
  const lenis = useLenisInstance();

  const [activeIndex, setActiveIndex] = useState(0);
  const [progressPct, setProgressPct] = useState(25);

  useEffect(() => {
    const stage = stageRef.current;
    const viewport = viewportRef.current;
    const rail = railRef.current;
    if (!stage || !viewport || !rail || typeof window === "undefined") return;

    const mm = gsap.matchMedia();
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const getTravel = () => Math.max(0, rail.scrollWidth - viewport.clientWidth);

      const tween = gsap.to(rail, {
        x: () => -getTravel(),
        ease: "none",
        scrollTrigger: {
          id: "workflow-pin",
          trigger: stage,
          start: "top 84px",
          end: () => `+=${Math.max(getTravel() + 240, 760)}`,
          pin: true,
          scrub: 0.45,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: self => {
            const p = Math.max(0, Math.min(1, self.progress));
            const idx = Math.min(steps.length - 1, Math.round(p * (steps.length - 1)));
            setActiveIndex(idx);
            setProgressPct(Math.round(25 + p * 75));
          },
        },
      });

      pinTriggerRef.current = tween.scrollTrigger ?? null;
      ScrollTrigger.refresh();

      return () => {
        pinTriggerRef.current = null;
        tween.scrollTrigger?.kill();
        tween.kill();
        gsap.set(rail, { clearProps: "transform" });
      };
    });

    return () => {
      pinTriggerRef.current = null;
      mm.revert();
    };
  }, []);

  function goToStep(nextRaw: number) {
    const next = Math.max(0, Math.min(steps.length - 1, nextRaw));
    setActiveIndex(next);
    setProgressPct(Math.round(((next + 1) / steps.length) * 100));

    const st = pinTriggerRef.current;
    if (st && st.end > st.start) {
      const ratio = next / (steps.length - 1);
      const targetY = Math.round(st.start + ratio * (st.end - st.start));
      if (lenis) {
        lenis.scrollTo(targetY, { duration: 0.65 });
      } else {
        window.scrollTo({ top: targetY, behavior: "smooth" });
      }
      return;
    }

    const rail = railRef.current;
    const card = rail?.children[next] as HTMLElement | undefined;
    if (card && viewportRef.current) {
      card.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
    }
  }

  return (
    <div ref={stageRef} className="workflow-wrap workflow-pin-stage">
      <div className="workflow-head">
        <div className="section-heading" style={{ marginBottom: 0 }}>
          <h2 id="workflow-title">Alur kerja nyata dari draf hingga keputusan</h2>
          <p>Setiap dokumen dan transaksi mengikuti tahapan yang jelas serta dapat ditelusuri ulang</p>
        </div>

        <div className="workflow-controls" aria-label="Navigasi urutan tahap">
          <span className="workflow-counter" aria-live="polite">
            Tahap {activeIndex + 1} dari {steps.length}
          </span>
          <button
            type="button"
            className="button-secondary button-sm workflow-nav-btn"
            aria-label="Tahap sebelumnya"
            disabled={activeIndex === 0}
            onClick={() => goToStep(activeIndex - 1)}
          >
            <CaretLeft size={16} weight="regular" aria-hidden="true" />
            <span>Sebelumnya</span>
          </button>
          <button
            type="button"
            className="button-secondary button-sm workflow-nav-btn"
            aria-label="Tahap berikutnya"
            disabled={activeIndex === steps.length - 1}
            onClick={() => goToStep(activeIndex + 1)}
          >
            <span>Berikutnya</span>
            <CaretRight size={16} weight="regular" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        ref={viewportRef}
        className="workflow-viewport"
        tabIndex={0}
        role="region"
        aria-label="Urutan tahap kerja SENTRA"
        onKeyDown={e => {
          if (e.key === "ArrowRight") {
            e.preventDefault();
            goToStep(activeIndex + 1);
          }
          if (e.key === "ArrowLeft") {
            e.preventDefault();
            goToStep(activeIndex - 1);
          }
        }}
      >
        <div ref={railRef} className="workflow-rail">
          {steps.map((item, idx) => (
            <article
              key={item.code}
              className={`workflow-step${idx === activeIndex ? " is-active" : ""}`}
            >
              <div className="workflow-step-top">
                <span className="workflow-step-num">{item.step}</span>
                <span className="workflow-doc-stamp">{item.code}</span>
              </div>
              <h3>{item.title}</h3>
              <p>{item.detail}</p>
              <span className="workflow-step-note">{item.note}</span>
            </article>
          ))}
        </div>
      </div>

      <div className="workflow-progress" aria-hidden="true">
        <div className="workflow-progress-bar" style={{ width: `${progressPct}%` }} />
      </div>
    </div>
  );
}