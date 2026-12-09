import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import type { RobotExpression } from "./robot-types";

/**
 * Robot SENTRA bergaya keramik putih kartun yang dibangun seluruhnya dari geometri Three.js.
 * Tidak memakai model, tekstur, atau aset pihak ketiga. Logo sekolah dipasang sebagai lencana di dada.
 */

export type FaceMode = "eyes" | "code" | "check" | "sleep";

export type RobotRig = {
  root: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  pedestal: THREE.Mesh;
  arms: { side: 1 | -1; shoulder: THREE.Group; forearm: THREE.Group }[];
  leds: THREE.MeshStandardMaterial[];
  face: RobotFace;
  setExpression: (e: RobotExpression) => void;
  /** Gerak per frame. still = true untuk prefers-reduced-motion (pose langsung, tanpa idle). */
  update: (dt: number, t: number, look: { x: number; y: number }, still: boolean) => void;
  dispose: () => void;
};

export const RING_STOPS = ["#ff3d8b", "#ff5a5f", "#ff8a3d", "#ffb347", "#ff8a3d", "#ff5a5f", "#ff3d8b"];

function roundedRect(shape: THREE.Shape | THREE.Path, w: number, h: number, r: number) {
  const x = -w / 2;
  const y = -h / 2;
  shape.moveTo(x + r, y);
  shape.lineTo(x + w - r, y);
  shape.quadraticCurveTo(x + w, y, x + w, y + r);
  shape.lineTo(x + w, y + h - r);
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  shape.lineTo(x + r, y + h);
  shape.quadraticCurveTo(x, y + h, x, y + h - r);
  shape.lineTo(x, y + r);
  shape.quadraticCurveTo(x, y, x + r, y);
  return shape;
}

function frameGeometry(ow: number, oh: number, or: number, iw: number, ih: number, ir: number, depth: number, bevel: number) {
  const shape = roundedRect(new THREE.Shape(), ow, oh, or) as THREE.Shape;
  shape.holes.push(roundedRect(new THREE.Path(), iw, ih, ir) as THREE.Path);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
    curveSegments: 18,
  });
  // UV disesuaikan dengan batas bingkai agar gradasi melingkari bingkai, bukan berulang per sisi.
  geo.computeBoundingBox();
  const box = geo.boundingBox as THREE.Box3;
  const pos = geo.attributes.position;
  const uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i += 1) {
    uv.setXY(i, (pos.getX(i) - box.min.x) / (box.max.x - box.min.x), (pos.getY(i) - box.min.y) / (box.max.y - box.min.y));
  }
  uv.needsUpdate = true;
  geo.translate(0, 0, -depth / 2);
  return geo;
}

function ringTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const ctx = c.getContext("2d") as CanvasRenderingContext2D;
  if (typeof ctx.createConicGradient === "function") {
    const g = ctx.createConicGradient((200 * Math.PI) / 180, 256, 256);
    RING_STOPS.forEach((col, i) => g.addColorStop(i / (RING_STOPS.length - 1), col));
    ctx.fillStyle = g;
  } else {
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    RING_STOPS.forEach((col, i) => g.addColorStop(i / (RING_STOPS.length - 1), col));
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, 512, 512);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Layar wajah 512 px: mata bercahaya yang berkedip, kode meja, tanda centang, atau mata tidur. */
export class RobotFace {
  readonly canvas: HTMLCanvasElement;
  readonly texture: THREE.CanvasTexture;
  private ctx: CanvasRenderingContext2D;
  private mode: FaceMode = "eyes";
  private code = "01";
  private alpha = 1;
  private blink = 1;
  private nextBlink = 3;
  private blinkT = -1;
  private lookX = 0;
  private lookY = 0;
  private dirty = true;

  constructor() {
    this.canvas = document.createElement("canvas");
    this.canvas.width = this.canvas.height = 512;
    this.ctx = this.canvas.getContext("2d") as CanvasRenderingContext2D;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.draw();
  }

  set(mode: FaceMode, code?: string) {
    if (mode === this.mode && (code === undefined || code === this.code)) return;
    this.mode = mode;
    if (code !== undefined) this.code = code;
    this.alpha = 0;
    this.dirty = true;
  }

