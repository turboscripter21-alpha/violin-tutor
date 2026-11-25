import * as THREE from "three";

/** Small procedural wood-grain texture (no image download needed). */
export function makeWoodTexture(base: string, dark: string, stripes = 60, seed = 1): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const g = c.getContext("2d")!;
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < stripes; i++) {
    const x = rnd() * 512;
    const w = 0.6 + rnd() * 2.2;
    g.strokeStyle = dark;
    g.globalAlpha = 0.08 + rnd() * 0.18;
    g.lineWidth = w;
    g.beginPath();
    for (let y = 0; y <= 512; y += 16) {
      const xx = x + Math.sin(y / 70 + i) * 4 + Math.sin(y / 23 + i * 3) * 1.2;
      if (y === 0) g.moveTo(xx, y);
      else g.lineTo(xx, y);
    }
    g.stroke();
  }
  g.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
