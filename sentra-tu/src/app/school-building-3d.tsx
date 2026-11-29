"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import type * as ThreeNS from "three";

type DioramaStep = {
  readonly index: string;
  readonly shortLabel: string;
  readonly eyebrow: string;
  readonly titleMain: string;
  readonly titleAccent: string;
  readonly description: string;
  readonly cardTitle: string;
  readonly cardTag: string;
  readonly cardRows: readonly { readonly label: string; readonly value: string; readonly tone?: "ok" | "warn" | "info" }[];
  readonly ctaLabel: string;
  readonly ctaHref: string;
  readonly camPos: readonly [number, number, number];
  readonly target: readonly [number, number, number];
};

const DIORAMA_STEPS: readonly DioramaStep[] = [
  {
    index: "01",
    shortLabel: "Gedung utama",
    eyebrow: "Tata Usaha SMK Tiara Nusa One",
    titleMain: "Administrasi Tata Usaha",
    titleAccent: "dalam satu ruang kerja",
    description:
      "Kelola surat keluar, laporan TU, dan keuangan siswa secara tertata dengan autentikasi terpusat Humanis Insight",
    cardTitle: "Cakupan layanan SENTRA",
    cardTag: "Terhubung SSO",
    cardRows: [
      { label: "Persuratan", value: "Draf & verifikasi terpisah", tone: "info" },
      { label: "Keuangan siswa", value: "Tagihan SPP & SPMB", tone: "ok" },
      { label: "Pelaporan", value: "Tersinkron ke Humanis", tone: "ok" },
    ],
    ctaLabel: "Masuk ke SENTRA",
    ctaHref: "/masuk",
    camPos: [-10.5, 13.5, 16.5],
    target: [-2.4, 2.3, 0.2],
  },
  {
    index: "02",
    shortLabel: "Persuratan",
    eyebrow: "Langkah 1 · Area layanan sekolah",
    titleMain: "Susun surat keluar,",
    titleAccent: "pantau setiap tahap",
    description:
      "Petugas TU menyusun draf surat resmi dengan nomor tujuan jelas lalu mengajukan ke antrean pemeriksa",
    cardTitle: "Alur surat keluar",
    cardTag: "Petugas TU",
    cardRows: [
      { label: "Tahap 1", value: "Draf dicatat oleh petugas", tone: "info" },
      { label: "Tahap 2", value: "Diajukan ke pemeriksa", tone: "warn" },
      { label: "Tahap 3", value: "Terverifikasi & tercatat audit", tone: "ok" },
    ],
    ctaLabel: "Buka surat keluar",
    ctaHref: "/masuk?returnTo=%2Fsurat",
    camPos: [10.4, 10.6, 11.4],
    target: [14.4, 1.3, 0.2],
  },
  {
    index: "03",
    shortLabel: "Verifikasi",
    eyebrow: "Langkah 2 · Pemeriksa TU",
    titleMain: "Diperiksa terpisah,",
    titleAccent: "jejak audit terjaga",
    description:
      "Pemeriksa TU meninjau surat dan pembayaran buatan petugas lain agar pemisahan tugas tetap ditegakkan di server",
    cardTitle: "Kontrol pemisahan tugas",
    cardTag: "Pemeriksa TU",
    cardRows: [
      { label: "Verifikasi sendiri", value: "Ditolak otomatis di server", tone: "warn" },
      { label: "Penolakan & batal", value: "Wajib menyertakan alasan", tone: "info" },
      { label: "Riwayat tindakan", value: "Tersimpan per dokumen", tone: "ok" },
    ],
    ctaLabel: "Lihat ruang kerja",
    ctaHref: "/masuk?returnTo=%2Fdashboard",
    camPos: [25.6, 10.4, 11.2],
    target: [29.4, 1.3, 0.2],
  },
  {
    index: "04",
    shortLabel: "Keuangan",
    eyebrow: "Langkah 3 · Keuangan siswa",
    titleMain: "Tagihan dan bukti,",
    titleAccent: "saldo akurat",
    description:
      "Pencatatan tagihan SPP dan SPMB terpisah dari pengesahan pembayaran sehingga rekap bulanan dan semester selalu konsisten",
    cardTitle: "Ringkasan modul keuangan",
    cardTag: "Terverifikasi",
    cardRows: [
      { label: "Jenis tagihan", value: "SPP · SPMB · Tahunan", tone: "info" },
      { label: "Status bukti", value: "Menunggu lalu terverifikasi", tone: "warn" },
      { label: "Rekap capaian", value: "Bulanan & semester", tone: "ok" },
    ],
    ctaLabel: "Buka keuangan siswa",
    ctaHref: "/masuk?returnTo=%2Fkeuangan",
    camPos: [40.8, 10.6, 11.4],
    target: [44.6, 1.3, 0.2],
  },
  {
    index: "05",
    shortLabel: "Humanis SSO",
    eyebrow: "Langkah 4 · Humanis Insight",
    titleMain: "Satu laporan,",
    titleAccent: "masuk dashboard",
    description:
      "Laporan TU berversi dikirim melalui jalur layanan bertanda tangan RS256 ke dashboard Kepala Sekolah di Humanis Insight",
    cardTitle: "Sinkronisasi lintas aplikasi",
    cardTag: "RS256 & OIDC",
    cardRows: [
      { label: "Akses masuk", value: "OIDC Authorization Code PKCE", tone: "ok" },
      { label: "Pengiriman laporan", value: "Outbox & idempotency key", tone: "info" },
      { label: "Keputusan final", value: "Terkonfirmasi dua arah", tone: "ok" },
    ],
    ctaLabel: "Masuk lewat Humanis",
    ctaHref: "/masuk",
    camPos: [55.8, 10.8, 11.6],
    target: [59.6, 1.4, 0.2],
  },
];