  update(dt: number, look: { x: number; y: number }, still: boolean) {
    if (Math.abs(look.x - this.lookX) > 0.01 || Math.abs(look.y - this.lookY) > 0.01) {
      this.lookX = look.x;
      this.lookY = look.y;
      this.dirty = true;
    }
    if (!still) {
      this.nextBlink -= dt;
      if (this.nextBlink <= 0 && this.blinkT < 0) {
        this.blinkT = 0;
        this.nextBlink = 2.5 + Math.random() * 3;
      }
      if (this.blinkT >= 0) {
        this.blinkT += dt;
        const p = Math.min(1, this.blinkT / 0.18);
        this.blink = 1 - Math.sin(p * Math.PI) * 0.9;
        if (p >= 1) {
          this.blinkT = -1;
          this.blink = 1;
        }
        this.dirty = true;
      }
    }
    if (this.alpha < 1) {
      this.alpha = still ? 1 : Math.min(1, this.alpha + 0.05 * Math.max(1, dt * 60));
      this.dirty = true;
    }
    if (this.dirty) this.draw();
  }

  private draw() {
    const g = this.ctx;
    g.globalAlpha = 1;
    g.fillStyle = "#000";
    g.fillRect(0, 0, 512, 512);
    g.globalAlpha = this.alpha;
    g.fillStyle = "#fff";
    g.strokeStyle = "#fff";
    g.shadowColor = "#fff";
    g.shadowBlur = 18;
    const ox = this.lookX * 22;
    const oy = this.lookY * 14;
    if (this.mode === "eyes") {
      for (const [x, y] of [[196, 262], [316, 252]]) {
        g.beginPath();
        g.ellipse(x + ox, y + oy, 30, 38 * this.blink, 0, 0, Math.PI * 2);
        g.fill();
      }
    } else if (this.mode === "sleep") {
      g.lineWidth = 16;
      g.lineCap = "round";
      for (const x of [196, 316]) {
        g.beginPath();
        g.arc(x, 250, 30, 0.15 * Math.PI, 0.85 * Math.PI);
        g.stroke();
      }
    } else if (this.mode === "check") {
      g.lineWidth = 34;
      g.lineCap = "round";
      g.lineJoin = "round";
      g.beginPath();
      g.moveTo(160, 262);
      g.lineTo(232, 330);
      g.lineTo(360, 186);
      g.stroke();
    } else {
      g.font = "900 230px 'Plus Jakarta Sans', 'Arial Black', Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(this.code, 256, 270);
    }
    g.globalAlpha = 1;
    g.shadowBlur = 0;
    this.texture.needsUpdate = true;
    this.dirty = false;
  }

  dispose() {
    this.texture.dispose();
  }
}

type Pose = {
  r: { raise: number; fwd: number; fore: number };
  l: { raise: number; fwd: number; fore: number };
  headRoll: number;
  wave: number;
};

const POSES: Record<RobotExpression, Pose> = {
  idle: { r: { raise: 0, fwd: 0, fore: -0.35 }, l: { raise: 0, fwd: 0, fore: -0.35 }, headRoll: 0, wave: 0 },
  wave: { r: { raise: 2.35, fwd: 0.15, fore: -0.5 }, l: { raise: 0, fwd: 0, fore: -0.35 }, headRoll: 0.08, wave: 1 },
  point: { r: { raise: 0.25, fwd: -1.35, fore: -0.1 }, l: { raise: 0, fwd: 0, fore: -0.35 }, headRoll: 0, wave: 0 },
  celebrate: { r: { raise: 2.55, fwd: 0, fore: -0.25 }, l: { raise: 2.55, fwd: 0, fore: -0.25 }, headRoll: 0, wave: 0.4 },
  think: { r: { raise: 0.35, fwd: -1.15, fore: -1.9 }, l: { raise: 0, fwd: 0, fore: -0.35 }, headRoll: 0.16, wave: 0 },
  shrug: { r: { raise: 0.75, fwd: -0.2, fore: -1.35 }, l: { raise: 0.75, fwd: -0.2, fore: -1.35 }, headRoll: -0.14, wave: 0 },
};

function loadLogo(url: string, material: THREE.MeshStandardMaterial) {
  const img = new Image();
  img.decoding = "async";
  img.onload = () => {
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    material.map = tex;
    material.color.set(0xffffff);
    material.needsUpdate = true;
  };
  img.src = url;
}

