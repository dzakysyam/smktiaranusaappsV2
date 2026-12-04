"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { RobotExpression } from "./robot-types";

type CanvasProps = {
  expression: RobotExpression;
  /** Target arah pandang ternormalisasi -1..1. null berarti kembali ke posisi netral. */
  pointerTarget: { x: number; y: number } | null;
  visible: boolean;
  /** Mode ringan untuk perangkat sentuh: DPR rendah dan gerak idle lebih kecil. */
  lite: boolean;
  onReady: () => void;
  onFallback: () => void;
};

// Palet SENTRA: navy, krem, emas.
const COLOR = {
  shell: 0xf8f3e8,
  shellEdge: 0xe7dcc6,
  navy: 0x123568,
  navyDeep: 0x0c2448,
  gold: 0xd4a263,
  goldBright: 0xf1c27d,
  eye: 0xfff6e0,
};

function disposeObject3D(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>();
  root.traverse(child => {
    if (!(child instanceof THREE.Mesh)) return;
    child.geometry?.dispose();
    const mats = Array.isArray(child.material) ? child.material : [child.material];
    mats.forEach(m => m && materials.add(m));
  });
  materials.forEach(m => m.dispose());
}

type RobotRig = {
  root: THREE.Group;
  head: THREE.Group;
  eyes: THREE.Group;
  eyeL: THREE.Mesh;
  eyeR: THREE.Mesh;
  mouth: THREE.Mesh;
  armL: THREE.Group;
  armR: THREE.Group;
  antennaTip: THREE.Mesh;
};

/**
 * Model robot SENTRA orisinal yang dibangun dari geometri Three.js (tanpa file GLB pihak ketiga).
 */
function buildRobot(): RobotRig {
  const shell = new THREE.MeshStandardMaterial({ color: COLOR.shell, roughness: 0.42, metalness: 0.05 });
  const edge = new THREE.MeshStandardMaterial({ color: COLOR.shellEdge, roughness: 0.6, metalness: 0.05 });
  const navy = new THREE.MeshStandardMaterial({ color: COLOR.navy, roughness: 0.38, metalness: 0.2 });
  const screen = new THREE.MeshStandardMaterial({ color: COLOR.navyDeep, roughness: 0.22, metalness: 0.1 });
  const gold = new THREE.MeshStandardMaterial({ color: COLOR.gold, roughness: 0.3, metalness: 0.55 });
  const eyeMat = new THREE.MeshStandardMaterial({
    color: COLOR.eye,
    emissive: COLOR.eye,
    emissiveIntensity: 0.85,
    roughness: 0.3,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: COLOR.goldBright,
    emissive: COLOR.goldBright,
    emissiveIntensity: 0.55,
    roughness: 0.3,
  });

  const root = new THREE.Group();

  // Dudukan melayang
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.1, 40), navy);
  base.position.y = -0.98;
  root.add(base);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.02, 12, 48), gold);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = -0.93;
  root.add(baseRing);

  // Badan
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.92, 0.74, 0.62, 5, 0.2), shell);
  body.position.y = -0.48;
  root.add(body);
  const chest = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.2, 0.06, 3, 0.05), screen);
  chest.position.set(0, -0.44, 0.31);
  root.add(chest);
  const chestBar = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.05, 0.02, 2, 0.02), eyeMat);
  chestBar.position.set(-0.07, -0.44, 0.345);
  root.add(chestBar);
  const chestDot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 16), gold);
  chestDot.position.set(0.15, -0.44, 0.345);
  root.add(chestDot);

  // Leher
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 0.12, 24), navy);
  neck.position.y = -0.06;
  root.add(neck);

  // Lengan
  const makeArm = (side: 1 | -1) => {
    const arm = new THREE.Group();
    arm.position.set(0.52 * side, -0.26, 0);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.36, 6, 16), edge);
    upper.position.y = -0.22;
    arm.add(upper);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.1, 24, 18), gold);
    hand.position.y = -0.46;
    arm.add(hand);
    root.add(arm);
    return arm;
  };
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Kepala
  const head = new THREE.Group();
  head.position.y = 0.36;
  root.add(head);
  const skull = new THREE.Mesh(new RoundedBoxGeometry(1.12, 0.78, 0.74, 6, 0.24), shell);
  head.add(skull);
  const face = new THREE.Mesh(new RoundedBoxGeometry(0.88, 0.54, 0.08, 4, 0.12), screen);
  face.position.z = 0.35;
  head.add(face);
  for (const side of [-1, 1] as const) {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.1, 28), navy);
    ear.rotation.z = Math.PI / 2;
    ear.position.x = 0.6 * side;
    head.add(ear);
    const earCap = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 20), gold);
    earCap.rotation.z = Math.PI / 2;
    earCap.position.x = 0.67 * side;
    head.add(earCap);
  }
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.22, 12), navy);
  antenna.position.y = 0.49;
  head.add(antenna);
  const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 18), gold);
  antennaTip.position.y = 0.62;
  head.add(antennaTip);

  // Mata dan mulut di atas layar wajah
  const eyes = new THREE.Group();
  eyes.position.z = 0.4;
  head.add(eyes);
  const eyeGeo = new THREE.CapsuleGeometry(0.055, 0.06, 6, 16);
  const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
  eyeL.position.set(-0.19, 0.05, 0);
  const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
  eyeR.position.set(0.19, 0.05, 0);
  eyes.add(eyeL, eyeR);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.018, 10, 32, Math.PI), mouthMat);
  mouth.rotation.z = Math.PI;
  mouth.position.set(0, -0.1, 0.4);
  head.add(mouth);

  return { root, head, eyes, eyeL, eyeR, mouth, armL, armR, antennaTip };
}

