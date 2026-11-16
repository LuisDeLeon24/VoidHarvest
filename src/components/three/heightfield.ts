/** Typed-array builders for displaced terrain grids (no three import: plain data). */

export interface GridData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  index: Uint32Array;
  /** Height at every grid vertex, row-major (j * (nx + 1) + i). */
  heights: Float32Array;
  vertexCount: number;
}

/**
 * Regular grid centred on the origin in x/z, displaced in y by `fn`.
 * Normals come from the height field (central differences), so no computeVertexNormals pass is needed.
 * UV: u grows with x, v = 1 - j / nz, matching a canvas whose first row is -z.
 */
export function buildGrid(w: number, d: number, nx: number, nz: number, fn: (x: number, z: number) => number): GridData {
  const vx = nx + 1;
  const vz = nz + 1;
  const count = vx * vz;
  const positions = new Float32Array(count * 3);
  const normals = new Float32Array(count * 3);
  const uvs = new Float32Array(count * 2);
  const heights = new Float32Array(count);
  const dx = w / nx;
  const dz = d / nz;

  for (let j = 0; j < vz; j++) {
    for (let i = 0; i < vx; i++) {
      const k = j * vx + i;
      const x = (i / nx - 0.5) * w;
      const z = (j / nz - 0.5) * d;
      const y = fn(x, z);
      heights[k] = y;
      positions[k * 3] = x;
      positions[k * 3 + 1] = y;
      positions[k * 3 + 2] = z;
      uvs[k * 2] = i / nx;
      uvs[k * 2 + 1] = 1 - j / nz;
    }
  }

  for (let j = 0; j < vz; j++) {
    for (let i = 0; i < vx; i++) {
      const k = j * vx + i;
      const hl = heights[j * vx + Math.max(0, i - 1)];
      const hr = heights[j * vx + Math.min(nx, i + 1)];
      const hd = heights[Math.max(0, j - 1) * vx + i];
      const hu = heights[Math.min(nz, j + 1) * vx + i];
      const sx = (Math.min(nx, i + 1) - Math.max(0, i - 1)) * dx;
      const sz = (Math.min(nz, j + 1) - Math.max(0, j - 1)) * dz;
      const gx = (hr - hl) / sx;
      const gz = (hu - hd) / sz;
      const len = Math.hypot(gx, 1, gz);
      normals[k * 3] = -gx / len;
      normals[k * 3 + 1] = 1 / len;
      normals[k * 3 + 2] = -gz / len;
    }
  }

  const index = new Uint32Array(nx * nz * 6);
  let n = 0;
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * vx + i;
      const b = a + 1;
      const c = a + vx;
      const e = c + 1;
      index[n++] = a;
      index[n++] = c;
      index[n++] = b;
      index[n++] = b;
      index[n++] = c;
      index[n++] = e;
    }
  }

  return { positions, normals, uvs, index, heights, vertexCount: count };
}

/** A displaced top surface closed by four walls down to `bottomY`: a soil block you can orbit around. */
export function buildSolid(
  w: number,
  d: number,
  nx: number,
  nz: number,
  fn: (x: number, z: number) => number,
  bottomY: number,
) {
  const top = buildGrid(w, d, nx, nz, fn);
  const vx = nx + 1;
  const pos: number[] = Array.from(top.positions);
  const nor: number[] = Array.from(top.normals);
  const uv: number[] = Array.from(top.uvs);
  const idx: number[] = Array.from(top.index);

  const edges: Array<{ pts: Array<[number, number, number]>; n: [number, number, number] }> = [
    { pts: Array.from({ length: vx }, (_, i) => [(i / nx - 0.5) * w, top.heights[i], -d / 2] as [number, number, number]), n: [0, 0, -1] },
    { pts: Array.from({ length: vx }, (_, i) => [(i / nx - 0.5) * w, top.heights[nz * vx + i], d / 2] as [number, number, number]), n: [0, 0, 1] },
    { pts: Array.from({ length: nz + 1 }, (_, j) => [-w / 2, top.heights[j * vx], (j / nz - 0.5) * d] as [number, number, number]), n: [-1, 0, 0] },
    { pts: Array.from({ length: nz + 1 }, (_, j) => [w / 2, top.heights[j * vx + nx], (j / nz - 0.5) * d] as [number, number, number]), n: [1, 0, 0] },
  ];

  for (const e of edges) {
    const along = e.n[0] === 0 ? 0 : 2;
    for (let s = 0; s < e.pts.length - 1; s++) {
      const a = e.pts[s];
      const b = e.pts[s + 1];
      const base = pos.length / 3;
      for (const p of [a, b]) {
        const u = (p[along] + (along === 0 ? w : d) / 2) * 0.5;
        pos.push(p[0], p[1], p[2]);
        uv.push(u, p[1] * 0.5);
        nor.push(...e.n);
        pos.push(p[0], bottomY, p[2]);
        uv.push(u, bottomY * 0.5);
        nor.push(...e.n);
      }
      idx.push(base, base + 1, base + 3, base, base + 3, base + 2);
    }
  }

  return {
    positions: new Float32Array(pos),
    normals: new Float32Array(nor),
    uvs: new Float32Array(uv),
    index: new Uint32Array(idx),
    topCount: top.vertexCount,
  };
}
