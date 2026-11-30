"use client";

import { Component, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type * as ThreeNS from "three";
import type { OrbitControls as OrbitControlsType } from "three/examples/jsm/controls/OrbitControls.js";

const DEFAULT_TARGET: readonly [number, number, number] = [0.45, 2.05, -0.55];
const DEFAULT_CAMERA_BASE: readonly [number, number, number] = [-15.4, 11.6, 19.2];
const MIN_DISTANCE = 13.5;
const MAX_DISTANCE = 36.0;

function computeResponsiveCameraPosition(aspect: number): [number, number, number] {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 16 / 10;
  // Tarik kamera sedikit mundur pada layar sempit agar seluruh bangunan L, atap, pohon, dan lapangan utuh.
  const scale = safeAspect < 1.4 ? Math.min(1.42, 1.4 / Math.max(safeAspect, 0.92)) : 1;
  const dx = DEFAULT_CAMERA_BASE[0] - DEFAULT_TARGET[0];
  const dy = DEFAULT_CAMERA_BASE[1] - DEFAULT_TARGET[1];
  const dz = DEFAULT_CAMERA_BASE[2] - DEFAULT_TARGET[2];
  return [
    DEFAULT_TARGET[0] + dx * scale,
    DEFAULT_TARGET[1] + dy * scale,
    DEFAULT_TARGET[2] + dz * scale,
  ];
}

function makeSignboardTexture(THREE: typeof ThreeNS) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 200;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    // Papan putih bersih dengan bingkai tipis mengikuti papan nama resmi SMK Tiara Nusa
    ctx.fillStyle = "#FFFDF8";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = "#C8C1B4";
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10);

    // Emblem bundar sekolah di sebelah kiri teks
    const cx = 112;
    const cy = 100;
    ctx.beginPath();
    ctx.arc(cx, cy, 52, 0, Math.PI * 2);
    ctx.fillStyle = "#123568";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.strokeStyle = "#D4A359";
    ctx.lineWidth = 5;
    ctx.stroke();

    ctx.fillStyle = "#FFFDF8";
    ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("TN", cx, cy + 2);

    // Teks utama "SMK TIARA NUSA"
    ctx.fillStyle = "#9B2226";
    ctx.font = '800 84px "Plus Jakarta Sans", system-ui, sans-serif';
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText("SMK TIARA NUSA", 192, 105);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeBackboardTexture(THREE: typeof ThreeNS) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 172;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "#1E5A3E";
    ctx.fillRect(0, 0, 256, 172);
    ctx.strokeStyle = "#FFFDF8";
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 240, 156);
    // Kotak target ring basket
    ctx.lineWidth = 7;
    ctx.strokeRect(84, 72, 88, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

type ErrorBoundaryProps = {
  readonly fallback: ReactNode;
  readonly children: ReactNode;
};

type ErrorBoundaryState = {
  readonly hasError: boolean;
};

class School3DErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  override componentDidCatch() {
    // Fallback statis ditampilkan otomatis bila WebGL atau modul 3D mengalami kegagalan runtime.
  }

  override render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function StaticSchoolFallback() {
  return (
    <div className="school-3d-fallback-wrap">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/media/sentra-hero-poster.jpg"
        alt="Tampilan statis gedung SMK Tiara Nusa One"
        width={1280}
        height={800}
        className="school-3d-fallback"
      />
      <div className="school-3d-caption" aria-hidden="true">
        <span className="school-3d-caption-dot" />
        <span>SMK Tiara Nusa One · Tampilan statis (WebGL tidak aktif)</span>
      </div>
    </div>
  );
}

function SchoolBuildingCanvas() {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const controlsRef = useRef<OrbitControlsType | null>(null);
  const cameraRef = useRef<ThreeNS.PerspectiveCamera | null>(null);
  const threeRef = useRef<typeof ThreeNS | null>(null);
  const resetAnimRef = useRef<{
    active: boolean;
    targetCam: [number, number, number];
  }>({
    active: false,
    targetCam: [...DEFAULT_CAMERA_BASE],
  });

  const handleZoom = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const THREE = threeRef.current;
    if (!camera || !controls || !THREE) return;

    resetAnimRef.current.active = false;
    controls.autoRotate = false;

    const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
    const currentDist = offset.length();
    const nextDist = Math.max(MIN_DISTANCE, Math.min(MAX_DISTANCE, currentDist * factor));
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
    controls.update();
  }, []);

  const handleReset = useCallback(() => {
    const canvas = canvasRef.current;
    const controls = controlsRef.current;
    if (!canvas || !controls) return;
    const rect = canvas.getBoundingClientRect();
    const aspect = rect.height > 0 ? rect.width / rect.height : 16 / 10;
    resetAnimRef.current = {
      active: true,
      targetCam: computeResponsiveCameraPosition(aspect),
    };
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    controls.autoRotate = !prefersReduced;
  }, []);

  useEffect(() => {
    if (webglFailed) return;
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    let disposed = false;
    let rafId = 0;
    let observer: ResizeObserver | null = null;
    let renderer: ThreeNS.WebGLRenderer | null = null;
    let controls: OrbitControlsType | null = null;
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

    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) setWebglFailed(true);
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    void Promise.all([
      import("three"),
      import("three/examples/jsm/controls/OrbitControls.js"),
    ])
      .then(([THREE, { OrbitControls }]) => {
        if (disposed || !canvas || !container) return;
        threeRef.current = THREE;

        try {
          renderer = new THREE.WebGLRenderer({
            canvas,
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
          });
        } catch {
          setWebglFailed(true);
          return;
        }

        const gl = renderer.getContext();
        if (!gl) {
          renderer.dispose();
          setWebglFailed(true);
          return;
        }

        renderer.shadowMap.enabled = true;
        renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        renderer.toneMapping = THREE.ACESFilmicToneMapping;
        renderer.toneMappingExposure = 1.04;
        renderer.outputColorSpace = THREE.SRGBColorSpace;
        renderer.setClearColor(0x000000, 0);

        const scene = new THREE.Scene();

        const initialRect = container.getBoundingClientRect();
        const initW = Math.max(320, Math.floor(initialRect.width || 680));
        const initH = Math.max(260, Math.floor(initialRect.height || 440));
        const initAspect = initW / initH;

        const camera = new THREE.PerspectiveCamera(32, initAspect, 0.5, 160);
        const initialPos = computeResponsiveCameraPosition(initAspect);
        camera.position.set(initialPos[0], initialPos[1], initialPos[2]);
        cameraRef.current = camera;

        controls = new OrbitControls(camera, canvas);
        controls.target.set(DEFAULT_TARGET[0], DEFAULT_TARGET[1], DEFAULT_TARGET[2]);
        controls.enableDamping = true;
        controls.dampingFactor = 0.065;
        controls.enablePan = false;
        controls.enableZoom = true;
        controls.zoomSpeed = 0.85;
        controls.rotateSpeed = 0.72;
        controls.minDistance = MIN_DISTANCE;
        controls.maxDistance = MAX_DISTANCE;
        controls.minPolarAngle = 0.24;
        controls.maxPolarAngle = Math.PI * 0.455;
        const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        controls.autoRotate = !prefersReducedMotion;
        controls.autoRotateSpeed = 0.42;
        controls.update();
        controlsRef.current = controls;

        // Resize sinkron dengan container & DPR dibatasi <= 2
        let hasUserInteracted = false;
        const onControlStart = () => {
          hasUserInteracted = true;
          resetAnimRef.current.active = false;
          if (controls) controls.autoRotate = false;
          setIsDragging(true);
        };
        const onControlEnd = () => {
          setIsDragging(false);
        };
        controls.addEventListener("start", onControlStart);
        controls.addEventListener("end", onControlEnd);

        // Pencahayaan siang lembut (ambient + hemisphere + directional sun berbayangan halus)
        const ambientLight = new THREE.AmbientLight("#FFFFFF", 0.42);
        scene.add(ambientLight);

        const hemiLight = new THREE.HemisphereLight("#F5F9FF", "#C9C0AF", 0.95);
        scene.add(hemiLight);

        const sunLight = new THREE.DirectionalLight("#FFF8EC", 1.75);
        sunLight.position.set(-12, 22, 16);
        sunLight.castShadow = true;
        sunLight.shadow.mapSize.set(2048, 2048);
        sunLight.shadow.camera.near = 4;
        sunLight.shadow.camera.far = 56;
        sunLight.shadow.camera.left = -15;
        sunLight.shadow.camera.right = 15;
        sunLight.shadow.camera.top = 15;
        sunLight.shadow.camera.bottom = -15;
        sunLight.shadow.bias = -0.0004;
        sunLight.shadow.normalBias = 0.025;
        sunLight.shadow.radius = 2.8;
        scene.add(sunLight);

        const fillLight = new THREE.DirectionalLight("#D6E7F8", 0.45);
        fillLight.position.set(16, 11, -12);
        scene.add(fillLight);

        // Material arsitektur SMK Tiara Nusa (sesuai warna & proporsi referensi)
        const matConcrete = trackMat(
          new THREE.MeshStandardMaterial({ color: "#DFDBD0", roughness: 0.9, metalness: 0.02 }),
        );
        const matTerrace = trackMat(
          new THREE.MeshStandardMaterial({ color: "#A9463E", roughness: 0.86, metalness: 0.02 }),
        );
        const matCourtGreen = trackMat(
          new THREE.MeshStandardMaterial({ color: "#397B58", roughness: 0.88, metalness: 0.0 }),
        );
        const matCourtRed = trackMat(
          new THREE.MeshStandardMaterial({ color: "#B64F4A", roughness: 0.85, metalness: 0.0 }),
        );
        const matLineWhite = trackMat(
          new THREE.MeshStandardMaterial({ color: "#FFFDF8", roughness: 0.72, metalness: 0.0 }),
        );
        const matCorridor1 = trackMat(
          new THREE.MeshStandardMaterial({ color: "#A0A29A", roughness: 0.82, metalness: 0.02 }),
        );
        const matCorridor2 = trackMat(
          new THREE.MeshStandardMaterial({ color: "#AEAFAA", roughness: 0.8, metalness: 0.02 }),
        );
        const matSlabEdge = trackMat(
          new THREE.MeshStandardMaterial({ color: "#5E6560", roughness: 0.78, metalness: 0.06 }),
        );
        const matWallLower = trackMat(
          new THREE.MeshStandardMaterial({ color: "#C6BC9F", roughness: 0.86, metalness: 0.0 }),
        );
        const matWallUpper = trackMat(
          new THREE.MeshStandardMaterial({ color: "#DDD5BA", roughness: 0.84, metalness: 0.0 }),
        );
        const matWallBody = trackMat(
          new THREE.MeshStandardMaterial({ color: "#D2C9AE", roughness: 0.86, metalness: 0.0 }),
        );
        const matDoorWood = trackMat(
          new THREE.MeshStandardMaterial({ color: "#7A5236", roughness: 0.74, metalness: 0.04 }),
        );
        const matDoorFrame = trackMat(
          new THREE.MeshStandardMaterial({ color: "#4A3324", roughness: 0.78, metalness: 0.05 }),
        );
        const matBrass = trackMat(
          new THREE.MeshStandardMaterial({ color: "#C99A5B", roughness: 0.35, metalness: 0.55 }),
        );
        const matWindowGlass = trackMat(
          new THREE.MeshStandardMaterial({ color: "#2E434C", roughness: 0.24, metalness: 0.16 }),
        );
        const matWindowFrame = trackMat(
          new THREE.MeshStandardMaterial({ color: "#EFE8D4", roughness: 0.68, metalness: 0.02 }),
        );
        const matPillar = trackMat(
          new THREE.MeshStandardMaterial({ color: "#575E59", roughness: 0.76, metalness: 0.08 }),
        );
        const matRail = trackMat(
          new THREE.MeshStandardMaterial({ color: "#2F3532", roughness: 0.52, metalness: 0.32 }),
        );
        const matRoofLow = trackMat(
          new THREE.MeshStandardMaterial({ color: "#565E5B", roughness: 0.8, metalness: 0.08 }),
        );
        const matRoofHigh = trackMat(
          new THREE.MeshStandardMaterial({ color: "#67706C", roughness: 0.78, metalness: 0.08 }),
        );
        const matRoofTrim = trackMat(
          new THREE.MeshStandardMaterial({ color: "#464D4A", roughness: 0.76, metalness: 0.1 }),
        );
        const matTreeDark = trackMat(
          new THREE.MeshStandardMaterial({ color: "#486642", roughness: 0.86 }),
        );
        const matTreeMid = trackMat(
          new THREE.MeshStandardMaterial({ color: "#5C7C52", roughness: 0.84 }),
        );
        const matTreeLight = trackMat(
          new THREE.MeshStandardMaterial({ color: "#709165", roughness: 0.82 }),
        );
        const matTrunk = trackMat(
          new THREE.MeshStandardMaterial({ color: "#6F543D", roughness: 0.9 }),
        );
        const matPoleDark = trackMat(
          new THREE.MeshStandardMaterial({ color: "#49524F", roughness: 0.5, metalness: 0.35 }),
        );
        const matRimOrange = trackMat(
          new THREE.MeshStandardMaterial({ color: "#E88A2E", roughness: 0.38, metalness: 0.3 }),
        );
        const matFlagpole = trackMat(
          new THREE.MeshStandardMaterial({ color: "#E7E4DC", roughness: 0.32, metalness: 0.55 }),
        );

        const campus = new THREE.Group();
        scene.add(campus);

        const addBox = (
          parent: ThreeNS.Object3D,
          w: number,
          h: number,
          d: number,
          x: number,
          y: number,
          z: number,
          mat: ThreeNS.Material,
          cast = true,
          receive = true,
        ) => {
          const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, h, d)), mat);
          mesh.position.set(x, y, z);
          mesh.castShadow = cast;
          mesh.receiveShadow = receive;
          parent.add(mesh);
          return mesh;
        };

        // Lantai penerima bayangan halus di bawah plinth kampus
        const shadowCatcher = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(42, 42)),
          trackMat(new THREE.ShadowMaterial({ opacity: 0.14 })),
        );
        shadowCatcher.rotation.x = -Math.PI / 2;
        shadowCatcher.position.set(0.3, -0.58, -0.5);
        shadowCatcher.receiveShadow = true;
        scene.add(shadowCatcher);

        // 1. Plinth dasar kampus & teras merah bata lapangan
        addBox(campus, 15.2, 0.2, 14.4, 0.5, -0.48, -0.6, matConcrete, true, true);
        addBox(campus, 11.6, 0.4, 10.8, -0.2, -0.2, 0.2, matTerrace, true, true);

        // 2. Lapangan olahraga hijau dengan garis putih dan lingkaran tengah merah
        addBox(campus, 9.8, 0.04, 9.2, -0.4, 0.02, 0.2, matCourtGreen, false, true);

        // Garis tepi lapangan putih
        const lineY = 0.048;
        addBox(campus, 9.8, 0.014, 0.08, -0.4, lineY, -4.36, matLineWhite, false, true);
        addBox(campus, 9.8, 0.014, 0.08, -0.4, lineY, 4.76, matLineWhite, false, true);
        addBox(campus, 0.08, 0.014, 9.2, -5.26, lineY, 0.2, matLineWhite, false, true);
        addBox(campus, 0.08, 0.014, 9.2, 4.46, lineY, 0.2, matLineWhite, false, true);
        // Garis tengah lapangan
        addBox(campus, 9.72, 0.014, 0.08, -0.4, lineY, 1.3, matLineWhite, false, true);

        // Busur 3-poin putih di depan sayap kiri
        const arcCurvePoints: ThreeNS.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI;
          arcCurvePoints.push(
            new THREE.Vector3(-0.8 + Math.cos(a) * 2.65, lineY, -4.34 + Math.sin(a) * 2.15),
          );
        }
        const arcCurve = new THREE.CatmullRomCurve3(arcCurvePoints);
        const arcMesh = new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(arcCurve, 32, 0.042, 6, false)),
          matLineWhite,
        );
        arcMesh.scale.y = 0.25;
        arcMesh.position.y = 0.036;
        arcMesh.receiveShadow = true;
        campus.add(arcMesh);

        // Lingkaran tengah merah berpinggir putih
        const centerDisc = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.92, 0.92, 0.016, 36)),
          matCourtRed,
        );
        centerDisc.position.set(-0.6, 0.046, 1.3);
        centerDisc.receiveShadow = true;
        campus.add(centerDisc);

        const centerRing = new THREE.Mesh(
          trackGeo(new THREE.RingGeometry(0.88, 0.99, 36)),
          matLineWhite,
        );
        centerRing.rotation.x = -Math.PI / 2;
        centerRing.position.set(-0.6, 0.056, 1.3);
        campus.add(centerRing);

        // 3. GEDUNG L DUA LANTAI SMK TIARA NUSA
        // Massa belakang bangunan ruang kelas (solid 3D agar tampak utuh dari segala sudut orbit)
        // Sayap kiri (utara, memanjang X dari -6.0 sampai +7.0, z dari -7.1 sampai -5.7)
        addBox(campus, 13.0, 2.45, 1.45, 0.5, 1.225, -6.42, matWallBody);
        addBox(campus, 13.0, 2.05, 1.45, 0.5, 3.475, -6.42, matWallUpper);

        // Sayap kanan (timur, memanjang Z dari -5.7 sampai +5.4, x dari +5.5 sampai +7.0)
        addBox(campus, 1.5, 2.45, 11.1, 6.25, 1.225, -0.15, matWallBody);
        addBox(campus, 1.5, 2.05, 11.1, 6.25, 3.475, -0.15, matWallUpper);

        // Helper membangun bay ruang kelas, selasar, pintu, jendela, pilar, dan railing lantai 2
        type WingAxis = "x" | "z";
        type BayConfig = {
          readonly a0: number;
          readonly a1: number;
          readonly details: boolean;
          readonly rail: boolean;
          readonly slabFront: boolean;
        };

        function buildWing3D(opts: {
          readonly along: WingAxis;
          readonly wallPlane: number;
          readonly hallEdge: number;
          readonly slabEdge: number;
          readonly pillarPlane: number;
          readonly railPlane: number;
          readonly bays: readonly BayConfig[];
          readonly pillars: readonly number[];
        }) {
          const { along, wallPlane, hallEdge, slabEdge, pillarPlane, railPlane } = opts;
          const toward = Math.sign(hallEdge - wallPlane);

          const place = (
            alongCenter: number,
            alongLen: number,
            yBottom: number,
            height: number,
            depthCenter: number,
            depthThick: number,
            mat: ThreeNS.Material,
            cast = true,
          ) => {
            const cy = yBottom + height / 2;
            if (along === "x") {
              addBox(campus, alongLen, height, depthThick, alongCenter, cy, depthCenter, mat, cast);
            } else {
              addBox(campus, depthThick, height, alongLen, depthCenter, cy, alongCenter, mat, cast);
            }
          };

          for (const bay of opts.bays) {
            const len = bay.a1 - bay.a0;
            const c = (bay.a0 + bay.a1) / 2;
            const hallDepth = Math.abs(hallEdge - wallPlane);
            const hallCenter = (wallPlane + hallEdge) / 2;
            const slabDepth = Math.abs(slabEdge - wallPlane);
            const slabCenter = (wallPlane + slabEdge) / 2;

            // Lantai selasar lantai 1
            place(c, len + 0.02, 0, 0.08, hallCenter, hallDepth, matCorridor1, false);

            // Permukaan dinding kelas lantai 1 & lantai 2
            place(c, len + 0.02, 0.08, 2.37, wallPlane + toward * 0.02, 0.06, matWallLower, false);
            place(c, len + 0.02, 2.45, 2.05, wallPlane + toward * 0.02, 0.06, matWallUpper, false);

            // Pelat lantai 2 (plafon selasar bawah + lantai selasar atas)
            place(c, len + 0.02, 2.24, 0.22, slabCenter, slabDepth, matCorridor2, true);
            if (bay.slabFront) {
              place(c, len + 0.04, 2.2, 0.26, slabEdge, 0.1, matSlabEdge, true);
            }

            if (bay.details) {
              for (const floorY of [0.08, 2.46]) {
                const facePos = wallPlane + toward * 0.07;

                // Kusen & daun pintu kayu kelas
                place(c - 0.4, 0.62, floorY, 1.72, facePos, 0.07, matDoorFrame, true);
                place(c - 0.4, 0.52, floorY + 0.02, 1.65, facePos + toward * 0.02, 0.05, matDoorWood, false);
                // Gagang pintu kuningan kecil
                place(c - 0.21, 0.04, floorY + 0.82, 0.12, facePos + toward * 0.055, 0.04, matBrass, false);

                // Jendela kelas berbingkai krem & kaca gelap + kusen tengah
                place(c + 0.4, 0.86, floorY + 0.78, 0.84, facePos, 0.08, matWindowFrame, true);
                place(c + 0.4, 0.74, floorY + 0.84, 0.72, facePos + toward * 0.025, 0.04, matWindowGlass, false);
                // Mullion vertikal & horizontal
                place(c + 0.4, 0.05, floorY + 0.84, 0.72, facePos + toward * 0.04, 0.03, matWindowFrame, false);
                place(c + 0.4, 0.74, floorY + 1.18, 0.04, facePos + toward * 0.04, 0.03, matWindowFrame, false);
              }
            }

            if (bay.rail) {
              // Railing besi lantai 2: pegangan atas, tengah, dan jeruji vertikal
              place(c, len + 0.02, 3.36, 0.06, railPlane, 0.06, matRail, true);
              place(c, len + 0.02, 2.94, 0.04, railPlane, 0.04, matRail, false);
              const bars = Math.max(3, Math.round(len / 0.36));
              for (let k = 1; k < bars; k++) {
                const pos = bay.a0 + (len * k) / bars;
                place(pos, 0.035, 2.46, 0.9, railPlane, 0.035, matRail, false);
              }
            }
          }

          // Pilar selasar lantai 1 & lantai 2
          for (const p of opts.pillars) {
            place(p, 0.18, 0.06, 2.18, pillarPlane, 0.18, matPillar, true);
            place(p, 0.18, 2.46, 2.04, pillarPlane, 0.18, matPillar, true);
          }
        }

        // Sayap kiri (Utara)
        const leftBay = (a0: number, a1: number): BayConfig => ({
          a0,
          a1,
          details: true,
          rail: true,
          slabFront: true,
        });
        buildWing3D({
          along: "x",
          wallPlane: -5.7,
          hallEdge: -4.65,
          slabEdge: -4.45,
          pillarPlane: -4.72,
          railPlane: -4.55,
          bays: [
            leftBay(-6.0, -4.3),
            leftBay(-4.3, -2.6),
            leftBay(-2.6, -0.9),
            leftBay(-0.9, 0.8),
            leftBay(0.8, 2.5),
            leftBay(2.5, 4.5),
            { a0: 4.5, a1: 5.5, details: false, rail: false, slabFront: false },
          ],
          pillars: [-5.92, -4.3, -2.6, -0.9, 0.8, 2.5, 4.46],
        });

        // Sayap kanan (Timur)
        const rightBay = (a0: number, a1: number): BayConfig => ({
          a0,
          a1,
          details: true,
          rail: true,
          slabFront: true,
        });
        buildWing3D({
          along: "z",
          wallPlane: 5.5,
          hallEdge: 4.45,
          slabEdge: 4.25,
          pillarPlane: 4.52,
          railPlane: 4.35,
          bays: [
            { a0: -5.7, a1: -4.65, details: false, rail: false, slabFront: false },
            rightBay(-4.65, -2.65),
            rightBay(-2.65, -0.65),
            rightBay(-0.65, 1.35),
            rightBay(1.35, 3.35),
            rightBay(3.35, 5.4),
          ],
          pillars: [-2.65, -0.65, 1.35, 3.35, 5.32],
        });

        // 4. Atap genteng abu gelap bertingkat (sayap kiri & sayap kanan)
        // Sayap kiri
        addBox(campus, 13.45, 0.16, 3.15, 0.52, 4.58, -5.85, matRoofTrim, true);
        addBox(campus, 13.2, 0.48, 2.75, 0.52, 4.9, -5.9, matRoofLow, true);
        addBox(campus, 12.6, 0.44, 1.8, 0.52, 5.34, -6.12, matRoofHigh, true);
        addBox(campus, 12.0, 0.18, 0.5, 0.52, 5.62, -6.18, matRoofTrim, false);

        // Sayap kanan
        addBox(campus, 3.15, 0.16, 11.45, 5.75, 4.58, 0.02, matRoofTrim, true);
        addBox(campus, 2.75, 0.48, 11.1, 5.82, 4.9, 0.08, matRoofLow, true);
        addBox(campus, 1.8, 0.44, 10.5, 6.04, 5.34, 0.12, matRoofHigh, true);
        addBox(campus, 0.5, 0.18, 9.9, 6.1, 5.62, 0.14, matRoofTrim, false);

        // 5. Papan Nama 3D "SMK TIARA NUSA" di fasad atas sayap kanan dekat sudut L
        const signTex = trackTex(makeSignboardTexture(THREE));
        const signBoardMat = trackMat(
          new THREE.MeshStandardMaterial({ map: signTex, roughness: 0.42, metalness: 0.04 }),
        );
        const signBacking = addBox(campus, 0.1, 0.72, 3.6, 4.26, 4.18, -2.55, matRoofTrim, true);
        const signFace = new THREE.Mesh(
          trackGeo(new THREE.PlaneGeometry(3.52, 0.66)),
          signBoardMat,
        );
        signFace.rotation.y = -Math.PI / 2;
        signFace.position.set(4.2, 4.18, -2.55);
        campus.add(signFace);
        // Braket penyangga papan nama
        addBox(campus, 0.25, 0.08, 0.08, 4.38, 4.46, -3.9, matRail, false);
        addBox(campus, 0.25, 0.08, 0.08, 4.38, 4.46, -1.2, matRail, false);
        void signBacking;

        // 6. Ring Basket & Gawang Futsal di depan sayap kiri
        // Tiang & papan basket hijau
        addBox(campus, 0.12, 2.55, 0.12, -1.55, 1.28, -4.45, matPoleDark, true);
        addBox(campus, 0.1, 0.1, 0.35, -1.55, 2.48, -4.3, matPoleDark, false);
        const bbTex = trackTex(makeBackboardTexture(THREE));
        const bbMat = trackMat(new THREE.MeshStandardMaterial({ map: bbTex, roughness: 0.45 }));
        addBox(campus, 1.22, 0.82, 0.07, -1.55, 2.58, -4.16, matPoleDark, true);
        const bbFront = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(1.2, 0.8)), bbMat);
        bbFront.position.set(-1.55, 2.58, -4.12);
        campus.add(bbFront);
        // Ring oranye
        const hoopRing = new THREE.Mesh(
          trackGeo(new THREE.TorusGeometry(0.19, 0.025, 10, 24)),
          matRimOrange,
        );
        hoopRing.rotation.x = Math.PI / 2;
        hoopRing.position.set(-1.55, 2.34, -3.92);
        hoopRing.castShadow = true;
        campus.add(hoopRing);

        // Gawang futsal putih 3D
        const goalGroup = new THREE.Group();
        goalGroup.position.set(1.2, 0.04, -4.25);
        addBox(goalGroup, 0.07, 1.32, 0.07, -0.9, 0.66, 0, matLineWhite, true);
        addBox(goalGroup, 0.07, 1.32, 0.07, 0.9, 0.66, 0, matLineWhite, true);
        addBox(goalGroup, 1.87, 0.07, 0.07, 0, 1.32, 0, matLineWhite, true);
        // Rangka belakang gawang
        addBox(goalGroup, 0.05, 1.25, 0.05, -0.9, 0.62, -0.52, matLineWhite, false);
        addBox(goalGroup, 0.05, 1.25, 0.05, 0.9, 0.62, -0.52, matLineWhite, false);
        addBox(goalGroup, 1.84, 0.05, 0.05, 0, 1.22, -0.52, matLineWhite, false);
        addBox(goalGroup, 0.05, 0.05, 0.54, -0.9, 1.28, -0.26, matLineWhite, false);
        addBox(goalGroup, 0.05, 0.05, 0.54, 0.9, 1.28, -0.26, matLineWhite, false);
        addBox(goalGroup, 0.05, 0.05, 0.54, -0.9, 0.03, -0.26, matLineWhite, false);
        addBox(goalGroup, 0.05, 0.05, 0.54, 0.9, 0.03, -0.26, matLineWhite, false);
        campus.add(goalGroup);

        // 7. Tiang bendera tinggi di depan sayap kanan
        addBox(campus, 0.42, 0.16, 0.42, 4.05, 0.08, -0.45, matConcrete, true);
        const flagpole = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.032, 0.052, 5.4, 12)),
          matFlagpole,
        );
        flagpole.position.set(4.05, 2.84, -0.45);
        flagpole.castShadow = true;
        campus.add(flagpole);
        const poleFinial = new THREE.Mesh(
          trackGeo(new THREE.SphereGeometry(0.075, 12, 10)),
          matBrass,
        );
        poleFinial.position.set(4.05, 5.56, -0.45);
        campus.add(poleFinial);

        // 8. Pepohonan rindang di belakang atap gedung (proporsi & warna mengikuti referensi)
        const backTrees: ReadonlyArray<{ x: number; z: number; h: number; w: number }> = [
          { x: -4.8, z: -8.3, h: 6.4, w: 2.3 },
          { x: -2.1, z: -8.5, h: 7.0, w: 2.6 },
          { x: 0.9, z: -8.6, h: 7.5, w: 2.8 },
          { x: 4.0, z: -8.4, h: 7.8, w: 2.9 },
          { x: 6.9, z: -7.9, h: 7.6, w: 2.8 },
          { x: 8.3, z: -4.8, h: 7.4, w: 2.7 },
          { x: 8.5, z: -1.7, h: 7.1, w: 2.6 },
          { x: 8.3, z: 1.5, h: 6.7, w: 2.5 },
          { x: 8.1, z: 4.4, h: 6.2, w: 2.2 },
        ];
        for (const t of backTrees) {
          addBox(campus, 0.42, 4.2, 0.42, t.x, 2.1, t.z, matTrunk, true);
          const lowerH = Math.max(1.8, t.h - 4.0);
          addBox(campus, t.w, lowerH, t.w, t.x, 4.0 + lowerH / 2, t.z, matTreeDark, true);
          addBox(
            campus,
            t.w * 0.84,
            1.15,
            t.w * 0.84,
            t.x,
            4.0 + lowerH + 0.45,
            t.z,
            matTreeMid,
            true,
          );
          addBox(
            campus,
            t.w * 0.56,
            0.65,
            t.w * 0.56,
            t.x - 0.1,
            4.0 + lowerH + 1.15,
            t.z + 0.1,
            matTreeLight,
            false,
          );
        }

        // Resize sinkron dengan container & DPR dibatasi <= 2
        const resize = () => {
          if (!container || !renderer || !controls) return;
          const rect = container.getBoundingClientRect();
          const w = Math.max(240, Math.floor(rect.width));
          const h = Math.max(220, Math.floor(rect.height));
          const nextAspect = w / h;
          renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
          renderer.setSize(w, h, false);
          camera.aspect = nextAspect;
          camera.updateProjectionMatrix();
          if (!hasUserInteracted) {
            const pos = computeResponsiveCameraPosition(nextAspect);
            camera.position.set(pos[0], pos[1], pos[2]);
            controls.update();
          }
        };

        resize();
        // Render frame pertama secara sinkron agar bangunan 3D langsung terlihat tanpa jeda kosong.
        renderer.render(scene, camera);
        setIsReady(true);

        observer = new ResizeObserver(resize);
        observer.observe(container);

        const desiredCam = new THREE.Vector3();
        const desiredTarget = new THREE.Vector3(
          DEFAULT_TARGET[0],
          DEFAULT_TARGET[1],
          DEFAULT_TARGET[2],
        );
        let lastTime = 0;

        const animate = (now: number) => {
          if (disposed || !renderer || !controls) return;
          const dt = lastTime > 0 ? Math.max(0, Math.min(0.05, (now - lastTime) / 1000)) : 0.016;
          lastTime = now;

          if (resetAnimRef.current.active) {
            const [tx, ty, tz] = resetAnimRef.current.targetCam;
            desiredCam.set(tx, ty, tz);
            const alpha = 1 - Math.exp(-dt * 7.5);
            camera.position.lerp(desiredCam, alpha);
            controls.target.lerp(desiredTarget, alpha);
            if (
              camera.position.distanceTo(desiredCam) < 0.06 &&
              controls.target.distanceTo(desiredTarget) < 0.04
            ) {
              camera.position.copy(desiredCam);
              controls.target.copy(desiredTarget);
              resetAnimRef.current.active = false;
            }
          }

          controls.update();
          renderer.render(scene, camera);
          rafId = requestAnimationFrame(animate);
        };

        rafId = requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!disposed) setWebglFailed(true);
      });

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      observer?.disconnect();
      controls?.dispose();
      controlsRef.current = null;
      cameraRef.current = null;
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer?.dispose();
    };
  }, [webglFailed]);

  if (webglFailed) {
    return <StaticSchoolFallback />;
  }

  return (
    <div
      ref={containerRef}
      className={`school-3d-stage${isDragging ? " is-dragging" : ""}${isReady ? " is-ready" : ""}`}
      data-lenis-prevent-wheel
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Model 3D interaktif gedung dan lapangan SMK Tiara Nusa One"
        className="school-3d-canvas"
      />

      <div className="school-3d-controls" role="group" aria-label="Kontrol kamera 3D">
        <button
          type="button"
          className="school-3d-ctrl-btn"
          aria-label="Perbesar model 3D"
          onClick={() => handleZoom(0.84)}
        >
          +
        </button>
        <button
          type="button"
          className="school-3d-ctrl-btn"
          aria-label="Perkecil model 3D"
          onClick={() => handleZoom(1.18)}
        >
          -
        </button>
        <button
          type="button"
          className="school-3d-ctrl-btn school-3d-ctrl-reset"
          onClick={handleReset}
        >
          Reset
        </button>
      </div>

      <div className="school-3d-caption" aria-hidden="true">
        <span className="school-3d-caption-dot" />
        <span>SMK Tiara Nusa One · Geser untuk putar, gulir untuk zoom</span>
      </div>
    </div>
  );
}

export function SchoolBuilding3D() {
  return (
    <School3DErrorBoundary fallback={<StaticSchoolFallback />}>
      <SchoolBuildingCanvas />
    </School3DErrorBoundary>
  );
}
