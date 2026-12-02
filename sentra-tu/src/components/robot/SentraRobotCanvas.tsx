"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { matchAvailableClipName, type RobotExpression } from "./robot-types";

type CanvasProps = {
  modelUrl: string;
  expression: RobotExpression;
  pointerTarget: { x: number; y: number };
  visible: boolean;
  onReady: () => void;
  onFallback: () => void;
};

/**
 * Renderer WebGL Three.js untuk model GLB Robotz resmi ketika file /models/sentra-robot.glb tersedia.
 * Menggunakan render on-demand, batas DPR <= 1.5 (<= 1.25 mobile), dan berhenti saat tidak terlihat.
 */
export function SentraRobotCanvas({
  modelUrl,
  expression,
  pointerTarget,
  visible,
  onReady,
  onFallback,
}: CanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const exprRef = useRef<RobotExpression>(expression);
  const pointerRef = useRef(pointerTarget);
  const visibleRef = useRef(visible);
  const requestFrameRef = useRef<(() => void) | null>(null);
  const playExpressionRef = useRef<((next: RobotExpression) => void) | null>(null);

  useEffect(() => {
    exprRef.current = expression;
    playExpressionRef.current?.(expression);
    requestFrameRef.current?.();
  }, [expression]);

  useEffect(() => {
    pointerRef.current = pointerTarget;
    requestFrameRef.current?.();
  }, [pointerTarget]);

  useEffect(() => {
    visibleRef.current = visible;
    if (visible) requestFrameRef.current?.();
  }, [visible]);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let rafId = 0;

    try {
      renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      onFallback();
      return;
    }

    const isMobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
    renderer.setSize(container.clientWidth || 240, container.clientHeight || 260);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = "";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 240) / (container.clientHeight || 260),
      0.1,
      50,
    );
    camera.position.set(0, 0.35, 3.6);

    scene.add(new THREE.AmbientLight(0xf6f3ec, 1.35));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45);
    keyLight.position.set(2.5, 4, 3);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xb9824a, 0.55);
    rimLight.position.set(-2.5, 1.5, -2);
    scene.add(rimLight);

    const pivot = new THREE.Group();
    scene.add(pivot);

    let mixer: THREE.AnimationMixer | null = null;
    let clips: THREE.AnimationClip[] = [];
    let activeAction: THREE.AnimationAction | null = null;
    const clock = new THREE.Clock();
    let currentYaw = 0;
    let currentPitch = 0;
    let settleTicks = 0;

    const onContextLost = (e: Event) => {
      e.preventDefault();
      onFallback();
    };
    renderer.domElement.addEventListener("webglcontextlost", onContextLost);

    const renderLoop = () => {
      rafId = 0;
      if (disposed || !renderer || !visibleRef.current) return;

      const dt = Math.min(clock.getDelta(), 0.05);
      if (mixer && activeAction) {
        mixer.update(dt);
      }

      const targetYaw = Math.max(-0.32, Math.min(0.32, pointerRef.current.x * 0.32));
      const targetPitch = Math.max(-0.2, Math.min(0.2, pointerRef.current.y * 0.2));
      currentYaw += (targetYaw - currentYaw) * 0.12;
      currentPitch += (targetPitch - currentPitch) * 0.12;
      pivot.rotation.y = currentYaw;
      pivot.rotation.x = currentPitch;

      renderer.render(scene, camera);

      const moving =
        Math.abs(targetYaw - currentYaw) > 0.003 ||
        Math.abs(targetPitch - currentPitch) > 0.003 ||
        Boolean(mixer && activeAction);

      if (moving || settleTicks > 0) {
        if (!moving) settleTicks -= 1;
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };

    const scheduleRender = () => {
      if (disposed || !visibleRef.current) return;
      settleTicks = 24;
      if (!rafId) {
        clock.getDelta();
        rafId = window.requestAnimationFrame(renderLoop);
      }
    };
    requestFrameRef.current = scheduleRender;

    const applyExpression = (next: RobotExpression) => {
      if (!mixer || !clips.length) return;
      const clipName = matchAvailableClipName(
        clips.map(c => c.name),
        next,
      );
      if (!clipName) return;
      const clip = clips.find(c => c.name === clipName);
      if (!clip) return;
      const nextAction = mixer.clipAction(clip);
      if (activeAction && activeAction !== nextAction) {
        activeAction.fadeOut(0.2);
      }
      nextAction.reset().fadeIn(0.2).play();
      activeAction = nextAction;
      scheduleRender();
    };
    playExpressionRef.current = applyExpression;

    const loader = new GLTFLoader();
    loader.load(
      modelUrl,
      gltf => {
        if (disposed) return;
        const root = gltf.scene;
        const box = new THREE.Box3().setFromObject(root);
        const sizeVec = new THREE.Vector3();
        const centerVec = new THREE.Vector3();
        box.getSize(sizeVec);
        box.getCenter(centerVec);
        const maxDim = Math.max(sizeVec.x, sizeVec.y, sizeVec.z) || 1;
        const scale = 1.85 / maxDim;
        root.scale.setScalar(scale);
        root.position.sub(centerVec.multiplyScalar(scale));
        pivot.add(root);

        clips = gltf.animations ?? [];
        if (clips.length > 0) {
          mixer = new THREE.AnimationMixer(root);
          applyExpression(exprRef.current);
        }

        onReady();
        scheduleRender();
      },
      undefined,
      () => {
        if (!disposed) onFallback();
      },
    );

    const onResize = () => {
      if (!renderer || !container || disposed) return;
      const w = container.clientWidth || 240;
      const h = container.clientHeight || 260;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.25 : 1.5));
      renderer.setSize(w, h);
      scheduleRender();
    };
    window.addEventListener("resize", onResize);

    return () => {
      disposed = true;
      requestFrameRef.current = null;
      playExpressionRef.current = null;
      window.removeEventListener("resize", onResize);
      if (rafId) window.cancelAnimationFrame(rafId);
      renderer?.domElement.removeEventListener("webglcontextlost", onContextLost);
      renderer?.dispose();
    };
  }, [modelUrl, onFallback, onReady]);

  return <div ref={hostRef} className="sentra-robot-canvas-host" aria-hidden="true" />;
}
