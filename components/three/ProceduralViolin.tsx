"use client";
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBox } from "@react-three/drei";
import { BODY_BOTTOM_Y, BODY_TOP_Y, FINGERBOARD_END_Y, NUT_Y } from "./FingerboardMath";
import { makeWoodTexture } from "./woodTexture";

/** Half-width of the body at height y (union of two bouts gives the C-bout waist). */
function halfWidth(y: number) {
  const ell = (cy: number, ry: number, rx: number) => {
    const k = (y - cy) / ry;
    return Math.abs(k) >= 1 ? 0 : rx * Math.sqrt(1 - k * k);
  };
  return Math.max(ell(BODY_BOTTOM_Y + 0.106, 0.1075, 0.1025), ell(BODY_TOP_Y - 0.084, 0.085, 0.0835));
}

function bodyShape(scale = 1) {
  const pts: THREE.Vector2[] = [];
  const N = 120;
  const y0 = BODY_BOTTOM_Y + 0.0005;
  const y1 = BODY_TOP_Y - 0.0005;
  for (let i = 0; i <= N; i++) {
    const y = y0 + ((y1 - y0) * i) / N;
    pts.push(new THREE.Vector2(halfWidth(y) * scale, y * scale + (1 - scale) * 0.017));
  }
  for (let i = N; i >= 0; i--) {
    const y = y0 + ((y1 - y0) * i) / N;
    pts.push(new THREE.Vector2(-halfWidth(y) * scale, y * scale + (1 - scale) * 0.017));
  }
  return new THREE.Shape(pts);
}

function fHole(side: 1 | -1) {
  const pts = [
    new THREE.Vector3(side * 0.03, -0.038, 0),
    new THREE.Vector3(side * 0.041, -0.02, 0),
    new THREE.Vector3(side * 0.038, 0.002, 0),
    new THREE.Vector3(side * 0.03, 0.024, 0),
    new THREE.Vector3(side * 0.036, 0.044, 0),
  ];
  return new THREE.CatmullRomCurve3(pts);
}