export function buildRobot(opts: { logoUrl?: string } = {}): RobotRig {
  const disposables: { dispose: () => void }[] = [];
  const keep = <T extends { dispose: () => void }>(x: T) => {
    disposables.push(x);
    return x;
  };

  const shell = keep(new THREE.MeshPhysicalMaterial({ color: 0xeeebe6, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
  const shellLight = keep(new THREE.MeshPhysicalMaterial({ color: 0xf8f6f2, roughness: 0.34, clearcoat: 0.45, clearcoatRoughness: 0.3 }));
  const dark = keep(new THREE.MeshStandardMaterial({ color: 0x1b1b1f, roughness: 0.55, metalness: 0.3 }));
  const deep = keep(new THREE.MeshStandardMaterial({ color: 0x0f0f12, roughness: 0.6, metalness: 0.2 }));
  const pedestalMat = keep(new THREE.MeshStandardMaterial({ color: 0x2a2928, roughness: 0.9 }));
  const ringTex = keep(ringTexture());
  const ring = keep(
    new THREE.MeshPhysicalMaterial({
      map: ringTex,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: ringTex,
      emissiveIntensity: 0.22,
      roughness: 0.5,
      clearcoat: 0.35,
    }),
  );
  const face = new RobotFace();
  disposables.push(face);
  const screen = keep(
    new THREE.MeshPhysicalMaterial({
      color: 0x050506,
      roughness: 0.15,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: face.texture,
      emissiveIntensity: 1.6,
    }),
  );
  const logoMat = keep(new THREE.MeshStandardMaterial({ color: 0xf8f6f2, roughness: 0.45 }));
  if (opts.logoUrl) loadLogo(opts.logoUrl, logoMat);

  const geo = <T extends THREE.BufferGeometry>(g: T) => keep(g);
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    o.castShadow = true;
    o.receiveShadow = true;
    return o;
  };

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  // Kepala: pivot di y 0,78, pusat tengkorak 0,78 di atas pivot
  const head = new THREE.Group();
  head.position.y = 0.78;
  body.add(head);
  const hc = 0.78;
  head.add(mesh(geo(new RoundedBoxGeometry(1.5, 1.42, 1.3, 5, 0.2)), shell, 0, hc, 0));
  head.add(mesh(geo(new RoundedBoxGeometry(1.28, 1.14, 0.9, 3, 0.12)), dark, 0, hc + 0.02, -0.34));
  const bar = geo(new THREE.BoxGeometry(1, 1, 1));
  for (let i = 0; i < 26; i += 1) {
    const onTop = i % 3 === 0;
    const w = 0.08 + ((i * 37) % 9) * 0.025;
    const b = mesh(bar, deep);
    if (onTop) {
      b.scale.set(w, 0.03, 0.04);
      b.position.set(-0.5 + ((i * 53) % 100) / 100, hc + 0.6, -0.42 - ((i * 29) % 30) / 100);
    } else {
      b.scale.set(w, 0.04, 0.03);
      b.position.set(-0.5 + ((i * 41) % 100) / 100, hc - 0.4 + ((i * 67) % 80) / 100, -0.8);
    }
    head.add(b);
  }
  head.add(mesh(geo(frameGeometry(1.5, 1.44, 0.3, 1.08, 1.02, 0.2, 0.1, 0.03)), ring, 0, hc, 0.6));
  head.add(mesh(geo(frameGeometry(1.1, 1.04, 0.21, 0.94, 0.88, 0.16, 0.04, 0.01)), shellLight, 0, hc, 0.62));
  const screenShape = roundedRect(new THREE.Shape(), 0.9, 0.84, 0.14) as THREE.Shape;
  const screenGeo = geo(new THREE.ShapeGeometry(screenShape, 16));
  screenGeo.computeBoundingBox();
  {
    const bb = screenGeo.boundingBox as THREE.Box3;
    const p = screenGeo.attributes.position;
    const uv = screenGeo.attributes.uv;
    for (let i = 0; i < p.count; i += 1) uv.setXY(i, (p.getX(i) - bb.min.x) / 0.9, (p.getY(i) - bb.min.y) / 0.84);
    uv.needsUpdate = true;
  }
  const screenMesh = mesh(screenGeo, screen, 0, hc, 0.66);
  screenMesh.castShadow = false;
  head.add(screenMesh);
  const earGeo = geo(new THREE.CylinderGeometry(0.22, 0.22, 0.16, 32));
  const capGeo = geo(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 32));
  for (const s of [1, -1]) {
    const ear = mesh(earGeo, dark, s * 0.8, hc, -0.05);
    ear.rotation.z = Math.PI / 2;
    head.add(ear);
    const cap = mesh(capGeo, shellLight, s * 0.9, hc, -0.05);
    cap.rotation.z = Math.PI / 2;
    head.add(cap);
  }
  const cable = mesh(geo(new THREE.TorusGeometry(0.34, 0.035, 10, 40, Math.PI)), dark, 0.93, hc - 0.34, -0.1);
  cable.rotation.set(0, Math.PI / 2, Math.PI / 2);
  head.add(cable);

  // Leher dan badan
  body.add(mesh(geo(new THREE.CylinderGeometry(0.17, 0.2, 0.42, 24)), dark, 0, 0.62, 0));
  body.add(mesh(geo(new RoundedBoxGeometry(1.22, 1.12, 0.92, 5, 0.24)), shell, 0, -0.15, 0));
  body.add(mesh(geo(new RoundedBoxGeometry(1.0, 0.16, 0.78, 3, 0.07)), shellLight, 0, 0.42, 0));
  const leds = ["#ff8a3d", "#ff5a5f", "#ff3d8b"].map(col =>
    keep(new THREE.MeshStandardMaterial({ color: col, emissive: new THREE.Color(col), emissiveIntensity: 1.4, roughness: 0.3 })),
  );
  const ledGeo = geo(new THREE.SphereGeometry(0.038, 16, 12));
  leds.forEach((m, i) => body.add(mesh(ledGeo, m, -0.13 + i * 0.13, 0.24, 0.462)));
  // Lencana logo SMK Tiara Nusa di dada
  const badge = mesh(geo(new THREE.CircleGeometry(0.235, 48)), logoMat, 0, -0.16, 0.468);
  badge.castShadow = false;
  body.add(badge);
  const badgeRim = mesh(geo(new THREE.TorusGeometry(0.245, 0.02, 10, 48)), ring, 0, -0.16, 0.468);
  body.add(badgeRim);
  const slotGeo = geo(new RoundedBoxGeometry(0.07, 0.36, 0.04, 2, 0.02));
  const lipGeo = geo(new THREE.TorusGeometry(0.06, 0.016, 8, 20, Math.PI));
  for (const s of [1, -1]) {
    body.add(mesh(slotGeo, dark, s * 0.45, -0.22, 0.46));
    body.add(mesh(lipGeo, dark, s * 0.45, -0.02, 0.465));
  }
  body.add(mesh(geo(new RoundedBoxGeometry(0.9, 0.2, 0.7, 3, 0.08)), dark, 0, -0.78, 0));

  // Lengan
  const ballGeo = geo(new THREE.SphereGeometry(0.15, 24, 16));
  const elbowGeo = geo(new THREE.SphereGeometry(0.11, 20, 14));
  const upperGeo = geo(new RoundedBoxGeometry(0.26, 0.42, 0.3, 3, 0.1));
  const handGeo = geo(new RoundedBoxGeometry(0.3, 0.3, 0.32, 3, 0.1));
  const thumbGeo = geo(new RoundedBoxGeometry(0.09, 0.16, 0.1, 2, 0.04));
  const arms = ([1, -1] as const).map(side => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.76, 0.22, 0);
    shoulder.add(mesh(ballGeo, dark));
    shoulder.add(mesh(upperGeo, shell, 0, -0.27, 0));
    shoulder.add(mesh(elbowGeo, dark, 0, -0.52, 0));
    const forearm = new THREE.Group();
    forearm.position.y = -0.52;
    forearm.add(mesh(handGeo, shellLight, 0, -0.24, 0.02));
    forearm.add(mesh(thumbGeo, shellLight, -side * 0.16, -0.2, 0.08));
    shoulder.add(forearm);
    body.add(shoulder);
    return { side, shoulder, forearm };
  });

  // Kaki
  const hipGeo = geo(new THREE.SphereGeometry(0.13, 20, 14));
  const legGeo = geo(new RoundedBoxGeometry(0.36, 0.38, 0.4, 3, 0.1));
  const ankleGeo = geo(new THREE.CylinderGeometry(0.1, 0.1, 0.1, 18));
  const footGeo = geo(new RoundedBoxGeometry(0.42, 0.16, 0.56, 3, 0.07));
  for (const s of [1, -1]) {
    root.add(mesh(hipGeo, dark, s * 0.28, -0.86, 0));
    root.add(mesh(legGeo, shell, s * 0.28, -1.06, 0));
    root.add(mesh(ankleGeo, dark, s * 0.28, -1.27, 0));
    root.add(mesh(footGeo, shellLight, s * 0.28, -1.35, 0.06));
  }

  const pedestal = new THREE.Mesh(geo(new THREE.CylinderGeometry(1.0, 1.08, 1.6, 64)), pedestalMat);
  pedestal.position.y = -2.23;
  pedestal.receiveShadow = true;
  root.add(pedestal);

  let expression: RobotExpression = "idle";
  const cur = { rr: 0, rf: 0, rfo: -0.35, lr: 0, lf: 0, lfo: -0.35, roll: 0 };

  const update: RobotRig["update"] = (dt, t, look, still) => {
    const pose = POSES[expression] ?? POSES.idle;
    const k = still ? 1 : 1 - Math.exp(-6 * dt);
    cur.rr += (pose.r.raise - cur.rr) * k;
    cur.rf += (pose.r.fwd - cur.rf) * k;
    cur.rfo += (pose.r.fore - cur.rfo) * k;
    cur.lr += (pose.l.raise - cur.lr) * k;
    cur.lf += (pose.l.fwd - cur.lf) * k;
    cur.lfo += (pose.l.fore - cur.lfo) * k;
    cur.roll += (pose.headRoll - cur.roll) * k;
    const idle = still ? 0 : 1;
    for (const a of arms) {
      const isR = a.side === 1;
      const raise = isR ? cur.rr : cur.lr;
      const swing = Math.sin(1.4 * t + a.side) * 0.05 * idle;
      a.shoulder.rotation.z = a.side * (0.16 + raise) + swing;
      a.shoulder.rotation.x = (isR ? cur.rf : cur.lf) + swing * 0.6;
      const wave = pose.wave && (isR || expression === "celebrate") ? Math.sin(t * 7) * 0.3 * pose.wave * idle : 0;
      a.forearm.rotation.x = (isR ? cur.rfo : cur.lfo) + Math.sin(1.4 * t + a.side) * 0.06 * idle;
      a.forearm.rotation.z = wave;
    }
    body.position.y = Math.sin(1.4 * t) * 0.02 * idle;
    head.rotation.z = cur.roll + Math.sin(0.7 * t) * 0.02 * idle;
    leds.forEach((m, i) => {
      m.emissiveIntensity = 1.1 + (still ? 0.3 : Math.sin(t * 2.2 + i * 1.3) * 0.4 + 0.3);
    });
    face.update(dt, look, still);
  };

  return {
    root,
    body,
    head,
    pedestal,
    arms,
    leds,
    face,
    setExpression: e => {
      expression = e;
    },
    update,
    dispose: () => {
      disposables.forEach(d => d.dispose());
      logoMat.map?.dispose();
    },
  };
}

