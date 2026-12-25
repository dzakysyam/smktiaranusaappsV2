"use client";

/**
 * Landing eRapor berbasis komponen referensi `glaze-motion-landing.tsx` (21st.dev, @Jainil).
 * Yang dipertahankan sama: loader garis, gantungan kunci 3D dengan fisika Rapier (rantai, gravitasi terbalik
 * lalu jatuh elastis, dorongan kursor, batas putar), header pil yang meringkas saat scroll, ticker yang
 * dipercepat scroll, panel timeline + playhead + tile squircle bercahaya, dan tile yang "terbang" (FLIP) ke
 * celah kalimat saat scroll.
 * Yang diganti: brand/teks Glaze -> eRapor; 5 charm -> buku rapor, manik, medali, huruf A, pensil; ticker merek
 * fiktif -> modul ekosistem SMK Tiara Nusa One (daftar sama dengan Humanis); video CDN -> 5 tile kanvas
 * self-hosted; font CDN -> huruf A dari Shape (tanpa font). Three/Rapier/GSAP dimuat dinamis di sisi klien;
 * bila WebGL/paket gagal atau pengguna memilih kurangi gerak, tampil versi statis dan CTA tetap berfungsi.
 */
import React, { useEffect, useMemo, useRef, useState } from "react";
import { HelpCircle, Home, Layers, ListChecks, LogIn } from "lucide-react";
import { FloatingDockNav } from "./floating-dock-navigation";
import StickerPeel from "./sticker-peel";

/* ---------------------------------------------------------------- data */

export const MODUL_EKOSISTEM = [
  { key: "humanis", name: "Humanis Insight", role: "SSO & kinerja sekolah", icon: "/images/ecosystem/humanis.webp" },
  { key: "tata-usaha", name: "SENTRA Tata Usaha", role: "Murid, loket & laporan", icon: "/images/ecosystem/tata-usaha.webp" },
  { key: "eraport", name: "eRapor", role: "Penilaian & rapor siswa", icon: "/images/ecosystem/eraport.webp" },
  { key: "riasec", name: "RIASEC", role: "Asesmen minat & bakat", icon: "/images/ecosystem/riasec.webp" },
  { key: "epoint", name: "E-Point", role: "Pelanggaran & prestasi", icon: "/images/ecosystem/epoint.webp" },
  { key: "alumni", name: "Tracer Study", role: "Data alumni sekolah", icon: "/images/ecosystem/alumni.webp" },
  { key: "presta", name: "Presta", role: "Presensi & kehadiran", icon: "/images/ecosystem/presta.webp" },
] as const;

const BULAN_RULER = ["Jul", "Agu", "Sep", "Okt", "Nov", "Des", "Jan"];
const NAMA_BULAN = ["Juli", "Agustus", "September", "Oktober", "November", "Desember", "Januari"];
const HARI_PER_BULAN = [31, 31, 30, 31, 30, 31, 31];

function buildSquirclePath(): string {
  const n = 4.2;
  const steps = 160;
  const exp = 2 / n;
  let d = "";
  for (let i = 0; i < steps; i++) {
    const theta = (i / steps) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    const x = 0.5 + 0.5 * Math.sign(c) * Math.pow(Math.abs(c), exp);
    const y = 0.5 + 0.5 * Math.sign(s) * Math.pow(Math.abs(s), exp);
    d += (i === 0 ? "M" : "L") + x.toFixed(5) + " " + y.toFixed(5);
  }
  return d + "Z";
}

