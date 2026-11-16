import * as THREE from "three";
import { buildZoneGeoms, type SceneZone } from "@/components/three/terrain";

/**
 * Camera framing for the farm scene.
 * The camera never uses a hand-tuned distance: it is solved from the field bounding box, the lens
 * and the viewport aspect, so every parcel is inside the frame on load, on resize and on Reset View.
 */

/**
 * "panorama": low, wide, gentle sway (landing hero, overview, rotations).
 * "orbit": three-quarter view, free rotation (zones).
 * "plan": high, close to top-down, free rotation, so parcels can be compared side by side (calendar planting).
 */
export type SceneFraming = "panorama" | "orbit" | "plan";

export interface FramingSpec {
  /** Radians around Y. 0 = looking from +z towards -z. */
  azimuth: number;
  /** Radians above the horizon. */
  elevation: number;
  /** The azimuth range (+/-) the camera may visit. The fit guarantees the box stays framed over it. */
  sweep: number;
  /** >1 leaves air around the box. */
  margin: number;
  /** Vertical lens angle in degrees. A longer lens compresses depth, so a wide frame is filled more evenly. */
  fov: number;
}

export const framings: Record<SceneFraming, FramingSpec> = {
  panorama: { azimuth: 0.22, elevation: 0.38, sweep: 0.22, margin: 1.03, fov: 26 },
  orbit: { azimuth: 0.7, elevation: 0.55, sweep: Math.PI, margin: 1.1, fov: 34 },
  plan: { azimuth: 0.12, elevation: 0.98, sweep: Math.PI, margin: 1.08, fov: 30 },
};

/**
 * Bounding box of the parcels (world units) with a margin, plus room for crops and zone labels above.
 * It never depends on which overlays are visible, so toggling labels or layers cannot move the camera.
 */
export function fieldBox(zones: SceneZone[], pad = 0): THREE.Box3 {
  const geoms = buildZoneGeoms(zones);
  const box = new THREE.Box3();
  let any = false;
  for (const g of geoms) {
    for (const [x, z] of g.poly) {
      box.expandByPoint(new THREE.Vector3(x, 0, z));
      any = true;
    }
  }
  if (!any) box.set(new THREE.Vector3(-7.5, 0, -5.5), new THREE.Vector3(7.5, 0, 5.5));
  box.min.x -= 0.4 + pad;
  box.max.x += 0.4 + pad;
  box.min.z -= 0.35 + pad;
  box.max.z += 0.35 + pad;
  box.min.y = -0.2;
  box.max.y = 1.05;
  return box;
}

export interface CameraPose {
  position: THREE.Vector3;
  target: THREE.Vector3;
  /** Camera-to-target distance. */
  distance: number;
  azimuth: number;
}

const UP = new THREE.Vector3(0, 1, 0);

/**
 * Smallest distance along a view direction at which all eight box corners fall inside the frustum.
 * Closed form (no iteration): for a corner at lateral offset a and depth offset f from the target,
 * a <= (D + f) * tan(half-fov) / margin.
 */
function requiredDistance(box: THREE.Box3, dir: THREE.Vector3, tanV: number, tanH: number, margin: number) {
  const center = box.getCenter(new THREE.Vector3());
  const forward = dir.clone().negate();
  const right = new THREE.Vector3().crossVectors(forward, UP).normalize();
  const up = new THREE.Vector3().crossVectors(right, forward).normalize();
  let need = 0;
  const c = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(center);
    const depth = c.dot(forward);
    need = Math.max(need, (Math.abs(c.dot(right)) * margin) / tanH - depth, (Math.abs(c.dot(up)) * margin) / tanV - depth);
  }
  return need;
}

export function fitCamera(
  box: THREE.Box3,
  opts: { fov: number; aspect: number; framing: SceneFraming; /** Fraction of the width kept free on each side (text overlay). */ reserve?: number },
): CameraPose {
  const spec = framings[opts.framing];
  const center = box.getCenter(new THREE.Vector3());
  const tanV = Math.tan(THREE.MathUtils.degToRad(opts.fov) / 2);
  const usable = Math.max(0.3, 1 - 2 * Math.abs(opts.reserve ?? 0));
  const tanH = tanV * opts.aspect * usable;

  const samples = spec.sweep > 1 ? 16 : 9;
  let distance = 0;
  for (let i = 0; i < samples; i++) {
    const t = i / (samples - 1) - 0.5;
    const az = spec.azimuth + t * 2 * spec.sweep;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(spec.elevation), Math.sin(spec.elevation), Math.cos(az) * Math.cos(spec.elevation));
    distance = Math.max(distance, requiredDistance(box, dir, tanV, tanH, spec.margin));
  }

  const dir = new THREE.Vector3(
    Math.sin(spec.azimuth) * Math.cos(spec.elevation),
    Math.sin(spec.elevation),
    Math.cos(spec.azimuth) * Math.cos(spec.elevation),
  );
  return { position: center.clone().addScaledVector(dir, distance), target: center, distance, azimuth: spec.azimuth };
}
