"use client";
import { useEffect, useRef, type ComponentRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import * as THREE from "three";
import type { CameraPreset } from "./sceneTypes";

/** World-space camera presets (the violin lies along -Z, top plate facing +Y). */
export const PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number]; label: string }> = {
  player: { pos: [0.16, 0.44, 0.38], target: [0, 0.03, -0.11], label: "Player view" },
  side: { pos: [0.6, 0.36, 0.16], target: [0, 0.03, -0.12], label: "Side view" },
  closeup: { pos: [0.05, 0.2, -0.1], target: [0, 0.06, -0.27], label: "Fingerboard" },
  bridge: { pos: [0.0, 0.085, 0.25], target: [0, 0.075, -0.03], label: "Bridge" },
};

/** Shift the projection so the scene is centred in the space left of the side panel. */
function useViewOffset(panel: number) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const p = size.width > 900 ? panel : 0;
    if (p) cam.setViewOffset(size.width + p, size.height, p, 0, size.width, size.height);
    else cam.clearViewOffset();
    cam.updateProjectionMatrix();
    return () => {
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
    };
  }, [camera, size.width, size.height, panel]);
}

export default function CameraRig({ preset, panel = 310 }: { preset: CameraPreset; panel?: number }) {
  useViewOffset(panel);
  const controls = useRef<ComponentRef<typeof OrbitControls>>(null);
  const { camera, invalidate } = useThree();
  const anim = useRef<{ t: number; fromP: THREE.Vector3; fromT: THREE.Vector3 } | null>(null);
  const first = useRef(true);

  useEffect(() => {
    const p = PRESETS[preset];
    if (first.current) {
      first.current = false;
      camera.position.set(...p.pos);
      controls.current?.target.set(...p.target);
      controls.current?.update();
      invalidate();
      return;
    }
    anim.current = {
      t: 0,
      fromP: camera.position.clone(),
      fromT: controls.current?.target.clone() ?? new THREE.Vector3(),
    };
    invalidate();
  }, [preset, camera, invalidate]);

  useFrame((_, dt) => {
    const a = anim.current;
    if (!a || !controls.current) return;
    a.t = Math.min(1, a.t + dt / 0.9);
    const k = 1 - Math.pow(1 - a.t, 3);
    const p = PRESETS[preset];
    camera.position.lerpVectors(a.fromP, new THREE.Vector3(...p.pos), k);
    controls.current.target.lerpVectors(a.fromT, new THREE.Vector3(...p.target), k);
    controls.current.update();
    if (a.t >= 1) anim.current = null;
    invalidate();
  });

  return (
    <OrbitControls
      ref={controls}
      makeDefault
      enableDamping
      dampingFactor={0.12}
      minDistance={0.08}
      maxDistance={1.6}
    />
  );
}