/** Renderer, lampu, dan lingkungan sesuai spesifikasi: ACES, sRGB, bayangan lembut, RoomEnvironment. */
export function createStage(canvas: HTMLCanvasElement, opts: { lite: boolean }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !opts.lite, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lite ? 1.5 : 2));
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const envRT = pmrem.fromScene(room, 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.9;

  scene.add(new THREE.HemisphereLight(0xfff6ee, 0xd9d2c8, 0.7));
  const key = new THREE.DirectionalLight(0xfff3e6, 1.7);
  key.position.set(-3, 5, 4);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.radius = 6;
  key.shadow.bias = -0.0005;
  key.shadow.camera.left = -3;
  key.shadow.camera.right = 3;
  key.shadow.camera.top = 4;
  key.shadow.camera.bottom = -4;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff0e6, 1.2);
  rim.position.set(4, 2, -4);
  scene.add(rim);
  const fill = new THREE.PointLight(0xff9a6a, 2.2, 6);
  fill.position.set(-3.2, 1.2, 0.6);
  scene.add(fill);

  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);

  return {
    renderer,
    scene,
    camera,
    dispose: () => {
      envRT.dispose();
      pmrem.dispose();
      room.traverse(o => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose();
          (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => m.dispose());
        }
      });
      renderer.dispose();
    },
  };
}

