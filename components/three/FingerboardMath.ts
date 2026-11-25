import * as THREE from "three";

/**
 * Violin model space (metres), shared by the procedural model and any glTF:
 *  - +Y runs from the bridge (y = 0) towards the scroll; the nut is at y = L.
 *  - +Z points out of the top plate (towards the player's face).
 *  - X runs across the strings: G at -X, E at +X (as seen from the front).
 * A glTF placed at /public/models/violin.glb is fitted into this frame by ViolinModel.
 */
export const L = 0.328; // vibrating string length, nut -> bridge
export const NUT_Y = L;
export const BRIDGE_Y = 0;
export const BODY_TOP_Y = 0.195; // upper edge of the body (neck joint)
export const BODY_BOTTOM_Y = -0.161;
export const FINGERBOARD_END_Y = NUT_Y - 0.27;
export const BOW_CONTACT_Y = 0.024; // where the bow crosses the strings

const NUT_SPACING = 0.0055;
const BRIDGE_SPACING = 0.0113;
const NUT_Z = 0.0215;
const BRIDGE_Z = 0.034;
const ARCH = [0, 0.0022, 0.0022, 0]; // inner strings sit higher on the curved bridge

export const stringNut = (i: number) => new THREE.Vector3((i - 1.5) * NUT_SPACING, NUT_Y, NUT_Z + ARCH[i] * 0.4);
export const stringBridge = (i: number) => new THREE.Vector3((i - 1.5) * BRIDGE_SPACING, BRIDGE_Y, BRIDGE_Z + ARCH[i]);

/** Distance from the nut for a note n semitones above the open string: d = L(1 - 2^(-n/12)). */
export const distanceFromNut = (n: number) => L * (1 - Math.pow(2, -n / 12));

/** World point on string i at distance d from the nut. */
export function pointOnString(i: number, d: number, out = new THREE.Vector3()) {
  return out.copy(stringNut(i)).lerp(stringBridge(i), d / L);
}

/**
 * Finger dots sit slightly behind the fret position (towards the nut), where
 * a fingertip actually presses, and just above the string.
 */
export function dotPosition(stringIndex: number, semitones: number, out = new THREE.Vector3()) {
  const d = Math.max(0.004, distanceFromNut(semitones) - 0.004);
  pointOnString(stringIndex, d, out);
  out.z += 0.0035;
  return out;
}

/** Point on string i where the bow plays. */
export const bowContact = (i: number, out = new THREE.Vector3()) => pointOnString(i, L - BOW_CONTACT_Y, out);

/**
 * Bow tilt (rotation about the string axis) so the hair touches only one string.
 * Negative tilts lift the bow on the E side (playing G), positive on the G side.
 */
export const STRING_TILT = [-0.27, -0.09, 0.09, 0.27];