function kurangiGerak(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function webglTersedia(): boolean {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

type GsapLib = typeof import("gsap").gsap;
let janjiGsap: Promise<GsapLib | null> | null = null;
function muatGsap(): Promise<GsapLib | null> {
  janjiGsap ??= import("gsap")
    .then((m) => (m.gsap ?? m.default) as GsapLib)
    .catch(() => null);
  return janjiGsap;
}

/* ---------------------------------------------------------------- tile kanvas (pengganti video) */

function bulatSudut(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** p = fase 0..1 dalam satu putaran 6 detik. Semua digambar lokal, tanpa aset luar. */
export function gambarTile(ctx: CanvasRenderingContext2D, i: number, s: number, p: number) {
  const g = ctx.createLinearGradient(0, 0, s, s);
  const latar: [string, string][] = [
    ["#cfe2ff", "#9cc3ff"],
    ["#ff7a3d", "#1d3fbf"],
    ["#ff6a2a", "#ff9a52"],
    ["#0f2fd6", "#3d8bff"],
    ["#1638e0", "#0b1f80"],
  ];
  g.addColorStop(0, latar[i]![0]);
  g.addColorStop(1, latar[i]![1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, s, s);
  const u = s / 100;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (i === 0) {
    // Nilai masuk: batang naik-turun
    const tinggi = [0.55, 0.78, 0.66, 0.9];
    tinggi.forEach((t, k) => {
      const h = (t * 0.75 + 0.25 * Math.sin((p + k * 0.18) * Math.PI * 2) ** 2) * 58 * u;
      ctx.fillStyle = k === 3 ? "#ff5512" : "#ffffff";
      bulatSudut(ctx, (18 + k * 17) * u, (80 * u) - h, 12 * u, h, 4 * u);
      ctx.fill();
    });
  } else if (i === 1) {
    // Ketuntasan: cincin progres
    ctx.lineWidth = 11 * u;
    ctx.strokeStyle = "rgba(255,255,255,.3)";
    ctx.beginPath();
    ctx.arc(50 * u, 50 * u, 28 * u, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(50 * u, 50 * u, 28 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (0.15 + 0.7 * ((Math.sin(p * Math.PI * 2) + 1) / 2)));
    ctx.stroke();
    ctx.lineWidth = 6 * u;
    ctx.beginPath();
    ctx.moveTo(40 * u, 51 * u);
    ctx.lineTo(47 * u, 58 * u);
    ctx.lineTo(61 * u, 43 * u);
    ctx.stroke();
  } else if (i === 2) {
    // Klasemen: podium 2-1-3
    const naik = 0.85 + 0.15 * Math.sin(p * Math.PI * 2);
    const balok: [number, number][] = [[18, 34], [40, 50], [62, 26]];
    balok.forEach(([x, h], k) => {
      ctx.fillStyle = k === 1 ? "#ffffff" : "rgba(255,255,255,.75)";
      bulatSudut(ctx, x * u, (82 - h * naik) * u, 20 * u, h * naik * u, 3 * u);
      ctx.fill();
    });
    ctx.fillStyle = "#ffd34d";
    const cy = (82 - 50 * naik - 12) * u;
    ctx.beginPath();
    ctx.moveTo(41 * u, cy + 8 * u);
    ctx.lineTo(43 * u, cy - 2 * u);
    ctx.lineTo(47 * u, cy + 3 * u);
    ctx.lineTo(50 * u, cy - 5 * u);
    ctx.lineTo(53 * u, cy + 3 * u);
    ctx.lineTo(57 * u, cy - 2 * u);
    ctx.lineTo(59 * u, cy + 8 * u);
    ctx.closePath();
    ctx.fill();
  } else if (i === 3) {
    // Kalender sobek: halaman tanggal berganti
    const hari = 1 + Math.floor(p * 28);
    ctx.fillStyle = "#ffffff";
    bulatSudut(ctx, 22 * u, 22 * u, 56 * u, 58 * u, 8 * u);
    ctx.fill();
    ctx.fillStyle = "#ff5512";
    bulatSudut(ctx, 22 * u, 22 * u, 56 * u, 14 * u, 8 * u);
    ctx.fill();
    ctx.fillRect(22 * u, 30 * u, 56 * u, 6 * u);
    ctx.fillStyle = "#0b1f80";
    ctx.font = `800 ${28 * u}px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(hari), 50 * u, 60 * u);
    const sobek = (p * 28) % 1;
    if (sobek > 0.7) {
      ctx.fillStyle = `rgba(255,255,255,${(1 - sobek) / 0.3})`;
      ctx.save();
      ctx.translate(50 * u, 40 * u);
      ctx.rotate(-0.5 * ((sobek - 0.7) / 0.3));
      bulatSudut(ctx, -28 * u, 0, 56 * u, 40 * u, 6 * u);
      ctx.fill();
      ctx.restore();
    }
  } else {
    // Rapor terbit: dokumen + centang yang tergambar
    ctx.fillStyle = "#ffffff";
    bulatSudut(ctx, 28 * u, 18 * u, 44 * u, 60 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = "#c7d2fe";
    for (let k = 0; k < 4; k++) ctx.fillRect(35 * u, (30 + k * 8) * u, (k === 3 ? 18 : 30) * u, 3 * u);
    const q = Math.min(1, ((p * 1.4) % 1.4) / 0.8);
    ctx.strokeStyle = "#ff5512";
    ctx.lineWidth = 7 * u;
    ctx.beginPath();
    const titik: [number, number][] = [[40, 66], [48, 74], [66, 54]];
    ctx.moveTo(titik[0]![0] * u, titik[0]![1] * u);
    if (q > 0) ctx.lineTo((40 + 8 * Math.min(1, q * 2)) * u, (66 + 8 * Math.min(1, q * 2)) * u);
    if (q > 0.5) ctx.lineTo((48 + 18 * (q - 0.5) * 2) * u, (74 - 20 * (q - 0.5) * 2) * u);
    ctx.stroke();
  }
}

/* ---------------------------------------------------------------- adegan 3D */

type T3 = typeof import("three");
type Rapier = typeof import("@dimforge/rapier3d-compat").default;

type RefsAdegan = {
  heroEl: HTMLElement;
  canvas: HTMLCanvasElement;
  onSiap: () => void;
};

/**
 * Isi efek "Loader + 3D Keychain + Rapier Physics" dari referensi, dipindah ke fungsi agar paket berat dimuat
 * dinamis. Angka fisika (damping, kepadatan, offset, gaya awal, batas yaw, dorongan kursor) sama dengan aslinya.
 */
function mulaiAdegan(
  THREE: T3,
  RoomEnvironment: typeof import("three/examples/jsm/environments/RoomEnvironment.js").RoomEnvironment,
  RoundedBoxGeometry: typeof import("three/examples/jsm/geometries/RoundedBoxGeometry.js").RoundedBoxGeometry,
  RAPIER: Rapier,
  gsap: GsapLib,
  r: RefsAdegan,
): { mulaiMasuk: () => void; hentikan: () => void } {
  const { heroEl, canvas } = r;
  let disposed = false;
  let rafId = 0;
  let physicsTimeline: gsap.core.Timeline | null = null;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setClearColor(0xe3e9f2, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 1.05;
  pmrem.dispose();

  const rimLight = new THREE.DirectionalLight(0xffffff, 1.6);
  rimLight.position.set(-29, -14.8, -35);
  rimLight.target.position.set(0, 2.2, 0);
  scene.add(rimLight, rimLight.target);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.1);
  keyLight.position.set(6, 10, 12);
  scene.add(keyLight);

  const cameraRig = new THREE.Group();
  cameraRig.position.set(0, -4, 10);
  scene.add(cameraRig);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 500);
  cameraRig.add(camera);

  const updateHeroSize = () => {
    const w = heroEl.clientWidth || window.innerWidth;
    const h = heroEl.clientHeight || window.innerHeight;
    camera.aspect = w / h;
    if (w / h >= 0.9) camera.position.set(0, 0.78, -3.5);
    else camera.position.set(0, -0.48, 2.8);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  };
  updateHeroSize();
  window.addEventListener("resize", updateHeroSize);

  const geometriesToDispose: import("three").BufferGeometry[] = [];
  const materialsToDispose: import("three").Material[] = [];
  const texturesToDispose: import("three").Texture[] = [];

  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const G_NONE = 1 << 0;
  const G_TAGS = 1 << 1;
  const G_CHAIN = 1 << 2;
  const makeGroups = (mem: number, filt: number) => ((mem << 16) | filt) >>> 0;

  const steelRingMat = new THREE.MeshStandardMaterial({ color: 0xcfd3da, metalness: 1, roughness: 0.18 });
  const steelLinkMat = new THREE.MeshStandardMaterial({ color: 0xa9afba, metalness: 1, roughness: 0.2 });
  const beadMat = new THREE.MeshPhysicalMaterial({ color: 0x1f3fbf, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 });
  materialsToDispose.push(steelRingMat, steelLinkMat, beadMat);

  const startRingGeo = new THREE.TorusGeometry(0.12, 0.0144, 16, 32);
  startRingGeo.rotateY(Math.PI / 2);
  const endRingGeo = new THREE.TorusGeometry(0.08, 0.0096, 16, 32);
  endRingGeo.rotateY(Math.PI / 2);
  const steelLinkGeo = new THREE.TorusGeometry(0.062, 0.02, 12, 24);
  steelLinkGeo.scale(1, 1.5, 1);
  const beadLinkGeo = new THREE.SphereGeometry(0.068, 24, 24);
  const hangingLoopGeo = new THREE.TorusGeometry(0.075, 0.0225, 16, 32);
  hangingLoopGeo.rotateY(Math.PI / 2);
  const mainRingGeo = new THREE.TorusGeometry(0.5, 0.04, 24, 64);
  geometriesToDispose.push(startRingGeo, endRingGeo, steelLinkGeo, beadLinkGeo, hangingLoopGeo, mainRingGeo);

  const mainRingMesh = new THREE.Mesh(mainRingGeo, steelRingMat);
  mainRingMesh.position.set(0, 3.2, 0);
  scene.add(mainRingMesh);

  const loopDi = (y: number) => {
    const loop = new THREE.Mesh(hangingLoopGeo, steelRingMat);
    loop.position.set(0, y, 0);
    return loop;
  };

  // 1. Buku rapor (menggantikan kaset). Sampul dari tekstur kanvas lokal.
  const createBukuRapor = () => {
    const group = new THREE.Group();
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 320;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#f7f2e6";
    ctx.fillRect(0, 0, 256, 320);
    ctx.fillStyle = "#123568";
    ctx.fillRect(0, 0, 256, 70);
    ctx.fillStyle = "#f7f2e6";
    ctx.font = "800 44px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("RAPOR", 128, 50);
    ctx.fillStyle = "#123568";
    ctx.font = "700 18px system-ui, sans-serif";
    ctx.fillText("SMK TIARA NUSA ONE", 128, 112);
    ctx.fillStyle = "#c9b98f";
    for (let k = 0; k < 6; k++) ctx.fillRect(40, 150 + k * 22, k === 5 ? 110 : 176, 6);
    ctx.strokeStyle = "#b7791f";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(196, 272, 26, 0, Math.PI * 2);
    ctx.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    texturesToDispose.push(tex);

    const sampulGeo = new RoundedBoxGeometry(0.8, 1.02, 0.15, 5, 0.06);
    const sampulMat = new THREE.MeshPhysicalMaterial({ color: 0x1d3f7a, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.1 });
    group.add(new THREE.Mesh(sampulGeo, sampulMat));
    const labelGeo = new RoundedBoxGeometry(0.62, 0.84, 0.05, 4, 0.03);
    const labelMat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: 0.4, clearcoat: 0.6 });
    const label = new THREE.Mesh(labelGeo, labelMat);
    label.position.z = 0.06;
    group.add(label);
    const punggungGeo = new RoundedBoxGeometry(0.08, 1.02, 0.17, 3, 0.03);
    const punggungMat = new THREE.MeshPhysicalMaterial({ color: 0xb7791f, metalness: 0.6, roughness: 0.3, clearcoat: 1 });
    const punggung = new THREE.Mesh(punggungGeo, punggungMat);
    punggung.position.x = -0.38;
    group.add(punggung, loopDi(0.59));
    geometriesToDispose.push(sampulGeo, labelGeo, punggungGeo);
    materialsToDispose.push(sampulMat, labelMat, punggungMat);
    return group;
  };

  // 2. Manik (sama seperti aslinya, warna biru sekolah).
  const createManik = () => {
    const group = new THREE.Group();
    const geo = new THREE.SphereGeometry(0.085, 32, 32);
    geometriesToDispose.push(geo);
    group.add(new THREE.Mesh(geo, beadMat));
    return group;
  };

  // 3. Medali juara (menggantikan cincin mutiara).
  const createMedali = () => {
    const group = new THREE.Group();
    const emas = new THREE.MeshPhysicalMaterial({ color: 0xd4a017, metalness: 1, roughness: 0.22, clearcoat: 0.8 });
    const tepiGeo = new THREE.TorusGeometry(0.36, 0.06, 24, 72);
    const cakramGeo = new THREE.CylinderGeometry(0.33, 0.33, 0.07, 64);
    cakramGeo.rotateX(Math.PI / 2);
    const bintang = new THREE.Shape();
    for (let k = 0; k < 10; k++) {
      const rr = k % 2 === 0 ? 0.2 : 0.085;
      const a = Math.PI / 2 + (k * Math.PI) / 5;
      if (k === 0) bintang.moveTo(rr * Math.cos(a), rr * Math.sin(a));
      else bintang.lineTo(rr * Math.cos(a), rr * Math.sin(a));
    }
    bintang.closePath();
    const bintangGeo = new THREE.ExtrudeGeometry(bintang, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01, bevelSegments: 3 });
    bintangGeo.translate(0, 0, 0.03);
    const bintangMat = new THREE.MeshPhysicalMaterial({ color: 0xfff1c2, metalness: 0.7, roughness: 0.2, clearcoat: 1 });
    group.add(new THREE.Mesh(tepiGeo, emas), new THREE.Mesh(cakramGeo, emas), new THREE.Mesh(bintangGeo, bintangMat), loopDi(0.47));
    geometriesToDispose.push(tepiGeo, cakramGeo, bintangGeo);
    materialsToDispose.push(emas, bintangMat);
    return group;
  };

  // 4. Huruf A (predikat) dari Shape, tanpa unduhan font (menggantikan huruf G).
  const createHurufA = () => {
    const group = new THREE.Group();
    const s = new THREE.Shape();
    s.moveTo(-0.36, -0.37);
    s.lineTo(-0.08, 0.37);
    s.lineTo(0.08, 0.37);
    s.lineTo(0.36, -0.37);
    s.lineTo(0.19, -0.37);
    s.lineTo(0.13, -0.19);
    s.lineTo(-0.13, -0.19);
    s.lineTo(-0.19, -0.37);
    s.closePath();
    const lubang = new THREE.Path();
    lubang.moveTo(-0.08, -0.06);
    lubang.lineTo(0, 0.18);
    lubang.lineTo(0.08, -0.06);
    lubang.closePath();
    s.holes.push(lubang);
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.1, curveSegments: 10, bevelEnabled: true, bevelThickness: 0.1, bevelSize: 0.055, bevelSegments: 8 });
    geo.center();
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xff5512, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
    group.add(new THREE.Mesh(geo, mat), loopDi(0.54));
    geometriesToDispose.push(geo);
    materialsToDispose.push(mat);
    return group;
  };

  // 5. Pensil (menggantikan kunci rumah); ukuran menyesuaikan collider kunci (0.22 x 0.64 x 0.05).
  const createPensil = () => {
    const group = new THREE.Group();
    const badanGeo = new THREE.CylinderGeometry(0.075, 0.075, 0.86, 6);
    const badanMat = new THREE.MeshPhysicalMaterial({ color: 0xf2b705, roughness: 0.35, clearcoat: 0.8 });
    const kayuGeo = new THREE.CylinderGeometry(0.075, 0.012, 0.2, 6);
    kayuGeo.translate(0, -0.53, 0);
    const kayuMat = new THREE.MeshStandardMaterial({ color: 0xe8c79a, roughness: 0.7 });
    const ujungGeo = new THREE.CylinderGeometry(0.02, 0.001, 0.06, 6);
    ujungGeo.translate(0, -0.65, 0);
    const ujungMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2d, roughness: 0.5 });
    const cincinGeo = new THREE.CylinderGeometry(0.079, 0.079, 0.09, 24);
    cincinGeo.translate(0, 0.475, 0);
    const hapusGeo = new THREE.CylinderGeometry(0.072, 0.072, 0.08, 24);
    hapusGeo.translate(0, 0.56, 0);
    const hapusMat = new THREE.MeshPhysicalMaterial({ color: 0xf28c8c, roughness: 0.6 });
    group.add(
      new THREE.Mesh(badanGeo, badanMat),
      new THREE.Mesh(kayuGeo, kayuMat),
      new THREE.Mesh(ujungGeo, ujungMat),
      new THREE.Mesh(cincinGeo, steelRingMat),
      new THREE.Mesh(hapusGeo, hapusMat),
    );
    const loopGeo = new THREE.TorusGeometry(0.07, 0.021, 16, 32);
    loopGeo.rotateY(Math.PI / 2);
    const loop = new THREE.Mesh(loopGeo, steelRingMat);
    loop.position.set(0, 0.67, 0);
    group.add(loop);
    group.scale.setScalar(0.95);
    geometriesToDispose.push(badanGeo, kayuGeo, ujungGeo, cincinGeo, hapusGeo, loopGeo);
    materialsToDispose.push(badanMat, kayuMat, ujungMat, hapusMat);
    return group;
  };

  const charmSpecs = [
    { theta: -50, phi: -64, z: -0.2, collider: { type: "cuboid" as const, hx: 0.42, hy: 0.52, hz: 0.15 }, density: 1.4, offset: 0.64, links: 8, linkLen: 0.06, isBead: false, mesh: createBukuRapor() },
    { theta: -18, phi: -16, z: 0.4, collider: { type: "ball" as const, r: 0.12 }, density: 30, offset: 0.22, links: 9, linkLen: 0.135, isBead: true, mesh: createManik() },
    { theta: 14, phi: 10, z: 0.8, collider: { type: "cuboid" as const, hx: 0.5, hy: 0.5, hz: 0.12 }, density: 1.4, offset: 0.62, links: 9, linkLen: 0.06, isBead: false, mesh: createMedali() },
    { theta: 40, phi: 46, z: 0.15, collider: { type: "cuboid" as const, hx: 0.42, hy: 0.48, hz: 0.12 }, density: 1.4, offset: 0.6, links: 10, linkLen: 0.06, isBead: false, mesh: createHurufA() },
    { theta: 84, phi: 88, z: -0.25, collider: { type: "cuboid" as const, hx: 0.22, hy: 0.64, hz: 0.05 }, density: 4, offset: 0.7, links: 9, linkLen: 0.06, isBead: false, mesh: createPensil() },
  ];

  type Body = import("@dimforge/rapier3d-compat").RigidBody;
  const allBodies: Body[] = [];
  type Chain = {
    isBead: boolean;
    startRingBody: Body;
    startRingMesh: import("three").Mesh;
    linkBodies: Body[];
    smoothedDirs: import("three").Vector3[];
    instMesh: import("three").InstancedMesh;
    endRingBody: Body;
    endRingMesh: import("three").Mesh;
    charmBody: Body;
    charmMesh: import("three").Group;
  };
  const chains: Chain[] = [];

  const createDynamicBody = (x: number, y: number, z: number) => {
    const desc = RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y, z).setLinearDamping(2.3).setAngularDamping(2.9).setCanSleep(true);
    const b = world.createRigidBody(desc);
    b.setGravityScale(-0.25, true);
    allBodies.push(b);
    return b;
  };

  for (const spec of charmSpecs) {
    const thetaRad = ((spec.theta - 90) * Math.PI) / 180;
    const bx = 0.5 * Math.cos(thetaRad);
    const by = 3.2 + 0.5 * Math.sin(thetaRad);
    const bz = 0;
    const anchorBody = world.createRigidBody(RAPIER.RigidBodyDesc.fixed().setTranslation(bx, by, bz));
    const startRingBody = createDynamicBody(bx, by, bz);
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.12 * 0.12, 0.12, 0.12).setDensity(5).setCollisionGroups(makeGroups(G_CHAIN, G_TAGS | G_CHAIN)), startRingBody);
    const startRingMesh = new THREE.Mesh(startRingGeo, steelRingMat);
    scene.add(startRingMesh);
    world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }), anchorBody, startRingBody, true);

    const linkBodies: Body[] = [];
    const smoothedDirs: import("three").Vector3[] = [];
    for (let i = 0; i < spec.links; i++) {
      const lb = createDynamicBody(bx, by - 0.12 - i * spec.linkLen, bz);
      world.createCollider(RAPIER.ColliderDesc.ball(0.1).setDensity(1).setCollisionGroups(makeGroups(G_CHAIN, G_NONE)), lb);
      linkBodies.push(lb);
      smoothedDirs.push(new THREE.Vector3(0, -1, 0));
      if (i === 0) world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -0.12, z: 0 }, { x: 0, y: 0, z: 0 }), startRingBody, lb, true);
      else world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -spec.linkLen, z: 0 }, { x: 0, y: 0, z: 0 }), linkBodies[i - 1]!, lb, true);
    }
    const instMesh = new THREE.InstancedMesh(spec.isBead ? beadLinkGeo : steelLinkGeo, spec.isBead ? beadMat : steelLinkMat, spec.links);
    instMesh.frustumCulled = false;
    scene.add(instMesh);

    const endRingY = by - 0.12 - spec.links * spec.linkLen - 0.08;
    const endRingBody = createDynamicBody(bx, endRingY, bz);
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.08 * 0.12, 0.08, 0.08).setDensity(5).setCollisionGroups(makeGroups(G_CHAIN, G_TAGS | G_CHAIN)), endRingBody);
    const endRingMesh = new THREE.Mesh(endRingGeo, steelRingMat);
    scene.add(endRingMesh);
    world.createImpulseJoint(RAPIER.JointData.spherical({ x: 0, y: -0.08, z: 0 }, { x: 0, y: 0, z: 0 }), linkBodies[linkBodies.length - 1]!, endRingBody, true);

    const charmBody = createDynamicBody(bx, endRingY - spec.offset, spec.z);
    const colDesc = spec.collider.type === "ball" ? RAPIER.ColliderDesc.ball(spec.collider.r) : RAPIER.ColliderDesc.cuboid(spec.collider.hx, spec.collider.hy, spec.collider.hz);
    colDesc.setDensity(spec.density).setCollisionGroups(makeGroups(G_TAGS, G_TAGS));
    world.createCollider(colDesc, charmBody);
    scene.add(spec.mesh);
    world.createImpulseJoint(
      RAPIER.JointData.fixed({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }, { x: 0, y: spec.offset, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }),
      endRingBody,
      charmBody,
      true,
    );
    const phiRad = ((spec.phi - 90) * Math.PI) / 180;
    charmBody.addForce({ x: 0.7 * Math.cos(phiRad), y: 0.7 * Math.sin(phiRad), z: spec.z }, true);
    chains.push({ isBead: spec.isBead, startRingBody, startRingMesh, linkBodies, smoothedDirs, instMesh, endRingBody, endRingMesh, charmBody, charmMesh: spec.mesh });
  }

  const _vZ = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _rotY = new THREE.Quaternion();
  const _worldY = new THREE.Vector3(0, 1, 0);
  const _idQuat = new THREE.Quaternion();
  const _pA = new THREE.Vector3();
  const _pB = new THREE.Vector3();
  const _dir = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  const _linkQuat = new THREE.Quaternion();
  const _twistQuat = new THREE.Quaternion();
  const _scaleOne = new THREE.Vector3(1, 1, 1);
  const _mat4 = new THREE.Matrix4();
  const _raycaster = new THREE.Raycaster();
  const _ndc = new THREE.Vector2();
  const _planeZ0 = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  const _hitP = new THREE.Vector3();
  const YAW_15 = THREE.MathUtils.degToRad(15);
  const YAW_12 = THREE.MathUtils.degToRad(12);

  const clampBodyYaw = (body: Body, limit: number) => {
    const rr = body.rotation();
    _q.set(rr.x, rr.y, rr.z, rr.w);
    _vZ.set(0, 0, 1).applyQuaternion(_q);
    const yaw = Math.atan2(_vZ.x, _vZ.z);
    if (Math.abs(yaw) > limit) {
      const clamped = THREE.MathUtils.clamp(yaw, -limit, limit);
      _rotY.setFromAxisAngle(_worldY, clamped - yaw);
      _q.premultiply(_rotY);
      body.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, false);
      const av = body.angvel();
      body.setAngvel({ x: av.x, y: 0, z: av.z }, false);
    }
  };

  const syncVisuals = (dt: number) => {
    for (const ch of chains) {
      clampBodyYaw(ch.startRingBody, YAW_15);
      clampBodyYaw(ch.endRingBody, YAW_12);
      clampBodyYaw(ch.charmBody, YAW_12);
      if (!ch.charmBody.isSleeping()) {
        const cr = ch.charmBody.rotation();
        _q.set(cr.x, cr.y, cr.z, cr.w);
        _q.slerp(_idQuat, 0.001);
        ch.charmBody.setRotation({ x: _q.x, y: _q.y, z: _q.z, w: _q.w }, false);
      }
      const srP = ch.startRingBody.translation();
      const srR = ch.startRingBody.rotation();
      ch.startRingMesh.position.set(srP.x, srP.y, srP.z);
      ch.startRingMesh.quaternion.set(srR.x, srR.y, srR.z, srR.w);
      const erP = ch.endRingBody.translation();
      const erR = ch.endRingBody.rotation();
      ch.endRingMesh.position.set(erP.x, erP.y, erP.z);
      ch.endRingMesh.quaternion.set(erR.x, erR.y, erR.z, erR.w);
      const cmP = ch.charmBody.translation();
      const cmR = ch.charmBody.rotation();
      ch.charmMesh.position.set(cmP.x, cmP.y, cmP.z);
      ch.charmMesh.quaternion.set(cmR.x, cmR.y, cmR.z, cmR.w);
      const N = ch.linkBodies.length;
      const alpha = Math.min(1, 10 * dt);
      for (let i = 0; i < N; i++) {
        const tA = ch.linkBodies[i]!.translation();
        _pA.set(tA.x, tA.y, tA.z);
        if (i < N - 1) {
          const tB = ch.linkBodies[i + 1]!.translation();
          _pB.set(tB.x, tB.y, tB.z);
          _dir.subVectors(_pB, _pA);
        } else {
          const tPrev = ch.linkBodies[i - 1]!.translation();
          _pB.set(tPrev.x, tPrev.y, tPrev.z);
          _dir.subVectors(_pA, _pB);
        }
        if (_dir.lengthSq() > 1e-8) {
          _dir.normalize();
          ch.smoothedDirs[i]!.lerp(_dir, alpha).normalize();
        }
        if (ch.isBead) _linkQuat.identity();
        else {
          _linkQuat.setFromUnitVectors(_up, ch.smoothedDirs[i]!);
          _twistQuat.setFromAxisAngle(_up, THREE.MathUtils.degToRad(i * 16 + (i % 2) * 90));
          _linkQuat.multiply(_twistQuat);
        }
        _mat4.compose(_pA, _linkQuat, _scaleOne);
        ch.instMesh.setMatrixAt(i, _mat4);
      }
      ch.instMesh.instanceMatrix.needsUpdate = true;
    }
  };

  let gravityLockedToOne = false;
  const setAllGravityScale = (g: number) => {
    if (gravityLockedToOne) return;
    if (g >= 1) gravityLockedToOne = true;
    for (const b of allBodies) b.setGravityScale(g, true);
  };

  world.step();
  syncVisuals(1 / 60);
  renderer.render(scene, camera);
  r.onSiap();

  const mulaiMasuk = () => {
    if (disposed) return;
    const dummy = { progress: 0 };
    physicsTimeline = gsap.timeline({ defaults: { duration: 1.5, ease: "elastic.out(1,1)" }, delay: 0.5 });
    physicsTimeline.to(cameraRig.position, { y: 0 }, 0);
    physicsTimeline.to(dummy, { progress: 1, ease: "none", onUpdate: () => setAllGravityScale(dummy.progress >= 1 ? 1 : -0.25), onComplete: () => setAllGravityScale(1) }, 0);
  };

  let pointerInside = false;
  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    if (e.clientY >= rect.top && e.clientY <= rect.bottom && rect.height > 0 && rect.width > 0) {
      pointerInside = true;
      _ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    } else pointerInside = false;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  const applyMousePush = (dt: number) => {
    if (!pointerInside || dt > 0.1) return;
    camera.updateMatrixWorld();
    _raycaster.setFromCamera(_ndc, camera);
    if (!_raycaster.ray.intersectPlane(_planeZ0, _hitP)) return;
    for (const ch of chains) {
      const p = ch.charmBody.translation();
      const dx = p.x - _hitP.x;
      const dy = p.y - _hitP.y;
      const dz = p.z - _hitP.z;
      const d = Math.hypot(dx, dy, dz);
      if (d > 0 && d < 2) {
        const factor = (4.4 * Math.pow(1 - d / 2, 2) * dt) / d;
        ch.charmBody.applyImpulse({ x: dx * factor, y: dy * factor, z: dz * factor }, true);
      }
    }
  };

  let heroVisible = true;
  const heroObserver = new IntersectionObserver((entries) => {
    heroVisible = entries[0]?.isIntersecting ?? true;
  }, { threshold: 0 });
  heroObserver.observe(heroEl);

  let lastTime = performance.now();
  let accumulator = 0;
  const FIXED_DT = 1 / 60;
  const animateHero = (now: number) => {
    if (disposed) return;
    rafId = requestAnimationFrame(animateHero);
    if (!heroVisible) {
      lastTime = now;
      return;
    }
    const dt = Math.min((now - lastTime) / 1000, 0.1);
    lastTime = now;
    accumulator += dt;
    while (accumulator >= FIXED_DT) {
      applyMousePush(FIXED_DT);
      world.step();
      accumulator -= FIXED_DT;
    }
    syncVisuals(dt || FIXED_DT);
    renderer.render(scene, camera);
  };
  rafId = requestAnimationFrame(animateHero);

  return {
    mulaiMasuk,
    hentikan: () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      physicsTimeline?.kill();
      window.removeEventListener("resize", updateHeroSize);
      window.removeEventListener("pointermove", onPointerMove);
      heroObserver.disconnect();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      envRT.dispose();
      renderer.dispose();
      world.free();
    },
  };
}

/* ---------------------------------------------------------------- versi statis (tanpa WebGL / kurangi gerak) */

function GantunganStatis() {
  return (
    <svg className="glaze-hero-fallback" viewBox="0 0 400 360" role="img" aria-label="Ilustrasi gantungan kunci: buku rapor, medali, huruf A, dan pensil">
      <circle cx="200" cy="40" r="30" fill="none" stroke="#c4c9d2" strokeWidth="7" />
      {[
        [130, 180],
        [175, 120],
        [215, 170],
        [255, 150],
        [300, 190],
      ].map(([x, y], i) => (
        <line key={i} x1={176 + i * 12} y1="62" x2={x} y2={(y ?? 0) - 40} stroke="#b5bbc5" strokeWidth="4" strokeDasharray="6 5" />
      ))}
      <g transform="translate(95 140) rotate(-8)">
        <rect width="74" height="94" rx="8" fill="#1d3f7a" />
        <rect x="9" y="9" width="56" height="76" rx="5" fill="#f7f2e6" />
        <rect x="9" y="9" width="56" height="16" rx="4" fill="#123568" />
        <text x="37" y="21.5" textAnchor="middle" fontSize="10" fontWeight="800" fill="#f7f2e6" fontFamily="system-ui">RAPOR</text>
      </g>
      <circle cx="175" cy="125" r="9" fill="#1f3fbf" />
      <g transform="translate(215 175)">
        <circle r="34" fill="#d4a017" />
        <circle r="27" fill="none" stroke="#f3d27a" strokeWidth="4" />
        <path d="M0 -16 L4.7 -5 L16 -5 L7 2 L10 14 L0 7 L-10 14 L-7 2 L-16 -5 L-4.7 -5Z" fill="#fff1c2" />
      </g>
      <path d="M232 160 L252 104 L262 104 L282 160 L270 160 L266 147 L248 147 L244 160Z M251 137 L263 137 L257 119Z" fill="#ff5512" fillRule="evenodd" />
      <g transform="translate(300 140) rotate(10)">
        <rect x="-6" y="0" width="12" height="70" fill="#f2b705" />
        <rect x="-6.5" y="-8" width="13" height="8" fill="#c4c9d2" />
        <rect x="-6" y="-15" width="12" height="7" rx="2" fill="#f28c8c" />
        <path d="M-6 70 L6 70 L0 88Z" fill="#e8c79a" />
        <path d="M-2 82 L2 82 L0 88Z" fill="#2d2d2d" />
      </g>
    </svg>
  );
}

/* ---------------------------------------------------------------- komponen */

export interface GlazeLandingProps {
  /** Arah masuk (SSO Humanis). Default: /api/auth/login */
  hrefMasuk?: string;
  children?: React.ReactNode;
}

export function GlazeLanding({ hrefMasuk = "/api/auth/login", children }: GlazeLandingProps) {
  const [isCompact, setIsCompact] = useState(false);
  const [activeSection, setActiveSection] = useState<"glaze-hero" | "alur" | "fitur" | "faq">("glaze-hero");
  const [isPaused, setIsPaused] = useState(false);
  const [loaderDone, setLoaderDone] = useState(false);
  const [statis, setStatis] = useState(false);
  const [masuk, setMasuk] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const loaderRef = useRef<HTMLDivElement | null>(null);
  const headerLeftRef = useRef<HTMLDivElement | null>(null);
  const headerRightRef = useRef<HTMLDivElement | null>(null);
  const heroRef = useRef<HTMLElement | null>(null);
  const heroCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const heroLine0Ref = useRef<HTMLSpanElement | null>(null);
  const heroLine1Ref = useRef<HTMLSpanElement | null>(null);
  const heroSubtitleRef = useRef<HTMLParagraphElement | null>(null);
  const heroCtaRef = useRef<HTMLAnchorElement | null>(null);
  const marqueeRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLUListElement | null>(null);
  const timelineSectionRef = useRef<HTMLElement | null>(null);
  const timelineBoxRef = useRef<HTMLDivElement | null>(null);
  const playheadRef = useRef<HTMLDivElement | null>(null);
  const playheadPillRef = useRef<HTMLDivElement | null>(null);
  const statementHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const tileRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tileCanvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const slotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const blockRefs = useRef<(HTMLDivElement | null)[]>([]);
  const innerRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sentenceSlotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const isPlayingRef = useRef(true);

  const squirclePath = useMemo(() => buildSquirclePath(), []);

  // Header ringkas saat scroll
  useEffect(() => {
    const onScroll = () => setIsCompact(window.scrollY > 40);
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Loader + 3D + fisika
  useEffect(() => {
    const heroEl = heroRef.current;
    const canvas = heroCanvasRef.current;
    if (!heroEl || !canvas) return;
    let batal = false;
    let adegan: { mulaiMasuk: () => void; hentikan: () => void } | null = null;
    let tl: gsap.core.Timeline | null = null;
    const tweens: gsap.core.Tween[] = [];
    let sceneReady = false;
    let minTimeReady = false;
    let exitStarted = false;
    let staticTimer: number | null = null;
    let g: GsapLib | null = null;

    const versiStatis = () => {
      if (batal) return;
      setStatis(true);
      staticTimer = window.setTimeout(() => {
        if (batal) return;
        setLoaderDone(true);
        setMasuk(true);
        if (kurangiGerak()) {
          isPlayingRef.current = false;
          setIsPaused(true);
        }
      }, 900);
    };

    const masukHalaman = () => {
      if (batal) return;
      setMasuk(true);
      const lines = [heroLine0Ref.current, heroLine1Ref.current].filter(Boolean);
      const sub = [heroSubtitleRef.current, heroCtaRef.current].filter(Boolean);
      const pills = [headerLeftRef.current, headerRightRef.current].filter(Boolean);
      if (g) {
        tweens.push(
          g.to(lines, { yPercent: 0, duration: 1.2, delay: 0.35, ease: "expo.out" }),
          g.to(sub, { y: 0, opacity: 1, duration: 1.0, delay: 0.55, stagger: 0.1, ease: "expo.out" }),
          g.to(pills, { y: 0, opacity: 1, duration: 0.9, delay: 0.4, stagger: 0.08, ease: "expo.out" }),
        );
      }
      adegan?.mulaiMasuk();
    };

    const keluarLoader = () => {
      if (batal || exitStarted || !sceneReady || !minTimeReady) return;
      exitStarted = true;
      const loaderEl = loaderRef.current;
      if (!g || !loaderEl) {
        setLoaderDone(true);
        masukHalaman();
        return;
      }
      tl = g.timeline();
      tl.to(loaderEl, { clipPath: "inset(0 0 100% 0)", duration: 0.7, ease: "expo.inOut", onStart: masukHalaman, onComplete: () => !batal && setLoaderDone(true) });
    };

    if (kurangiGerak() || !webglTersedia()) {
      versiStatis();
      return;
    }

    const minTimer = window.setTimeout(() => {
      minTimeReady = true;
      keluarLoader();
    }, 900);
    const failsafe = window.setTimeout(() => {
      sceneReady = true;
      minTimeReady = true;
      keluarLoader();
    }, 6000);

    (async () => {
      try {
        const [THREE, env, rbox, rapierMod, gsapLib] = await Promise.all([
          import("three"),
          import("three/examples/jsm/environments/RoomEnvironment.js"),
          import("three/examples/jsm/geometries/RoundedBoxGeometry.js"),
          import("@dimforge/rapier3d-compat"),
          muatGsap(),
        ]);
        if (batal) return;
        if (!gsapLib) throw new Error("gsap");
        g = gsapLib;
        g.set([heroLine0Ref.current, heroLine1Ref.current].filter(Boolean), { yPercent: 105 });
        g.set([heroSubtitleRef.current, heroCtaRef.current].filter(Boolean), { y: 24, opacity: 0 });
        g.set([headerLeftRef.current, headerRightRef.current].filter(Boolean), { y: -20, opacity: 0 });
        const RAPIER = (rapierMod.default ?? rapierMod) as Rapier;
        await RAPIER.init();
        if (batal) return;
        adegan = mulaiAdegan(THREE, env.RoomEnvironment, rbox.RoundedBoxGeometry, RAPIER, g, {
          heroEl,
          canvas,
          onSiap: () => {
            sceneReady = true;
            keluarLoader();
          },
        });
      } catch {
        window.clearTimeout(minTimer);
        window.clearTimeout(failsafe);
        versiStatis();
      }
    })();

    return () => {
      batal = true;
      window.clearTimeout(minTimer);
      window.clearTimeout(failsafe);
      if (staticTimer !== null) window.clearTimeout(staticTimer);
      tl?.kill();
      tweens.forEach((t) => t.kill());
      adegan?.hentikan();
    };
  }, []);

  // Ticker modul ekosistem (dipercepat scroll, sama dengan aslinya)
  useEffect(() => {
    const marquee = marqueeRef.current;
    const track = trackRef.current;
    const list = listRef.current;
    if (!marquee || !track || !list || kurangiGerak()) return;
    let visible = true;
    let jeda = false;
    const obs = new IntersectionObserver((e) => {
      visible = e[0]?.isIntersecting ?? true;
    }, { threshold: 0 });
    obs.observe(marquee);
    const henti = () => { jeda = true; };
    const lanjut = () => { jeda = false; };
    marquee.addEventListener("pointerenter", henti);
    marquee.addEventListener("pointerleave", lanjut);
    marquee.addEventListener("focusin", henti);
    marquee.addEventListener("focusout", lanjut);
    let x = 0;
    let boost = 0;
    let prevScrollY = window.scrollY;
    const onScroll = () => {
      const cur = window.scrollY;
      boost += Math.abs(cur - prevScrollY) * 2.2;
      prevScrollY = cur;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    let rafId = 0;
    let lastT = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastT) / 1000, 0.1);
      lastT = now;
      if (!visible || jeda) return;
      const listWidth = list.offsetWidth;
      if (listWidth <= 0) return;
      const isPhone = window.innerWidth <= 820;
      const speedScale = (window.innerWidth / 1536) * (isPhone ? 2.4 : 1);
      x -= (70 + boost) * dt * speedScale;
      if (x <= -listWidth) x += listWidth;
      boost *= Math.pow(0.04, dt);
      track.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener("scroll", onScroll);
      marquee.removeEventListener("pointerenter", henti);
      marquee.removeEventListener("pointerleave", lanjut);
      marquee.removeEventListener("focusin", henti);
      marquee.removeEventListener("focusout", lanjut);
    };
  }, []);

  // Timeline: playhead (tanggal semester) + tile kanvas bercahaya
  useEffect(() => {
    const section = timelineSectionRef.current;
    const playhead = playheadRef.current;
    const pill = playheadPillRef.current;
    const updateSizes = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      tileRefs.current.forEach((tile, i) => {
        const c = tileCanvasRefs.current[i];
        if (!tile || !c) return;
        const w = tile.clientWidth;
        if (w > 0) {
          tile.style.setProperty("--tile-glow", (w * 0.15).toFixed(2) + "px");
          const size = Math.max(1, Math.round(w * dpr));
          if (c.width !== size || c.height !== size) {
            c.width = size;
            c.height = size;
          }
        }
      });
    };
    updateSizes();
    window.addEventListener("resize", updateSizes);
    let t = 2.4;
    const gambarSemua = () => {
      for (let i = 0; i < 5; i++) {
        const c = tileCanvasRefs.current[i];
        const ctx = c?.getContext("2d");
        if (ctx && c && c.width > 0) gambarTile(ctx, i, c.width, (t / 6 + i * 0.13) % 1);
      }
    };
    const renderPlayhead = () => {
      if (playhead) playhead.style.left = `${8 + 89.6 * (t / 6)}%`;
      const bulan = Math.min(5, Math.floor(t));
      const hari = 1 + Math.floor((t - Math.floor(t)) * HARI_PER_BULAN[bulan]!);
      if (pill) pill.textContent = `${hari} ${NAMA_BULAN[bulan]!.slice(0, 3)}`;
    };
    renderPlayhead();
    gambarSemua();
    if (kurangiGerak()) return () => window.removeEventListener("resize", updateSizes);
    let near = true;
    const obs = new IntersectionObserver((e) => {
      near = e[0]?.isIntersecting ?? true;
    }, { rootMargin: "200px 0px 200px 0px", threshold: 0 });
    if (section) obs.observe(section);
    let rafId = 0;
    let lastT = performance.now();
    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      const dt = Math.min((now - lastT) / 1000, 0.1);
      lastT = now;
      if (!isPlayingRef.current) return;
      t = (t + dt) % 6;
      renderPlayhead();
      if (near) gambarSemua();
    };
    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      obs.disconnect();
      window.removeEventListener("resize", updateSizes);
    };
  }, []);

  // FLIP tile timeline <-> celah kalimat
  useEffect(() => {
    const section = timelineSectionRef.current;
    const timelineBox = timelineBoxRef.current;
    const sentenceEl = statementHeadingRef.current;
    if (!section || !sentenceEl) return;
    const reduced = kurangiGerak();
    let inSentence = false;
    let flightTl: gsap.core.Timeline | null = null;
    let revealTween: gsap.core.Tween | null = null;
    let firstRevealDone = false;
    let g: GsapLib | null = null;
    let batal = false;
    void muatGsap().then((x) => {
      if (!batal) g = x;
    });

    const target = (i: number) => {
      const s = sentenceSlotRefs.current[i]?.getBoundingClientRect();
      const tt = slotRefs.current[i]?.getBoundingClientRect();
      if (!s || !tt || tt.width === 0) return { x: 0, y: 0, scale: 1 };
      return { scale: s.width / tt.width, x: s.left - tt.left + (s.width - tt.width) / 2, y: s.top - tt.top + (s.height - tt.height) / 2 };
    };
    const setBlok = (el: HTMLDivElement, v: { x: number; y: number; scale: number; rotation?: number }, durasi = 0) => {
      el.style.transition = durasi ? `transform ${durasi}s cubic-bezier(.45,0,.55,1)` : "none";
      el.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale}) rotate(${v.rotation ?? 0}deg)`;
    };
    const snap = () => {
      flightTl?.kill();
      flightTl = null;
      for (let i = 0; i < 5; i++) {
        const b = blockRefs.current[i];
        if (!b) continue;
        const v = inSentence ? target(i) : { x: 0, y: 0, scale: 1 };
        if (g) g.set(b, { x: v.x, y: v.y, scale: v.scale, rotation: 0 });
        else setBlok(b, v);
      }
    };
    const flyTo = (ke: boolean) => {
      if (inSentence === ke) return;
      inSentence = ke;
      if (reduced) return snap();
      if (!g) {
        for (let i = 0; i < 5; i++) {
          const b = blockRefs.current[i];
          if (b) setBlok(b, inSentence ? target(i) : { x: 0, y: 0, scale: 1 }, 1.5);
        }
        return;
      }
      flightTl?.kill();
      flightTl = g.timeline();
      for (let i = 0; i < 5; i++) {
        const b = blockRefs.current[i];
        if (!b) continue;
        const start = inSentence ? i * 0.1 : i * 0.05;
        const v = inSentence ? target(i) : { scale: 1, x: 0, y: 0 };
        const angle = Math.random() * 30 - 15;
        flightTl.to(b, { x: v.x, y: v.y, scale: v.scale, duration: 1.5, ease: "power2.inOut" }, start);
        flightTl.to(b, { rotation: angle, duration: 0.75, ease: "power2.in" }, start);
        flightTl.to(b, { rotation: 0, duration: 0.75, ease: "power2.out" }, start + 0.75);
      }
    };
    if (document.fonts?.ready) void document.fonts.ready.then(snap);
    else snap();
    let lastWidth = window.innerWidth;
    const onResize = () => {
      if (window.innerWidth !== lastWidth) {
        lastWidth = window.innerWidth;
        snap();
      }
    };
    window.addEventListener("resize", onResize);
    let onScreen = false;
    const secObs = new IntersectionObserver((e) => {
      onScreen = e[0]?.isIntersecting ?? false;
    }, { threshold: 0 });
    secObs.observe(section);
    let revealObs: IntersectionObserver | null = null;
    if (!reduced && timelineBox && innerRefs.current[0]) {
      revealObs = new IntersectionObserver((e) => {
        if (e[0]?.isIntersecting && !firstRevealDone && g) {
          firstRevealDone = true;
          revealObs?.disconnect();
          if (!inSentence && innerRefs.current[0]) revealTween = g.from(innerRefs.current[0], { y: -300, rotation: 15, duration: 2, ease: "power1.out" });
        }
      }, { rootMargin: "0px 0px 300px 0px", threshold: 0 });
      revealObs.observe(timelineBox);
    }
    let prevY = window.scrollY;
    const onScroll = () => {
      const cur = window.scrollY;
      const delta = cur - prevY;
      prevY = cur;
      if (!onScreen || delta === 0) return;
      const rr = sentenceEl.getBoundingClientRect();
      if (!(rr.top < window.innerHeight && rr.bottom > 0)) return;
      if (delta > 0 && !inSentence) flyTo(true);
      else if (delta < 0 && inSentence) flyTo(false);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      batal = true;
      flightTl?.kill();
      revealTween?.kill();
      secObs.disconnect();
      revealObs?.disconnect();
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    const validIds = ["glaze-hero", "alur", "fitur", "faq"] as const;
    type SectionId = (typeof validIds)[number];
    const isValid = (id: string): id is SectionId => (validIds as readonly string[]).includes(id);

    const syncHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      if (isValid(hash)) setActiveSection(hash);
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    window.addEventListener("popstate", syncHash);

    const obs = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && isValid(entry.target.id)) {
            setActiveSection(entry.target.id);
          }
        }
      },
      { rootMargin: "-35% 0px -45% 0px", threshold: 0 },
    );
    for (const id of validIds) {
      const el = document.getElementById(id);
      if (el) obs.observe(el);
    }
    return () => {
      obs.disconnect();
      window.removeEventListener("hashchange", syncHash);
      window.removeEventListener("popstate", syncHash);
    };
  }, []);

  const togglePause = () => {
    isPlayingRef.current = !isPlayingRef.current;
    setIsPaused(!isPlayingRef.current);
  };

  const scrollToSection = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    if (id === "glaze-hero" || id === "alur" || id === "fitur" || id === "faq") {
      setActiveSection(id);
      if (typeof window !== "undefined" && window.location.hash !== `#${id}`) {
        window.history.pushState(null, "", `#${id}`);
      }
    }
    const target = rootRef.current?.querySelector(`#${id}`) ?? document.getElementById(id);
    target?.scrollIntoView({ behavior: kurangiGerak() ? "auto" : "smooth" });
  };

  const KALIMAT = ["eRapor", "menyatukan nilai", "dari guru, ketuntasan", "tiap mapel, klasemen", "kelas, dan kalender", "akademik sampai rapor terbit."];

  return (
    <div className={`glaze-root${statis ? " is-static" : ""}${masuk ? " is-in" : ""}`} ref={rootRef}>
      <svg width="0" height="0" style={{ position: "absolute", pointerEvents: "none" }} aria-hidden="true">
        <defs>
          <clipPath id="glaze-squircle-clip" clipPathUnits="objectBoundingBox">
            <path d={squirclePath} />
          </clipPath>
        </defs>
      </svg>

      {!loaderDone && (
        <div className="glaze-loader" ref={loaderRef} role="status" aria-label="Menyiapkan halaman eRapor">
          <span className="sr-only">Menyiapkan halaman eRapor…</span>
          <div className="glaze-skeleton-header" aria-hidden="true">
            <div className="glaze-skeleton-pill glaze-skeleton-brand">
              <span className="glaze-skeleton-shape glaze-skeleton-logo" />
              <span className="glaze-skeleton-shape glaze-skeleton-word" />
              <span className="glaze-skeleton-shape glaze-skeleton-nav" />
              <span className="glaze-skeleton-shape glaze-skeleton-nav" />
              <span className="glaze-skeleton-shape glaze-skeleton-nav" />
            </div>
            <div className="glaze-skeleton-pill glaze-skeleton-actions">
              <span className="glaze-skeleton-shape glaze-skeleton-nav" />
              <span className="glaze-skeleton-shape glaze-skeleton-button" />
            </div>
          </div>
          <div className="glaze-skeleton-hero" aria-hidden="true">
            <div className="glaze-skeleton-art">
              <span className="glaze-skeleton-shape glaze-skeleton-paper" />
              <span className="glaze-skeleton-shape glaze-skeleton-medal" />
              <span className="glaze-skeleton-shape glaze-skeleton-pencil" />
            </div>
            <div className="glaze-skeleton-copy">
              <span className="glaze-skeleton-shape glaze-skeleton-title" />
              <span className="glaze-skeleton-shape glaze-skeleton-title glaze-skeleton-title-short" />
              <span className="glaze-skeleton-shape glaze-skeleton-text" />
              <span className="glaze-skeleton-shape glaze-skeleton-text glaze-skeleton-text-short" />
            </div>
          </div>
          <div className="glaze-skeleton-ticker" aria-hidden="true">
            <span className="glaze-skeleton-shape glaze-skeleton-ticker-label" />
            <div className="glaze-skeleton-ticker-items">
              <span className="glaze-skeleton-shape" />
              <span className="glaze-skeleton-shape" />
              <span className="glaze-skeleton-shape" />
            </div>
          </div>
        </div>
      )}
      <noscript><style>{".glaze-loader{display:none}"}</style></noscript>

      <header className={`glaze-header${isCompact ? " is-compact" : ""}`}>
        <div className="glaze-header-pill glaze-header-left" ref={headerLeftRef}>
          <a href="#glaze-hero" onClick={scrollToSection("glaze-hero")} className="glaze-brand-logo" aria-label="eRapor SMK Tiara Nusa One, ke atas">
            <span className="glaze-brand-sticker">
              <StickerPeel
                imageSrc="/logo-tiara-nusa-sticker.png"
                width={36}
                finish="gloss"
                peelBackHoverPct={22}
                peelBackActivePct={36}
                draggable={false}
                intro={false}
              />
            </span>
            <span className="glaze-brand-word">eRapor<span className="glaze-brand-dot" aria-hidden="true" /></span>
          </a>
          <nav className="glaze-header-nav" aria-label="Navigasi halaman">
            <a href="#alur" onClick={scrollToSection("alur")}>Alur</a>
            <a href="#fitur" onClick={scrollToSection("fitur")}>Fitur</a>
            <a href="#glaze-timeline" onClick={scrollToSection("glaze-timeline")}>Semester</a>
            <a href="#faq" onClick={scrollToSection("faq")}>Tanya jawab</a>
            <a href="#glaze-ticker" onClick={scrollToSection("glaze-ticker")}>Ekosistem</a>
          </nav>
        </div>
        <div className="glaze-header-pill glaze-header-right" ref={headerRightRef}>
          <a href="#alur" className="glaze-login-link" onClick={scrollToSection("alur")}>Panduan</a>
          <a href={hrefMasuk} className="glaze-try-chip">Masuk</a>
        </div>
      </header>

      <main>
        <section className="glaze-hero" id="glaze-hero" ref={heroRef} aria-labelledby="judul-hero">
          <canvas className="glaze-hero-canvas" ref={heroCanvasRef} aria-hidden="true" />
          {statis ? <GantunganStatis /> : null}
          <div className="glaze-hero-content">
            <h1 className="glaze-hero-title" id="judul-hero">
              <span className="glaze-hero-line-mask"><span className="glaze-hero-line-inner" ref={heroLine0Ref}>Rapor yang</span></span>
              <span className="glaze-hero-line-mask"><span className="glaze-hero-line-inner" ref={heroLine1Ref}>jelas</span></span>
            </h1>
            <p className="glaze-hero-subtitle" ref={heroSubtitleRef}>
              Tempat guru, wali kelas, dan Kepala Sekolah SMK Tiara Nusa One menyiapkan rapor siswa
            </p>
          </div>
        </section>

        <section className="glaze-ticker-section" id="glaze-ticker" aria-labelledby="judul-ticker">
          <p className="glaze-ticker-caption" id="judul-ticker">Terhubung dengan ekosistem SMK Tiara Nusa One</p>
          <div className="glaze-ticker-marquee" ref={marqueeRef}>
            <div className="glaze-ticker-track" ref={trackRef}>
              <ul className="glaze-ticker-list" ref={listRef}>
                {MODUL_EKOSISTEM.map((m) => (
                  <li key={m.key} className={`glaze-ticker-item${m.key === "eraport" ? " is-current" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.icon} alt="" width={36} height={36} loading="lazy" decoding="async" />
                    <span><strong>{m.name}</strong><small>{m.role}</small></span>
                  </li>
                ))}
              </ul>
              <ul className="glaze-ticker-list" aria-hidden="true">
                {MODUL_EKOSISTEM.map((m) => (
                  <li key={`c-${m.key}`} className={`glaze-ticker-item${m.key === "eraport" ? " is-current" : ""}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={m.icon} alt="" width={36} height={36} loading="lazy" decoding="async" />
                    <span><strong>{m.name}</strong><small>{m.role}</small></span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="glaze-timeline-section" id="glaze-timeline" ref={timelineSectionRef} aria-labelledby="judul-statement">
          <div className="glaze-timeline-block">
            <div className="glaze-timeline-box" ref={timelineBoxRef}>
              <div className="glaze-timeline-panel" />
              <button type="button" className="glaze-pause-btn" aria-label={isPaused ? "Putar animasi semester" : "Jeda animasi semester"} aria-pressed={isPaused} onClick={togglePause}>
                {isPaused ? (
                  <svg viewBox="0 0 11 12" fill="currentColor" aria-hidden="true"><path d="M1 0.5L10.5 6L1 11.5V0.5Z" /></svg>
                ) : (
                  <svg viewBox="0 0 11 12" fill="currentColor" aria-hidden="true"><rect x="0" y="0" width="3.5" height="12" rx="1" /><rect x="7.5" y="0" width="3.5" height="12" rx="1" /></svg>
                )}
              </button>
              <div className="glaze-ruler" aria-hidden="true">
                {BULAN_RULER.map((b, idx) => (
                  <React.Fragment key={b}>
                    <span className="glaze-ruler-label">{b}</span>
                    {idx < BULAN_RULER.length - 1 && (<><i className="glaze-ruler-tick" /><i className="glaze-ruler-tick" /></>)}
                  </React.Fragment>
                ))}
              </div>
              <span className="glaze-track-label glaze-label-v1" aria-hidden="true">Guru</span>
              <span className="glaze-track-label glaze-label-v2" aria-hidden="true">Wali</span>
              <div className="glaze-track-lane glaze-track-v1" />
              <div className="glaze-track-lane glaze-track-v2" />
              {[0, 1, 2, 3, 4].map((idx) => (
                <div key={idx} className={`glaze-clip-slot glaze-clip-slot-${idx}`} ref={(el) => { slotRefs.current[idx] = el; }}>
                  <div className="glaze-clip-block" ref={(el) => { blockRefs.current[idx] = el; }}>
                    <div className="glaze-clip-inner" ref={(el) => { innerRefs.current[idx] = el; }}>
                      <div className={`glaze-tile glaze-tile-${idx}`} ref={(el) => { tileRefs.current[idx] = el; }}>
                        <canvas ref={(el) => { tileCanvasRefs.current[idx] = el; }} aria-hidden="true" />
                      </div>
                    </div>
                  </div>
                </div>
              ))}
              <div className="glaze-playhead" ref={playheadRef} aria-hidden="true">
                <div className="glaze-playhead-pill" ref={playheadPillRef}>3 Sep</div>
              </div>
            </div>
          </div>

          <div className="glaze-statement-block" id="glaze-statement">
            <h2 className="glaze-statement-heading" ref={statementHeadingRef} id="judul-statement">
              {KALIMAT.map((teks, i) => (
                <React.Fragment key={teks}>
                  {teks}
                  {i < 5 ? <>{" "}<span className="glaze-slot" ref={(el) => { sentenceSlotRefs.current[i] = el; }} />{" "}</> : null}
                </React.Fragment>
              ))}
            </h2>
          </div>
          <div className="glaze-timeline-spacer" />
        </section>
        {children}
      </main>
      <FloatingDockNav
        ariaLabel="Navigasi cepat eRapor"
        items={[
          { label: "Beranda", href: "#glaze-hero", active: activeSection === "glaze-hero", icon: <Home size={20} />, onClick: scrollToSection("glaze-hero") },
          { label: "Alur", href: "#alur", active: activeSection === "alur", icon: <ListChecks size={20} />, onClick: scrollToSection("alur") },
          { label: "Fitur", href: "#fitur", active: activeSection === "fitur", icon: <Layers size={20} />, onClick: scrollToSection("fitur") },
          { label: "Tanya jawab", href: "#faq", active: activeSection === "faq", icon: <HelpCircle size={20} />, onClick: scrollToSection("faq") },
          { label: "Masuk SSO", href: hrefMasuk, icon: <LogIn size={20} /> },
        ]}
      />
    </div>
  );
}

export default GlazeLanding;