export default function ProceduralViolin() {
  const { body, purfling, fingerboard, bridge, tail, woodTop, woodBack } = useMemo(() => {
    const body = new THREE.ExtrudeGeometry(bodyShape(), {
      depth: 0.026,
      bevelEnabled: true,
      bevelThickness: 0.007,
      bevelSize: 0.004,
      bevelSegments: 6,
      curveSegments: 4,
    });
    body.translate(0, 0, -0.033);
    // UVs: map x/y to texture space so the grain runs along the instrument
    const pos = body.attributes.position as THREE.BufferAttribute;
    const uv = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uv[i * 2] = pos.getX(i) * 4 + 0.5;
      uv[i * 2 + 1] = pos.getY(i) * 2;
    }
    body.setAttribute("uv", new THREE.BufferAttribute(uv, 2));

    const purfling = new THREE.BufferGeometry().setFromPoints(
      bodyShape(0.955).getPoints().map((p) => new THREE.Vector3(p.x, p.y, 0.0012)),
    );

    // Fingerboard: trapezoid 24 mm at the nut -> 42 mm at the end
    const fbLen = NUT_Y - FINGERBOARD_END_Y;
    const fb = new THREE.Shape([
      new THREE.Vector2(-0.021, 0),
      new THREE.Vector2(0.021, 0),
      new THREE.Vector2(0.012, fbLen),
      new THREE.Vector2(-0.012, fbLen),
    ]);
    const fingerboard = new THREE.ExtrudeGeometry(fb, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelSegments: 2 });
    fingerboard.translate(0, 0, -0.006);

    // Bridge silhouette (in X/Z), thin along Y
    const br = new THREE.Shape();
    br.moveTo(-0.021, 0);
    br.lineTo(-0.012, 0);
    br.quadraticCurveTo(0, 0.012, 0.012, 0);
    br.lineTo(0.021, 0);
    br.lineTo(0.017, 0.012);
    br.quadraticCurveTo(0.019, 0.025, 0.0175, 0.033);
    br.quadraticCurveTo(0, 0.0394, -0.0175, 0.033);
    br.quadraticCurveTo(-0.019, 0.025, -0.017, 0.012);
    br.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0.021, 0.0035, 0, Math.PI * 2, false);
    br.holes.push(hole);
    const bridge = new THREE.ExtrudeGeometry(br, { depth: 0.0035, bevelEnabled: false });
    bridge.translate(0, 0, -0.00175);
    bridge.rotateX(Math.PI / 2); // shape Y -> Z

    const tp = new THREE.Shape([
      new THREE.Vector2(-0.019, 0),
      new THREE.Vector2(0.019, 0),
      new THREE.Vector2(0.011, -0.108),
      new THREE.Vector2(-0.011, -0.108),
    ]);
    const tail = new THREE.ExtrudeGeometry(tp, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 3 });

    const woodTop = makeWoodTexture("#b5561c", "#4a1a05", 90, 7);
    const woodBack = makeWoodTexture("#8a3510", "#2a0d02", 50, 3);
    return { body, purfling, fingerboard, bridge, tail, woodTop, woodBack };
  }, []);

  const varnish = (
    <meshPhysicalMaterial
      map={woodTop ?? undefined}
      color="#e0915a"
      roughness={0.32}
      clearcoat={1}
      clearcoatRoughness={0.12}
      sheen={0.3}
      sheenColor="#ffcc88"
    />
  );

  const fhLeft = useMemo(() => new THREE.TubeGeometry(fHole(-1), 24, 0.0017, 6, false), []);
  const fhRight = useMemo(() => new THREE.TubeGeometry(fHole(1), 24, 0.0017, 6, false), []);

  const fbAngle = -Math.atan2(0.0245 - 0.0195, NUT_Y - FINGERBOARD_END_Y);

  return (
    <group>
      {/* Body (top + ribs + back) */}
      <mesh geometry={body} castShadow receiveShadow>
        {varnish}
      </mesh>
      {/* Purfling line */}
      <lineLoop geometry={purfling}>
        <lineBasicMaterial color="#1d0b03" transparent opacity={0.7} />
      </lineLoop>
      {/* f-holes */}
      {[fhLeft, fhRight].map((g, i) => (
        <mesh key={i} geometry={g} position={[0, 0, 0.001]} scale={[1, 1, 0.25]}>
          <meshStandardMaterial color="#0b0502" roughness={0.9} />
        </mesh>
      ))}
      {/* Neck */}
      <RoundedBox args={[0.022, NUT_Y - BODY_TOP_Y + 0.02, 0.02]} radius={0.007} smoothness={4} position={[0, (NUT_Y + BODY_TOP_Y) / 2 - 0.005, 0.005]}>
        <meshPhysicalMaterial map={woodBack ?? undefined} color="#c77a45" roughness={0.4} clearcoat={0.6} />
      </RoundedBox>
      {/* Heel */}
      <mesh position={[0, BODY_TOP_Y + 0.002, -0.012]} scale={[0.012, 0.012, 0.02]}>
        <sphereGeometry args={[1, 16, 12]} />
        <meshPhysicalMaterial color="#8a3a12" roughness={0.35} clearcoat={1} />
      </mesh>
      {/* Fingerboard (ebony) */}
      <group position={[0, FINGERBOARD_END_Y, 0.0245]} rotation={[fbAngle, 0, 0]}>
        <mesh geometry={fingerboard} castShadow>
          <meshStandardMaterial color="#141110" roughness={0.45} metalness={0.05} />
        </mesh>
      </group>
      {/* Nut */}
      <mesh position={[0, NUT_Y + 0.0015, 0.0185]}>
        <boxGeometry args={[0.024, 0.004, 0.006]} />
        <meshStandardMaterial color="#e9e1cf" roughness={0.5} />
      </mesh>
      {/* Pegbox */}
      <group position={[0, NUT_Y + 0.004, 0.004]} rotation={[-0.32, 0, 0]}>
        <RoundedBox args={[0.022, 0.078, 0.024]} radius={0.004} position={[0, 0.039, 0]}>
          <meshPhysicalMaterial color="#9c4a1b" roughness={0.35} clearcoat={1} />
        </RoundedBox>
        <mesh position={[0, 0.039, 0.011]}>
          <boxGeometry args={[0.012, 0.064, 0.006]} />
          <meshStandardMaterial color="#1a0a04" />
        </mesh>
        {/* Pegs */}
        {[0.012, 0.028, 0.046, 0.062].map((y, i) => {
          const side = i % 2 === 0 ? -1 : 1;
          return (
            <group key={i} position={[0, y, 0]}>
              <mesh rotation={[0, 0, Math.PI / 2]} position={[side * 0.014, 0, 0]}>
                <cylinderGeometry args={[0.0028, 0.0034, 0.03, 12]} />
                <meshStandardMaterial color="#120f0d" roughness={0.4} />
              </mesh>
              <mesh position={[side * 0.032, 0, 0]} scale={[0.004, 0.011, 0.009]}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshStandardMaterial color="#120f0d" roughness={0.35} />
              </mesh>
            </group>
          );
        })}
        {/* Scroll */}
        <group position={[0, 0.092, -0.004]} rotation={[0, Math.PI / 2, 0]}>
          <mesh>
            <torusGeometry args={[0.012, 0.0065, 14, 32]} />
            <meshPhysicalMaterial color="#9c4a1b" roughness={0.35} clearcoat={1} />
          </mesh>
          <mesh>
            <torusGeometry args={[0.005, 0.0045, 12, 24]} />
            <meshPhysicalMaterial color="#8a3d14" roughness={0.35} clearcoat={1} />
          </mesh>
          <mesh scale={[1, 1, 0.9]}>
            <sphereGeometry args={[0.006, 16, 12]} />
            <meshPhysicalMaterial color="#9c4a1b" roughness={0.35} clearcoat={1} />
          </mesh>
        </group>
      </group>
      {/* Bridge (maple) */}
      <mesh geometry={bridge} position={[0, 0, -0.0005]}>
        <meshStandardMaterial color="#e8cf98" roughness={0.7} />
      </mesh>
      {/* Tailpiece + saddle + end button */}
      <mesh geometry={tail} position={[0, -0.05, 0.011]} rotation={[0.07, 0, 0]}>
        <meshStandardMaterial color="#141110" roughness={0.4} />
      </mesh>
      <mesh position={[0, BODY_BOTTOM_Y - 0.004, -0.012]} rotation={[0, 0, 0]}>
        <cylinderGeometry args={[0.004, 0.004, 0.01, 12]} />
        <meshStandardMaterial color="#141110" />
      </mesh>
      {/* Chinrest (bass side) */}
      <mesh position={[-0.038, BODY_BOTTOM_Y + 0.035, 0.012]} scale={[0.036, 0.028, 0.006]} rotation={[0, 0, 0.3]}>
        <sphereGeometry args={[1, 24, 16]} />
        <meshStandardMaterial color="#17120f" roughness={0.45} />
      </mesh>
      {/* Fine tuner on E */}
      <mesh position={[0.012, -0.062, 0.016]}>
        <cylinderGeometry args={[0.002, 0.002, 0.008, 10]} />
        <meshStandardMaterial color="#c9ccd2" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Back plate tint */}
      <mesh position={[0, 0, -0.0405]} rotation={[0, Math.PI, 0]}>
        <shapeGeometry args={[bodyShape(0.99)]} />
        <meshStandardMaterial map={woodBack ?? undefined} color="#c06a3a" roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
    </group>
  );
}