/** Pose lengan per ekspresi (rotasi z dalam radian). */
const ARM_POSE: Record<RobotExpression, { left: number; right: number }> = {
  idle: { left: 0.12, right: -0.12 },
  wave: { left: 2.4, right: -0.12 },
  point: { left: 0.12, right: -1.35 },
  shrug: { left: 0.9, right: -0.9 },
  celebrate: { left: 2.6, right: -2.6 },
  think: { left: 0.12, right: -2.2 },
};

/**
 * Renderer WebGL SENTRA. Canvas, pembungkus, dan latar transparan (alpha + clear alpha 0),
 * DPR dibatasi, loop berhenti saat tidak terlihat, dan semua sumber daya GPU dibersihkan.
 */
export function SentraRobotCanvas({
  expression,
  pointerTarget,
  visible,
  lite,
  onReady,
  onFallback,
}: CanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const targetRef = useRef<{ x: number; y: number } | null>(pointerTarget);
  const exprRef = useRef<RobotExpression>(expression);
  const visibleRef = useRef(visible);
  const wakeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    targetRef.current = pointerTarget;
    wakeRef.current?.();
  }, [pointerTarget]);

  useEffect(() => {
    exprRef.current = expression;
    wakeRef.current?.();
  }, [expression]);

  useEffect(() => {
    visibleRef.current = visible;
    wakeRef.current?.();
  }, [visible]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: !lite, powerPreference: "low-power" });
    } catch {
      onFallback();
      return;
    }

    const dims = () => ({
      width: Math.max(120, host.clientWidth || 240),
      height: Math.max(120, host.clientHeight || 260),
    });
    const maxDpr = lite ? 1 : 1.5;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxDpr));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    const first = dims();
    renderer.setSize(first.width, first.height);
    const canvas = renderer.domElement;
    canvas.style.background = "transparent";
    canvas.setAttribute("aria-hidden", "true");
    canvas.dataset.robotCanvas = "webgl";
    host.appendChild(canvas);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(30, first.width / first.height, 0.1, 30);
    camera.position.set(0, 0.05, 5.4);
    camera.lookAt(0, -0.12, 0);

    scene.add(new THREE.HemisphereLight(0xfff8ec, 0x1b3a66, 1.15));
    const key = new THREE.DirectionalLight(0xffffff, 1.6);
    key.position.set(2.4, 3.2, 3.6);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xf1c27d, 0.8);
    rim.position.set(-3, 1.4, -2.4);
    scene.add(rim);

    const rig = buildRobot();
    scene.add(rig.root);

    const timer = new THREE.Timer();
    timer.connect(document);
    let rafId = 0;
    let running = false;
    let readySent = false;
    let disposed = false;
    const look = { x: 0, y: 0 };
    const arms = { left: ARM_POSE.idle.left, right: ARM_POSE.idle.right };

    const frame = (time: number) => {
      if (disposed) return;
      timer.update(time);
      const dt = Math.min(timer.getDelta(), 0.05);
      const t = timer.getElapsed();
      const target = targetRef.current ?? { x: 0, y: 0 };
      const expr = exprRef.current;

      // Gerak halus menuju target pandang; kembali netral saat target null.
      const lambda = targetRef.current ? 7 : 3.2;
      look.x = THREE.MathUtils.damp(look.x, target.x, lambda, dt);
      look.y = THREE.MathUtils.damp(look.y, target.y, lambda, dt);
      rig.head.rotation.y = look.x * 0.55;
      rig.head.rotation.x = look.y * 0.32;
      rig.eyes.position.x = look.x * 0.07;
      rig.eyes.position.y = -look.y * 0.045;
      rig.root.rotation.y = look.x * 0.12;

      // Napas dan melayang ringan
      const bob = lite ? 0.012 : 0.025;
      rig.root.position.y = Math.sin(t * 1.6) * bob;

      // Kedip setiap beberapa detik
      const blinkPhase = t % 4.2;
      const blink = blinkPhase < 0.12 ? Math.max(0.12, Math.abs(blinkPhase - 0.06) / 0.06) : 1;
      const happy = expr === "celebrate" ? 0.45 : 1;
      rig.eyeL.scale.y = blink * happy;
      rig.eyeR.scale.y = blink * happy;
      rig.mouth.scale.set(expr === "think" ? 0.6 : 1, expr === "think" ? 0.4 : 1, 1);

      // Pose lengan per ekspresi, ditambah lambaian saat wave
      const pose = ARM_POSE[expr] ?? ARM_POSE.idle;
      arms.left = THREE.MathUtils.damp(arms.left, pose.left, 6, dt);
      arms.right = THREE.MathUtils.damp(arms.right, pose.right, 6, dt);
      const wave = expr === "wave" && !lite ? Math.sin(t * 7) * 0.22 : 0;
      rig.armL.rotation.z = -arms.left - wave;
      rig.armR.rotation.z = -arms.right;
      (rig.antennaTip.material as THREE.MeshStandardMaterial).emissive.setHex(COLOR.gold);
      (rig.antennaTip.material as THREE.MeshStandardMaterial).emissiveIntensity =
        0.15 + (Math.sin(t * 2.4) + 1) * 0.12;

      renderer.render(scene, camera);
      if (!readySent) {
        readySent = true;
        host.dataset.webgl = "ready";
        onReady();
      }
      host.dataset.frames = String(Number(host.dataset.frames ?? "0") + 1);

      if (!visibleRef.current) {
        running = false;
        return;
      }
      rafId = window.requestAnimationFrame(frame);
    };

    const wake = () => {
      if (running || disposed) return;
      running = true;
      rafId = window.requestAnimationFrame(frame);
    };
    wakeRef.current = wake;
    wake();

    const onContextLost = (event: Event) => {
      event.preventDefault();
      if (!disposed) onFallback();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);

    const syncResize = () => {
      if (disposed) return;
      const next = dims();
      camera.aspect = next.width / next.height;
      camera.updateProjectionMatrix();
      renderer.setSize(next.width, next.height);
      wake();
    };
    const resizeObserver = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncResize) : null;
    resizeObserver?.observe(host);

    return () => {
      disposed = true;
      wakeRef.current = null;
      window.cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost);
      timer.dispose();
      disposeObject3D(rig.root);
      renderer.dispose();
      canvas.remove();
      delete host.dataset.webgl;
    };
  }, [lite, onFallback, onReady]);

  return <div ref={hostRef} className="sentra-robot-canvas-host" aria-hidden="true" />;
}