export type RobotScreenBox = { headX: number; headTop: number; headBottom: number; left: number; right: number; bottom: number };

/** Kotak layar (px) kepala dan badan robot, untuk area klik dan posisi gelembung sapaan. */
export function projectRobot(rig: RobotRig, camera: THREE.Camera, width: number, height: number): RobotScreenBox {
  rig.root.updateMatrixWorld(true);
  const toScreen = (obj: THREE.Object3D, x: number, y: number, z: number) => {
    const v = obj.localToWorld(new THREE.Vector3(x, y, z)).project(camera);
    return { x: ((v.x + 1) / 2) * width, y: ((1 - v.y) / 2) * height };
  };
  const top = toScreen(rig.head, 0, 0.78 + 0.71, 0);
  const center = toScreen(rig.head, 0, 0.78, 0);
  const chin = toScreen(rig.head, 0, 0.78 - 0.71, 0);
  const l = toScreen(rig.head, -0.8, 0.78, 0.65);
  const r = toScreen(rig.head, 0.8, 0.78, 0.65);
  const feet = toScreen(rig.root, 0, -1.45, 0);
  const half = Math.max(Math.abs(r.x - l.x) / 2, 24);
  return {
    headX: center.x,
    headTop: Math.min(top.y, center.y - half),
    headBottom: chin.y,
    left: center.x - half * 1.15,
    right: center.x + half * 1.15,
    bottom: feet.y,
  };
}
