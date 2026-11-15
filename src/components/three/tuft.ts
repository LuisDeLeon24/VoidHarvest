import * as THREE from "three";
import { rng } from "@/components/three/terrain";

/**
 * One tuft of curved, tapering grass / crop blades as a single merged geometry.
 * Meant to be drawn with an InstancedMesh: one instance per plant, hundreds of plants, one draw call.
 * Vertex colours darken the base and lighten the tip so plants read as soft volumes without textures.
 */
export function createTuftGeometry(blades = 5, height = 0.2, seed = 7) {
  const r = rng(seed);
  const pos: number[] = [];
  const col: number[] = [];
  const nor: number[] = [];
  const idx: number[] = [];

  // [height fraction, width fraction]
  const levels: Array<[number, number]> = [
    [0, 1],
    [0.35, 0.82],
    [0.7, 0.5],
    [1, 0],
  ];

  for (let b = 0; b < blades; b++) {
    const yaw = r() * Math.PI * 2;
    const dx = Math.cos(yaw);
    const dz = Math.sin(yaw);
    const px = (r() - 0.5) * 0.06;
    const pz = (r() - 0.5) * 0.06;
    const bh = height * (0.65 + r() * 0.55);
    const bw = 0.017 + r() * 0.009;
    const leanYaw = r() * Math.PI * 2;
    const lean = 0.03 + r() * 0.11;
    const base = pos.length / 3;

    levels.forEach(([h, w], li) => {
      const y = h * bh;
      const off = lean * h * h;
      const cx = px + Math.cos(leanYaw) * off;
      const cz = pz + Math.sin(leanYaw) * off;
      const shade = 0.58 + 0.6 * h;
      if (li === levels.length - 1) {
        pos.push(cx, y, cz);
        col.push(shade, shade, shade);
        nor.push(0, 1, 0);
      } else {
        const half = bw * w;
        pos.push(cx - dx * half, y, cz - dz * half, cx + dx * half, y, cz + dz * half);
        col.push(shade, shade, shade, shade, shade, shade);
        nor.push(0, 1, 0, 0, 1, 0);
      }
    });

    for (let k = 0; k < 2; k++) {
      const a = base + k * 2;
      idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
    idx.push(base + 4, base + 5, base + 6);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}