const TOUR_INTERVAL_MS = 6500;

type ConnectionLike = { saveData?: boolean };

function subscribeStaticPreference(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getStaticPreferenceSnapshot() {
  if (typeof window === "undefined") return false;
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const conn = (navigator as Navigator & { connection?: ConnectionLike }).connection;
  return reduced || Boolean(conn?.saveData);
}

function makeFloorGridTexture(THREE: typeof ThreeNS) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#ECE9E2";
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = "#DEDAD0";
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= 512; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(34, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makePlaqueTexture(
  THREE: typeof ThreeNS,
  text: string,
  opts?: { bg?: string; fg?: string; accent?: string; w?: number; h?: number; size?: number },
) {
  const w = opts?.w ?? 512;
  const h = opts?.h ?? 112;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = opts?.bg ?? "#B9824A";
    ctx.fillRect(0, 0, w, h);
    if (opts?.accent) {
      ctx.fillStyle = opts.accent;
      ctx.fillRect(0, 0, 14, h);
    }
    ctx.fillStyle = opts?.fg ?? "#FFFFFF";
    ctx.font = `700 ${opts?.size ?? 40}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, w / 2, h / 2 + 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeBoardTexture(THREE: typeof ThreeNS, heading: string, lines: readonly string[]) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#14263C";
    ctx.fillRect(0, 0, 512, 320);
    ctx.fillStyle = "#B9824A";
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(heading, 28, 28);

    lines.forEach((line, idx) => {
      const y = 104 + idx * 66;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(24, y - 22, 464, 48);
      ctx.fillStyle = idx === 0 ? "#4ADE80" : idx === 1 ? "#F5B971" : "#93C5FD";
      ctx.beginPath();
      ctx.arc(46, y + 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#F8FAFC";
      ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
      ctx.fillText(line, 68, y + 3);
    });
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRoundedBoxGeometry(
  THREE: typeof ThreeNS,
  width: number,
  height: number,
  depth: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, depth / 2);
  const shape = new THREE.Shape();
  const x = -width / 2;
  const y = -depth / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + width - r, y);
  shape.quadraticCurveTo(x + width, y, x + width, y + r);
  shape.lineTo(x + width, y + depth - r);
  shape.quadraticCurveTo(x + width, y + depth, x + width - r, y + depth);
  shape.lineTo(x + r, y + depth);
  shape.quadraticCurveTo(x, y + depth, x, y + depth - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.rotateX(-Math.PI / 2);
  return geo;
}

export function SchoolBuilding3D() {
  const preferStatic = useSyncExternalStore(
    subscribeStaticPreference,
    getStaticPreferenceSnapshot,
    () => false,
  );

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const [autoTour, setAutoTour] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);
  const [dragging, setDragging] = useState(false);

  const stepRef = useRef(0);
  const orbitRef = useRef({
    yawOffset: 0,
    pitchOffset: 0,
    zoom: 1,
    hoverX: 0,
    hoverY: 0,
  });
  const dragRef = useRef({ active: false, pointerId: -1, lastX: 0, lastY: 0 });

  useEffect(() => {
    stepRef.current = stepIdx;
  }, [stepIdx]);

  useEffect(() => {
    if (preferStatic || !autoTour || webglFailed) return;
    const timer = window.setInterval(() => {
      setStepIdx(prev => (prev + 1) % DIORAMA_STEPS.length);
    }, TOUR_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [autoTour, preferStatic, webglFailed]);

  useEffect(() => {
    if (preferStatic || webglFailed) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    let disposed = false;
    let rafId = 0;
    let observer: ResizeObserver | null = null;
    let renderer: ThreeNS.WebGLRenderer | null = null;
    const geometries: ThreeNS.BufferGeometry[] = [];
    const materials: ThreeNS.Material[] = [];
    const textures: ThreeNS.Texture[] = [];

    const trackGeo = <T extends ThreeNS.BufferGeometry>(g: T): T => {
      geometries.push(g);
      return g;
    };
    const trackMat = <T extends ThreeNS.Material>(m: T): T => {
      materials.push(m);
      return m;
    };
    const trackTex = <T extends ThreeNS.Texture>(t: T): T => {
      textures.push(t);
      return t;
    };

    void import("three")
      .then(THREE => {
        if (disposed || !canvas) return;

        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: false,
            powerPreference: "high-performance",
          });
        } catch {
          setWebglFailed(true);
          return;
        }

        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.06;
        renderer.outputColorSpace = THREE.SRGBColorSpace;

        const scene = new THREE.Scene();
        scene.background = new THREE.Color("#E8E5DF");
        scene.fog = new THREE.Fog("#E8E5DF", 34, 82);

        const camera = new THREE.PerspectiveCamera(34, 16 / 10, 0.5, 160);
        const startStep = DIORAMA_STEPS[stepRef.current]!;
        camera.position.set(...startStep.camPos);
        const currentLookAt = new THREE.Vector3(...startStep.target);
        camera.lookAt(currentLookAt);

        // Studio three-point lighting with crisp soft diagonal shadows
        const hemiLight = new THREE.HemisphereLight("#FFFDF8", "#C8CED8", 1.15);
        scene.add(hemiLight);

        const sunLight = new THREE.DirectionalLight("#FFF5E6", 1.8);
        sunLight.position.set(16, 26, 15);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        sunLight.shadow.camera.near = 2;
        sunLight.shadow.camera.far = 75;
        sunLight.shadow.camera.left = -22;
        sunLight.shadow.camera.right = 22;
        sunLight.shadow.camera.top = 20;
        sunLight.shadow.camera.bottom = -20;
        sunLight.shadow.bias = -0.00035;
        sunLight.shadow.normalBias = 0.025;
        sunLight.shadow.radius = 3.5;
        scene.add(sunLight);
        scene.add(sunLight.target);

        const fillLight = new THREE.DirectionalLight("#DCE9F8", 0.45);
        fillLight.position.set(-18, 12, -12);
        scene.add(fillLight);

        // Shared architectural clay materials
        const floorTex = trackTex(makeFloorGridTexture(THREE));
        const matFloor = trackMat(
          new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92, metalness: 0.0 }),
        );
        const matWall = trackMat(
          new THREE.MeshStandardMaterial({ color: "#F7F5F0", roughness: 0.85, metalness: 0.02 }),
        );
        const matCapGold = trackMat(
          new THREE.MeshStandardMaterial({ color: "#B9824A", roughness: 0.45, metalness: 0.08 }),
        );
        const matNavy = trackMat(
          new THREE.MeshStandardMaterial({ color: "#173B63", roughness: 0.42, metalness: 0.1 }),
        );
        const matDarkNavy = trackMat(
          new THREE.MeshStandardMaterial({ color: "#102B47", roughness: 0.35, metalness: 0.15 }),
        );
        const matWood = trackMat(
          new THREE.MeshStandardMaterial({ color: "#D6AE80", roughness: 0.65, metalness: 0.02 }),
        );
        const matSoftGray = trackMat(
          new THREE.MeshStandardMaterial({ color: "#E3E6EC", roughness: 0.78, metalness: 0.02 }),
        );
        const matRoad = trackMat(
          new THREE.MeshStandardMaterial({ color: "#2D343E", roughness: 0.88, metalness: 0.02 }),
        );
        const matLeaf1 = trackMat(
          new THREE.MeshStandardMaterial({ color: "#4D8B5B", roughness: 0.78 }),
        );
        const matLeaf2 = trackMat(
          new THREE.MeshStandardMaterial({ color: "#3A7248", roughness: 0.8 }),
        );
        const matTrunk = trackMat(
          new THREE.MeshStandardMaterial({ color: "#7B5B42", roughness: 0.9 }),
        );
        const matSkin = trackMat(
          new THREE.MeshStandardMaterial({ color: "#E8BC96", roughness: 0.72 }),
        );
        const matScreen = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#1B2E45",
            emissive: "#234974",
            emissiveIntensity: 0.35,
            roughness: 0.25,
          }),
        );
        const matPath = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#C5894B",
            emissive: "#B9824A",
            emissiveIntensity: 0.28,
            roughness: 0.4,
          }),
        );
        const matBeacon = trackMat(
          new THREE.MeshStandardMaterial({
            color: "#F2C078",
            emissive: "#E89A3C",
            emissiveIntensity: 0.9,
            roughness: 0.2,
          }),
        );

        // Floor plane
        const floor = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(160, 90)), matFloor);
        floor.rotation.x = -Math.PI / 2;
        floor.position.set(30, 0, 0);
        floor.receiveShadow = true;
        scene.add(floor);

        // Helper builders
        function addBox(
          parent: ThreeNS.Object3D,
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
          mat: ThreeNS.Material,
          cast = true,
        ) {
          const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
          mesh.position.set(x, y, z);
          mesh.castShadow = cast;
          mesh.receiveShadow = true;
          parent.add(mesh);
          return mesh;
        }

        function addTree(parent: ThreeNS.Object3D, x: number, z: number, scale = 1) {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          const trunk = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.11 * scale, 0.16 * scale, 0.9 * scale, 10)),
            matTrunk,
          );
          trunk.position.y = 0.45 * scale;
          trunk.castShadow = true;
          g.add(trunk);

          const spheres: Array<[number, number, number, number, ThreeNS.Material]> = [
            [0, 1.3 * scale, 0, 0.62 * scale, matLeaf1],
            [0.32 * scale, 1.1 * scale, 0.18 * scale, 0.44 * scale, matLeaf2],
            [-0.28 * scale, 1.15 * scale, -0.14 * scale, 0.46 * scale, matLeaf1],
            [0.05 * scale, 1.65 * scale, -0.08 * scale, 0.38 * scale, matLeaf2],
          ];
          for (const [sx, sy, sz, sr, sm] of spheres) {
            const foliage = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(sr, 14, 12)), sm);
            foliage.position.set(sx, sy, sz);
            foliage.castShadow = true;
            foliage.receiveShadow = true;
            g.add(foliage);
          }
          parent.add(g);
          return g;
        }

        function addPotPlant(parent: ThreeNS.Object3D, x: number, z: number) {
          const g = new THREE.Group();
          g.position.set(x, 0, z);
          const pot = new THREE.Mesh(
            trackGeo(new THREE.CylinderGeometry(0.24, 0.18, 0.42, 12)),
            matSoftGray,
          );
          pot.position.y = 0.21;
          pot.castShadow = true;
          pot.receiveShadow = true;
          g.add(pot);
          const bush = new THREE.Mesh(trackGeo(new THREE.DodecahedronGeometry(0.32, 1)), matLeaf1);
          bush.position.y = 0.56;
          bush.castShadow = true;
          g.add(bush);
          parent.add(g);
        }

        const animatedCharacters: Array<{ group: ThreeNS.Group; baseY: number; phase: number }> = [];

        function addPerson(
          parent: ThreeNS.Object3D,
          x: number,
          z: number,
          shirtHex: string,
          rotY = 0,
          seated = false,
        ) {
          const g = new THREE.Group();
          g.position.set(x, seated ? 0.35 : 0, z);
          g.rotation.y = rotY;

          const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: shirtHex, roughness: 0.65 }));
          const legMat = trackMat(new THREE.MeshStandardMaterial({ color: "#283548", roughness: 0.8 }));

          if (!seated) {
            addBox(g, 0.14, 0.52, 0.14, -0.1, 0.26, 0, legMat);
            addBox(g, 0.14, 0.52, 0.14, 0.1, 0.26, 0, legMat);
          }
          const torso = new THREE.Mesh(
            trackGeo(new THREE.CapsuleGeometry(0.21, 0.42, 6, 12)),
            shirtMat,
          );
          torso.position.y = seated ? 0.45 : 0.84;
          torso.castShadow = true;
          torso.receiveShadow = true;
          g.add(torso);

          const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 14, 12)), matSkin);
          head.position.y = seated ? 0.94 : 1.34;
          head.castShadow = true;
          g.add(head);

          const hair = new THREE.Mesh(
            trackGeo(new THREE.SphereGeometry(0.185, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58)),
            matDarkNavy,
          );
          hair.position.y = seated ? 0.97 : 1.37;
          g.add(hair);

          parent.add(g);
          animatedCharacters.push({ group: g, baseY: g.position.y, phase: x * 0.7 + z });
        }

        function addCounter(
          parent: ThreeNS.Object3D,
          x: number,
          z: number,
          w: number,
          d: number,
          monitors = 1,
        ) {
          addBox(parent, w, 0.92, d, x, 0.46, z, matWall);
          addBox(parent, w + 0.08, 0.08, d + 0.08, x, 0.95, z, matWood);
          addBox(parent, w - 0.12, 0.14, 0.06, x, 0.1, z + d / 2 + 0.02, matDarkNavy, false);

          for (let i = 0; i < monitors; i++) {
            const mx = monitors === 1 ? x : x - w * 0.24 + (i * w * 0.48) / Math.max(1, monitors - 1);
            addBox(parent, 0.08, 0.22, 0.08, mx, 1.08, z - 0.08, matDarkNavy);
            addBox(parent, 0.56, 0.36, 0.05, mx, 1.28, z - 0.08, matScreen);
          }
        }

        function addChairRow(parent: ThreeNS.Object3D, x: number, z: number, count: number) {
          addBox(parent, count * 0.68, 0.06, 0.42, x, 0.38, z, matDarkNavy);
          for (let i = 0; i < count; i++) {
            const cx = x - ((count - 1) * 0.68) / 2 + i * 0.68;
            addBox(parent, 0.54, 0.08, 0.44, cx, 0.44, z, matCapGold);
            addBox(parent, 0.54, 0.42, 0.08, cx, 0.68, z + 0.19, matCapGold);
          }
        }

        function addCutawayRoom(
          centerX: number,
          roomW: number,
          roomD: number,
          plaqueText: string,
          hasLeftDoor = true,
          hasRightDoor = true,
        ) {
          const room = new THREE.Group();
          room.position.set(centerX, 0, 0);
          scene.add(room);

          const wallH = 3.2;
          const wallT = 0.24;
          const capH = 0.1;

          // Floor tint inside room
          const innerFloor = new THREE.Mesh(
            trackGeo(new THREE.PlaneGeometry(roomW - 0.1, roomD - 0.1)),
            trackMat(new THREE.MeshStandardMaterial({ color: "#F5F2EC", roughness: 0.9 })),
          );
          innerFloor.rotation.x = -Math.PI / 2;
          innerFloor.position.y = 0.015;
          innerFloor.receiveShadow = true;
          room.add(innerFloor);

          // Back wall + gold top cap
          addBox(room, roomW, wallH, wallT, 0, wallH / 2, -roomD / 2, matWall);
          addBox(room, roomW + 0.02, capH, wallT + 0.04, 0, wallH + capH / 2, -roomD / 2, matCapGold, false);

          // Left wall (split if doorway)
          if (hasLeftDoor) {
            addBox(room, wallT, wallH, 2.3, -roomW / 2, wallH / 2, -roomD / 2 + 1.15, matWall);
            addBox(room, wallT + 0.04, capH, 2.32, -roomW / 2, wallH + capH / 2, -roomD / 2 + 1.15, matCapGold, false);
            addBox(room, wallT, wallH, 2.3, -roomW / 2, wallH / 2, roomD / 2 - 1.15, matWall);
            addBox(room, wallT + 0.04, capH, 2.32, -roomW / 2, wallH + capH / 2, roomD / 2 - 1.15, matCapGold, false);
          } else {
            addBox(room, wallT, wallH, roomD, -roomW / 2, wallH / 2, 0, matWall);
            addBox(room, wallT + 0.04, capH, roomD, -roomW / 2, wallH + capH / 2, 0, matCapGold, false);
          }

          // Right wall (split if doorway)
          if (hasRightDoor) {
            addBox(room, wallT, wallH, 2.3, roomW / 2, wallH / 2, -roomD / 2 + 1.15, matWall);
            addBox(room, wallT + 0.04, capH, 2.32, roomW / 2, wallH + capH / 2, -roomD / 2 + 1.15, matCapGold, false);
            addBox(room, wallT, wallH, 2.3, roomW / 2, wallH / 2, roomD / 2 - 1.15, matWall);
            addBox(room, wallT + 0.04, capH, 2.32, roomW / 2, wallH + capH / 2, roomD / 2 - 1.15, matCapGold, false);
          } else {
            addBox(room, wallT, wallH, roomD, roomW / 2, wallH / 2, 0, matWall);
            addBox(room, wallT + 0.04, capH, roomD, roomW / 2, wallH + capH / 2, 0, matCapGold, false);
          }

          // Low front curb with gold trim (nadi cutaway frame feel)
          addBox(room, roomW, 0.24, wallT, 0, 0.12, roomD / 2, matWall, false);
          addBox(room, roomW + 0.02, 0.08, wallT + 0.02, 0, 0.26, roomD / 2, matCapGold, false);

          // Room plaque on back wall
          const plaqueTex = trackTex(makePlaqueTexture(THREE, plaqueText));
          const plaqueMat = trackMat(
            new THREE.MeshStandardMaterial({ map: plaqueTex, roughness: 0.4 }),
          );
          const plaque = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(3.1, 0.62, 0.08)), plaqueMat);
          plaque.position.set(0, 2.55, -roomD / 2 + 0.16);
          room.add(plaque);

          return room;
        }

        // =================================================================
        // STATION 01: MODERN ARCHITECTURAL SCHOOL BUILDING (KAMPUS)
        // =================================================================
        const campus = new THREE.Group();
        campus.position.set(0, 0, 0);
        scene.add(campus);

        // Main podium base
        const podium = new THREE.Mesh(
          trackGeo(createRoundedBoxGeometry(THREE, 8.8, 2.2, 5.8, 0.45)),
          matWall,
        );
        podium.position.set(0, 0, -0.4);
        podium.castShadow = true;
        podium.receiveShadow = true;
        campus.add(podium);

        // Main tower (sculptural rounded white architectural volume)
        const tower = new THREE.Mesh(
          trackGeo(createRoundedBoxGeometry(THREE, 5.4, 6.2, 4.4, 0.65)),
          matWall,
        );
        tower.position.set(-0.6, 2.15, -0.6);
        tower.castShadow = true;
        tower.receiveShadow = true;
        campus.add(tower);

        // Dark navy window ribbon bands on tower
        for (let floorIdx = 0; floorIdx < 4; floorIdx++) {
          const fy = 3.1 + floorIdx * 1.15;
          addBox(campus, 5.52, 0.48, 4.52, -0.6, fy, -0.6, matDarkNavy, false);
          // Window mullions
          for (let m = -2; m <= 2; m++) {
            addBox(campus, 0.14, 0.52, 4.58, -0.6 + m * 0.95, fy, -0.6, matWall, false);
          }
        }

        // Signature tall warm-gold architectural fin on right side of tower
        addBox(campus, 0.45, 7.9, 2.6, 2.65, 3.95, -0.9, matCapGold);
        const finSignTex = trackTex(
          makePlaqueTexture(THREE, "SMK TIARA NUSA", {
            bg: "#B9824A",
            fg: "#FFFDF8",
            w: 512,
            h: 128,
            size: 42,
          }),
        );
        const finSign = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(2.2, 0.55)),
          trackMat(new THREE.MeshStandardMaterial({ map: finSignTex, roughness: 0.4 })),
        );
        finSign.position.set(2.65, 7.1, 0.42);
        campus.add(finSign);

        // Top facade SENTRA sign on main tower
        const topSignTex = trackTex(
          makePlaqueTexture(THREE, "SENTRA", {
            bg: "#F7F5F0",
            fg: "#102B47",
            accent: "#B9824A",
            w: 512,
            h: 144,
            size: 72,
          }),
        );
        const topSign = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(3.2, 0.9)),
          trackMat(new THREE.MeshStandardMaterial({ map: topSignTex, roughness: 0.5 })),
        );
        topSign.position.set(-0.6, 7.65, 1.68);
        campus.add(topSign);

        // Entrance canopy + dark glass doorway
        addBox(campus, 3.4, 0.24, 1.6, -0.6, 2.15, 2.75, matWall);
        addBox(campus, 3.45, 0.08, 1.65, -0.6, 2.31, 2.75, matCapGold, false);
        addBox(campus, 2.1, 1.85, 0.2, -0.6, 0.93, 2.52, matDarkNavy, false);
        const canopyTex = trackTex(
          makePlaqueTexture(THREE, "TATA USAHA · SSO", {
            bg: "#173B63",
            fg: "#FFFFFF",
            w: 512,
            h: 96,
            size: 36,
          }),
        );
        const canopySign = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(2.7, 0.44)),
          trackMat(new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.4 })),
        );
        canopySign.position.set(-0.6, 2.15, 3.57);
        campus.add(canopySign);

        // Side low annex wing (sports court / multipurpose hall accent)
        const annex = new THREE.Mesh(
          trackGeo(createRoundedBoxGeometry(THREE, 4.4, 1.75, 2.8, 0.3)),
          matWall,
        );
        annex.position.set(4.6, 0, 2.9);
        annex.castShadow = true;
        annex.receiveShadow = true;
        campus.add(annex);
        addBox(campus, 4.1, 0.45, 0.14, 4.6, 1.0, 4.35, matNavy, false);

        // Curved campus entry road + dashed stripes
        addBox(campus, 10.2, 0.06, 2.2, 0.5, 0.03, 5.8, matRoad, false);
        for (let r = -4; r <= 4; r++) {
          addBox(campus, 0.65, 0.07, 0.1, 0.5 + r * 1.1, 0.04, 5.8, matWall, false);
        }

        // Miniature school shuttle gliding gently on road
        const shuttle = new THREE.Group();
        shuttle.position.set(-2.2, 0.06, 5.8);
        addBox(shuttle, 1.45, 0.58, 0.72, 0, 0.42, 0, matWall);
        addBox(shuttle, 1.47, 0.16, 0.74, 0, 0.3, 0, matNavy, false);
        addBox(shuttle, 0.38, 0.24, 0.74, 0.42, 0.52, 0, matDarkNavy, false);
        campus.add(shuttle);

        // Campus trees & figures
        addTree(campus, -4.8, 2.9, 1.05);
        addTree(campus, 4.4, -2.5, 1.15);
        addTree(campus, 6.9, 1.6, 0.9);
        addTree(campus, -4.2, -3.4, 0.95);
        addPerson(campus, -0.3, 3.8, "#173B63", Math.PI);
        addPerson(campus, 1.5, 4.1, "#B9824A", -0.6);

        // =================================================================
        // GLOWING GOLDEN FLOOR ROUTE CONNECTING ALL 5 STATIONS
        // =================================================================
        const routePoints = [
          new THREE.Vector3(-0.6, 0.05, 3.8),
          new THREE.Vector3(6.8, 0.05, 0.2),
          new THREE.Vector3(16.0, 0.05, 0.2),
          new THREE.Vector3(31.0, 0.05, 0.2),
          new THREE.Vector3(46.0, 0.05, 0.2),
          new THREE.Vector3(61.0, 0.05, 0.2),
        ];
        const routeCurve = new THREE.CatmullRomCurve3(routePoints);
        const routeTube = new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(routeCurve, 96, 0.09, 8, false)),
          matPath,
        );
        routeTube.scale.y = 0.25;
        routeTube.position.y = 0.03;
        scene.add(routeTube);

        // Glowing traveler orb along the floor path
        const pulseOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.18, 16, 14)), matBeacon);
        scene.add(pulseOrb);

        // =================================================================
        // STATION 02: ROOM 1 — LOKET PERSURATAN (x: 16)
        // =================================================================
        const room1 = addCutawayRoom(16, 11.4, 7.8, "+ PERSURATAN TU", true, true);
        addCounter(room1, -0.4, -1.65, 4.8, 1.05, 2);
        addPerson(room1, -1.5, -2.5, "#173B63", 0);
        addPerson(room1, 0.7, -2.5, "#173B63", 0);
        addPerson(room1, -0.4, -0.4, "#B9824A", Math.PI);
        addChairRow(room1, 2.4, 1.8, 3);
        addPerson(room1, 1.72, 1.75, "#3D6B99", Math.PI, true);
        addPerson(room1, 3.08, 1.75, "#5B8E7D", Math.PI, true);
        addPotPlant(room1, -4.6, -2.8);
        addPotPlant(room1, 4.6, -2.8);

        const board1Tex = trackTex(
          makeBoardTexture(THREE, "ANTRIAN SURAT KELUAR", [
            "Draf baru dicatat petugas TU",
            "Diajukan ke pemeriksa berbeda",
            "Terverifikasi & tersimpan audit",
          ]),
        );
        const board1 = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.3, 1.35, 0.08)),
          trackMat(new THREE.MeshStandardMaterial({ map: board1Tex, roughness: 0.35 })),
        );
        board1.position.set(3.4, 1.9, -3.72);
        room1.add(board1);

        // =================================================================
        // STATION 03: ROOM 2 — PEMERIKSA & VERIFIKASI TU (x: 31)
        // =================================================================
        const room2 = addCutawayRoom(31, 11.4, 7.8, "+ VERIFIKASI TU", true, true);
        addCounter(room2, 0.6, -1.2, 3.6, 1.15, 2);
        addPerson(room2, 0.6, -2.15, "#102B47", 0);
        addPerson(room2, -1.6, 0.6, "#B9824A", 0.7);
        // Filing cabinet + divider
        addBox(room2, 1.4, 2.0, 0.65, -3.8, 1.0, -3.1, matSoftGray);
        addBox(room2, 0.14, 1.75, 2.8, 3.4, 0.88, 1.1, matSoftGray);
        addBox(room2, 0.16, 0.08, 2.84, 3.4, 1.78, 1.1, matCapGold, false);
        addPotPlant(room2, 4.5, -2.9);

        const board2Tex = trackTex(
          makeBoardTexture(THREE, "VERIFIKASI TERPISAH", [
            "Pemeriksa berbeda dari pembuat",
            "Cek perihal, tujuan & bukti",
            "Riwayat audit tidak bisa dihapus",
          ]),
        );
        const board2 = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(2.3, 1.35, 0.08)),
          trackMat(new THREE.MeshStandardMaterial({ map: board2Tex, roughness: 0.35 })),
        );
        board2.position.set(-1.6, 1.9, -3.72);
        room2.add(board2);

        // =================================================================
        // STATION 04: ROOM 3 — KEUANGAN SISWA (x: 46)
        // =================================================================
        const room3 = addCutawayRoom(46, 11.4, 7.8, "+ KEUANGAN SISWA", true, true);
        addCounter(room3, -0.8, -1.2, 4.6, 1.05, 2);
        addPerson(room3, -1.8, -2.1, "#173B63", 0);
        addPerson(room3, 0.2, -2.1, "#2A5885", 0);
        addPerson(room3, -0.8, 0.1, "#B9824A", Math.PI);

        // Tall archive binder shelving on back-right wall (inspired by nadi shelf)
        addBox(room3, 3.4, 2.25, 0.55, 3.1, 1.12, -3.35, matSoftGray);
        const binderColors = ["#173B63", "#B9824A", "#3E7B58", "#3B82F6", "#D97706", "#102B47"];
        for (let shelf = 0; shelf < 3; shelf++) {
          for (let b = 0; b < 11; b++) {
            const bMat = trackMat(
              new THREE.MeshStandardMaterial({
                color: binderColors[(shelf * 3 + b) % binderColors.length]!,
                roughness: 0.55,
              }),
            );
            addBox(room3, 0.22, 0.42, 0.34, 1.68 + b * 0.28, 0.52 + shelf * 0.62, -3.28, bMat, false);
          }
        }
        addChairRow(room3, 2.4, 1.9, 2);
        addPerson(room3, 2.06, 1.85, "#4E7A5B", Math.PI, true);
        addPotPlant(room3, -4.6, -2.9);

        // =================================================================
        // STATION 05: ROOM 4 — SINKRONISASI HUMANIS INSIGHT (x: 61)
        // =================================================================
        const room4 = addCutawayRoom(61, 11.4, 7.8, "+ HUMANIS INSIGHT", true, false);
        addCounter(room4, 0.4, -0.8, 3.8, 1.25, 1);
        addPerson(room4, 0.4, -1.85, "#102B47", 0);
        addPerson(room4, -1.4, 0.9, "#173B63", 0.5);
        addPotPlant(room4, -4.5, -2.8);
        addPotPlant(room4, 4.5, 2.4);

        const board4Tex = trackTex(
          makeBoardTexture(THREE, "DASHBOARD HUMANIS INSIGHT", [
            "SENTRA · Laporan TU v1 & v2",
            "TRACER STUDY · Ringkasan agregat",
            "Status keputusan terkonfirmasi",
          ]),
        );
        const board4 = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(3.2, 1.75, 0.1)),
          trackMat(new THREE.MeshStandardMaterial({ map: board4Tex, roughness: 0.3 })),
        );
        board4.position.set(0.4, 1.75, -3.7);
        room4.add(board4);

        // Resize handler (Capped DPR <= 2 for mobile GPU efficiency)
        function resize() {
          if (!canvas || !renderer) return;
          const rect = canvas.getBoundingClientRect();
          const w = Math.max(1, Math.floor(rect.width));
          const h = Math.max(1, Math.floor(rect.height));
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
        }

        resize();
        observer = new ResizeObserver(resize);
        observer.observe(canvas);

        const desiredCam = new THREE.Vector3();
        const desiredTarget = new THREE.Vector3();
        const offsetVec = new THREE.Vector3();
        let lastTime = performance.now();
        let elapsed = 0;

        function animate(now: number) {
          if (disposed || !renderer) return;
          const dt = Math.min(0.05, (now - lastTime) / 1000);
          lastTime = now;
          elapsed += dt;

          const active = DIORAMA_STEPS[stepRef.current] ?? DIORAMA_STEPS[0]!;
          const orbit = orbitRef.current;

          desiredTarget.set(active.target[0], active.target[1], active.target[2]);
          offsetVec
            .set(
              active.camPos[0] - active.target[0],
              active.camPos[1] - active.target[1],
              active.camPos[2] - active.target[2],
            )
            .multiplyScalar(1 / orbit.zoom);

          // Apply smooth drag orbit + gentle pointer parallax
          const yaw = orbit.yawOffset + orbit.hoverX * 0.12;
          const pitch = orbit.pitchOffset + orbit.hoverY * 0.06;
          offsetVec.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
          offsetVec.y = Math.max(4.5, Math.min(20, offsetVec.y + pitch * 5.5));
          desiredCam.copy(desiredTarget).add(offsetVec);

          const smooth = 1 - Math.exp(-dt * 4.4);
          camera.position.lerp(desiredCam, smooth);
          currentLookAt.lerp(desiredTarget, smooth);
          camera.lookAt(currentLookAt);

          // Keep directional shadow frustum centered on active zone for crisp shadows everywhere
          sunLight.target.position.lerp(currentLookAt, smooth);
          sunLight.position.set(
            sunLight.target.position.x + 14,
            25,
            sunLight.target.position.z + 15,
          );

          // Living micro-animations: path traveler pulse, shuttle glide, subtle figure breathing
          const tPath = (elapsed * 0.11) % 1;
          const pt = routeCurve.getPointAt(tPath);
          pulseOrb.position.set(pt.x, 0.2, pt.z);
          const pulseScale = 0.85 + Math.sin(elapsed * 5) * 0.18;
          pulseOrb.scale.setScalar(pulseScale);

          shuttle.position.x = -3.4 + ((elapsed * 0.9) % 8.4);

          for (const ch of animatedCharacters) {
            ch.group.position.y = ch.baseY + Math.sin(elapsed * 2.1 + ch.phase) * 0.025;
          }

          renderer.render(scene, camera);
          rafId = requestAnimationFrame(animate);
        }

        rafId = requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!disposed) setWebglFailed(true);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      observer?.disconnect();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer?.dispose();
    };
  }, [preferStatic, webglFailed]);

  function selectStep(next: number) {
    setStepIdx(next);
    setAutoTour(false);
    orbitRef.current.yawOffset = 0;
    orbitRef.current.pitchOffset = 0;
    orbitRef.current.zoom = 1;
  }

  function adjustZoom(delta: number) {
    orbitRef.current.zoom = Math.max(0.76, Math.min(1.42, orbitRef.current.zoom + delta));
  }

  function resetCamera() {
    orbitRef.current = { yawOffset: 0, pitchOffset: 0, zoom: 1, hoverX: 0, hoverY: 0 };
    setStepIdx(0);
    setAutoTour(false);
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    dragRef.current = { active: true, pointerId: e.pointerId, lastX: e.clientX, lastY: e.clientY };
    setAutoTour(false);
    setDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      orbitRef.current.hoverX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      orbitRef.current.hoverY = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    }
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    orbitRef.current.yawOffset = Math.max(-0.65, Math.min(0.65, orbitRef.current.yawOffset - dx * 0.0045));
    orbitRef.current.pitchOffset = Math.max(-0.45, Math.min(0.45, orbitRef.current.pitchOffset + dy * 0.0035));
  }

  function handlePointerUp(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    dragRef.current.active = false;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  }

  function handlePointerLeave() {
    orbitRef.current.hoverX = 0;
    orbitRef.current.hoverY = 0;
  }

  const activeStep = DIORAMA_STEPS[stepIdx] ?? DIORAMA_STEPS[0]!;
  const useStaticFallback = preferStatic || webglFailed;

  return (
    <div className="diorama-stage-wrap">
      {useStaticFallback ? (
        <div className="diorama-canvas-layer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/media/sentra-hero-poster.jpg"
            alt="Representasi bangunan SMK Tiara Nusa One"
            width={1440}
            height={810}
            className="school-3d-fallback"
          />
        </div>
      ) : (
        <div
          className={`diorama-canvas-layer${dragging ? " is-dragging" : ""}`}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerLeave}
        >
          <canvas
            ref={canvasRef}
            role="img"
            aria-label="Diorama WebGL 3D interaktif bangunan dan alur kerja SENTRA SMK Tiara Nusa One"
            className="school-3d-canvas"
          />
        </div>
      )}

      <div className="diorama-scrim" aria-hidden="true" />

      <div className="diorama-top-controls" aria-label="Kontrol kamera 3D">
        <button
          type="button"
          className="school-3d-ctrl-btn"
          aria-pressed={autoTour}
          onClick={() => setAutoTour(prev => !prev)}
        >
          {autoTour ? "Jeda tur" : "Putar tur"}
        </button>
        <button
          type="button"
          className="school-3d-ctrl-btn"
          aria-label="Perbesar tampilan 3D"
          onClick={() => adjustZoom(0.12)}
        >
          +
        </button>
        <button
          type="button"
          className="school-3d-ctrl-btn"
          aria-label="Perkecil tampilan 3D"
          onClick={() => adjustZoom(-0.12)}
        >
          -
        </button>
        <button type="button" className="school-3d-ctrl-btn" onClick={resetCamera}>
          Reset
        </button>
      </div>

      <div className="home-container diorama-content">
        <div className="diorama-overlay">
          <p className="diorama-eyebrow">{activeStep.eyebrow}</p>
          <h1 id="hero-title" className="diorama-title">
            <span>{activeStep.titleMain}</span>
            <span className="diorama-title-accent">{activeStep.titleAccent}</span>
          </h1>
          <p className="diorama-desc">{activeStep.description}</p>

          <div className="diorama-hud-card">
            <div className="diorama-hud-head">
              <strong>{activeStep.cardTitle}</strong>
              <span className="diorama-hud-tag">{activeStep.cardTag}</span>
            </div>
            <ul className="diorama-hud-list">
              {activeStep.cardRows.map(row => (
                <li key={row.label}>
                  <span className="diorama-hud-label">
                    <span
                      aria-hidden="true"
                      className={`diorama-hud-dot tone-${row.tone ?? "info"}`}
                    />
                    {row.label}
                  </span>
                  <span className="diorama-hud-val">{row.value}</span>
                </li>
              ))}
            </ul>
            <div className="diorama-hud-actions">
              <Link className="button diorama-primary-cta" href={activeStep.ctaHref}>
                {activeStep.ctaLabel} &rarr;
              </Link>
              <Link className="diorama-secondary-link" href="#layanan">
                Lihat layanan
              </Link>
            </div>
          </div>

          <p className="diorama-disclaimer">
            Representasi 3D konseptual alur layanan SENTRA · geser layar untuk memutar sudut kamera
          </p>
        </div>
      </div>

      <nav className="diorama-bottom-bar" aria-label="Tahapan tur diorama 3D SENTRA">
        <div className="home-container diorama-bottom-inner">
          {DIORAMA_STEPS.map((step, idx) => {
            const active = idx === stepIdx;
            return (
              <button
                key={step.index}
                type="button"
                className={`diorama-step-btn${active ? " is-active" : ""}`}
                aria-current={active ? "step" : undefined}
                onClick={() => selectStep(idx)}
              >
                <span className="diorama-step-num">{step.index}</span>
                <span className="diorama-step-label">{step.shortLabel}</span>
                <span className="diorama-step-track" aria-hidden="true">
                  <span
                    className={`diorama-step-fill${active && autoTour ? " is-animating" : ""}`}
                    style={{ width: active ? "100%" : idx < stepIdx ? "100%" : "0%" }}
                  />
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
