"use client";
import { Suspense, useEffect, useMemo } from "react";
import { useGLTF } from "@react-three/drei";
import * as THREE from "three";
import ProceduralViolin from "./ProceduralViolin";
import { ModelBoundary } from "./ModelBoundary";

/**
 * Drop-in slot for the real violin model.
 * Target: "Violin" by Voldepreuss on Sketchfab (CC BY 4.0) —
 * https://sketchfab.com/3d-models/violin-0162dea1b1044cd281c57af5e5fc2046
 * Export/compress it to /public/models/violin.glb and it is used automatically.
 * Tune VIOLIN_GLB_FIT so its strings line up with FingerboardMath (bridge at y=0,
 * nut at y=0.328, top plate facing +Z). The credit is shown in the UI when it loads.
 */
export const VIOLIN_GLB = "/models/violin.glb";
export const VIOLIN_GLB_FIT = {
  /** Rotation applied before fitting (radians, XYZ). */
  rotation: [0, 0, 0] as [number, number, number],
  /** Target overall length of the instrument in metres (auto-scale). */
  length: 0.595,
  /** Extra offset after centring, in model space. */
  offset: [0, 0.035, -0.018] as [number, number, number],
};

function GlbViolin({ onLoaded }: { onLoaded?: () => void }) {
  const { scene } = useGLTF(VIOLIN_GLB, true);
  const obj = useMemo(() => {
    const root = new THREE.Group();
    const c = scene.clone(true);
    c.rotation.set(...VIOLIN_GLB_FIT.rotation);
    root.add(c);
    root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    const size = box.getSize(new THREE.Vector3());
    const scale = VIOLIN_GLB_FIT.length / Math.max(size.x, size.y, size.z);
    const center = box.getCenter(new THREE.Vector3());
    c.position.sub(center);
    root.scale.setScalar(scale);
    root.position.set(...VIOLIN_GLB_FIT.offset);
    c.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) o.castShadow = o.receiveShadow = true;
    });
    return root;
  }, [scene]);
  useEffect(() => onLoaded?.(), [onLoaded]);
  return <primitive object={obj} />;
}

/** Set at build time by next.config.ts when public/models/violin.glb exists. */
const HAS_VIOLIN_GLB = process.env.NEXT_PUBLIC_HAS_VIOLIN_GLB === "1";

export default function ViolinModel({ onGlb }: { onGlb?: (loaded: boolean) => void }) {
  if (!HAS_VIOLIN_GLB) return <ProceduralViolin />;
  return (
    <ModelBoundary fallback={<ProceduralViolin />}>
      <Suspense fallback={<ProceduralViolin />}>
        <GlbViolin onLoaded={() => onGlb?.(true)} />
      </Suspense>
    </ModelBoundary>
  );
}
