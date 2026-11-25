"use client";
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { dotPosition, pointOnString } from "./FingerboardMath";
import { noteStateAt } from "@/lib/timeline";
import type { SceneProps } from "./sceneTypes";
import type { Note } from "@/lib/types";

const GHOSTS = 3;
const LABELS = ["1", "2", "3", "4", "Open G", "Open D", "Open A", "Open E"];

/** Pill-shaped label textures drawn once on a canvas (no DOM overlay, no font download). */
function makeLabelTextures() {
  const map: Record<string, THREE.CanvasTexture> = {};
  for (const txt of LABELS) {
    const c = document.createElement("canvas");
    const w = txt.length > 1 ? 256 : 96;
    c.width = w;
    c.height = 96;
    const g = c.getContext("2d")!;
    g.fillStyle = "rgba(20,16,40,0.82)";
    g.beginPath();
    g.roundRect(4, 14, w - 8, 68, 34);
    g.fill();
    g.fillStyle = "#ffd666";
    g.font = "800 50px Outfit, system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText(txt, w / 2, 50);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    map[txt] = t;
  }
  return map;
}
const GOLD = new THREE.Color("#ffc53d");
const tmp = new THREE.Vector3();

function placeDot(n: Note, out: THREE.Vector3) {
  if (n.finger === 0) return pointOnString(n.stringIndex, 0.012, out).setZ(out.z + 0.0035);
  return dotPosition(n.stringIndex, n.semitones, out);
}

/**
 * Golden emissive dot for the current fingering (pulses), dimmer ghost dots
 * for the next notes, and an open-string ring near the nut for open notes.
 */
export default function GoldenDots({ notes, getTime }: SceneProps) {
  const active = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const light = useRef<THREE.PointLight>(null);
  const label = useRef<THREE.Sprite>(null);
  const textures = useMemo(makeLabelTextures, []);
  const ghosts = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const t = getTime();
    const st = noteStateAt(notes, t);
    const cur = st.current;
    const pulse = 1 + Math.sin(clock.elapsedTime * 9) * 0.18;

    if (active.current && halo.current && ring.current && light.current) {
      const showDot = !!cur && cur.finger > 0;
      const showRing = !!cur && cur.finger === 0;
      active.current.visible = halo.current.visible = showDot;
      ring.current.visible = showRing;
      light.current.visible = !!cur;
      if (cur) {
        placeDot(cur, tmp);
        // ease-in pop at the start of each note
        const pop = Math.min(1, (t - cur.time) / 0.06);
        active.current.position.copy(tmp);
        active.current.scale.setScalar((0.6 + 0.4 * pop) * pulse);
        halo.current.position.copy(tmp);
        halo.current.scale.setScalar(pulse * 1.0);
        ring.current.position.copy(tmp);
        ring.current.scale.setScalar(pulse);
        light.current.position.copy(tmp).setZ(tmp.z + 0.02);
        light.current.intensity = 0.06 * pulse;
      }
    }
    if (label.current) {
      label.current.visible = !!cur;
      if (cur) {
        placeDot(cur, tmp);
        label.current.position.set(tmp.x, tmp.y, tmp.z + 0.014);
        const txt = cur.finger === 0 ? `Open ${cur.string}` : `${cur.finger}`;
        const mat = label.current.material as THREE.SpriteMaterial;
        if (mat.map !== textures[txt]) {
          mat.map = textures[txt];
          mat.needsUpdate = true;
          const aspect = txt.length > 1 ? 256 / 96 : 1;
          label.current.scale.set(0.011 * aspect, 0.011, 1);
        }
      }
    }
    // Ghost dots: upcoming notes, fading with distance
    for (let k = 0; k < GHOSTS; k++) {
      const g = ghosts.current[k];
      if (!g) continue;
      const n = notes[st.index + 1 + k];
      const show = !!n;
      g.visible = show;
      if (n && show) {
        placeDot(n, tmp);
        g.position.copy(tmp);
        const mat = g.material as THREE.MeshStandardMaterial;
        mat.opacity = 0.55 - k * 0.15;
        g.scale.setScalar(0.85 - k * 0.12);
      }
    }
  });

  return (
    <group>
      <mesh ref={active} renderOrder={3}>
        <sphereGeometry args={[0.0048, 24, 16]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={2.4} metalness={0.4} roughness={0.25} toneMapped={false} />
      </mesh>
      <mesh ref={halo} renderOrder={2}>
        <sphereGeometry args={[0.0095, 24, 16]} />
        <meshBasicMaterial color="#ffd666" transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ring} renderOrder={3}>
        <torusGeometry args={[0.0055, 0.0011, 12, 32]} />
        <meshStandardMaterial color={GOLD} emissive={GOLD} emissiveIntensity={2.2} toneMapped={false} />
      </mesh>
      <pointLight ref={light} color="#ffcf4d" distance={0.12} decay={2} />
      {Array.from({ length: GHOSTS }).map((_, k) => (
        <mesh key={k} ref={(m) => void (ghosts.current[k] = m)} renderOrder={1}>
          <sphereGeometry args={[0.0036, 16, 12]} />
          <meshStandardMaterial color="#ffe08a" emissive="#ffb800" emissiveIntensity={0.6} transparent opacity={0.45} depthWrite={false} toneMapped={false} />
        </mesh>
      ))}
      <sprite ref={label} renderOrder={5}>
        <spriteMaterial transparent depthTest={false} toneMapped={false} />
      </sprite>
    </group>
  );
}
