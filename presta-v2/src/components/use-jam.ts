"use client";

import { useEffect, useState } from "react";

/** Jam WIB yang berjalan, disinkronkan dengan selisih jam server (bukan jam perangkat yang bisa salah). */
export function useJamWib(jamServer?: string) {
  const [teks, setTeks] = useState<string>(jamServer?.slice(0, 8) ?? "");
  useEffect(() => {
    let selisih = 0;
    if (jamServer) {
      const [h, m, s] = jamServer.split(":").map(Number);
      const server = ((h ?? 0) * 3600 + (m ?? 0) * 60 + (s ?? 0)) * 1000;
      const lokal = wibMsHariIni(Date.now());
      selisih = server - lokal;
    }
    const tick = () => {
      const ms = (wibMsHariIni(Date.now()) + selisih + 86_400_000) % 86_400_000;
      const t = Math.floor(ms / 1000);
      setTeks(`${pad(Math.floor(t / 3600))}:${pad(Math.floor((t % 3600) / 60))}:${pad(t % 60)}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [jamServer]);
  return teks;
}
const pad = (n: number) => String(n).padStart(2, "0");
function wibMsHariIni(now: number) {
  return (now + 7 * 3600_000) % 86_400_000;
}
