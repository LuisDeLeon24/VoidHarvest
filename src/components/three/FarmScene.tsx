import { Billboard, Line, Text } from "@react-three/drei";
import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { buildGrid } from "@/components/three/heightfield";
import { OVERLAY, createLayerTexture, type LayerMode } from "@/components/three/layerModes";
import {
  FURROW_LAMBDA,
  baseHeight,
  buildZoneGeoms,
  cropDry,
  cropLush,
  coverage,
  lerpRGB,
  outline,
  rng,
  smoothstep,
  soilDry,
  soilMoist,
  surfaceY,
  zoneAt,
  type RGB,
  type SceneZone,
  type ZoneGeom,
} from "@/components/three/terrain";
import type { CropLook } from "@/types/farm-twin";
import { createTuftGeometry } from "@/components/three/tuft";
import { useTerrainSurface } from "@/components/three/useTerrainTextures";

/**
 * Realistic, schematic farm: CC0 PBR soil + grass, displaced rolling ground, furrowed irregular
 * parcels, instanced crop tufts and field-margin grass. Everything derives from the same zone
 * polygons the data layer provides, so it is illustrative geometry, not a survey.
 */

export interface FarmSceneProps {
  zones: SceneZone[];
  /** 0-1 stress per zone. */
  stress: number[];
  showPoints: boolean;
  /** Tint soil and crops by stress. */
  showStress: boolean;
  showLabels: boolean;
  selectedZone: number | null;
  selectedPoint: { zone: number; point: number } | null;
  onSelectZone?: (zone: number | null) => void;
  onSelectPoint?: (zone: number, point: number) => void;
  labels?: string[];
  /** Conceptual NASA layer draped over the farm (demo visualisation, not retrieved data). */
  layerMode?: LayerMode | null;
  /** Per-zone crop look from the demo rotation playback. Absent = default crops tinted by stress. */
  cropLook?: CropLook[];
}

/** Wide enough that the horizon of a panoramic frame is fog, never the edge of the mesh. */
const GROUND = { w: 72, d: 46, nx: 240, nz: 152 };
const SOIL = { w: 15.8, d: 11.8, nx: 316, nz: 236 };
const HARVEST = "#d9780f";

/* --------------------------------- ground -------------------------------- */

function Ground() {
  const maps = useTerrainSurface("leafy_grass", [23, 14.5]);
  const data = useMemo(() => {
    const g = buildGrid(GROUND.w, GROUND.d, GROUND.nx, GROUND.nz, baseHeight);
    // Patchy tint breaks up tile repetition (multiplies the grass diffuse map).
    const colors = new Float32Array(g.vertexCount * 3);
    for (let k = 0; k < g.vertexCount; k++) {
      const x = g.positions[k * 3];
      const z = g.positions[k * 3 + 2];
      const n = 0.5 + 0.5 * Math.sin(x * 0.7 + Math.sin(z * 0.9) * 1.6) * Math.cos(z * 0.55 - x * 0.2);
      const dry = 0.15 * n;
      colors[k * 3] = 0.66 + dry + 0.05 * n;
      colors[k * 3 + 1] = 0.92 + 0.05 * n;
      colors[k * 3 + 2] = 0.62;
    }
    return { ...g, colors };
  }, []);

  return (
    <mesh receiveShadow raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-normal" args={[data.normals, 3]} />
        <bufferAttribute attach="attributes-uv" args={[data.uvs, 2]} />
        <bufferAttribute attach="attributes-color" args={[data.colors, 3]} />
        <bufferAttribute attach="index" args={[data.index, 1]} />
      </bufferGeometry>
      <meshStandardMaterial {...maps} vertexColors roughness={1} normalScale={[0.9, 0.9]} />
    </mesh>
  );
}

/* ------------------------------ cultivated soil --------------------------- */

function useParcelMask(geoms: ZoneGeom[]) {
  const mask = useMemo(() => {
    const W = 640;
    const H = 480;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;
    const img = ctx.createImageData(W, H);
    for (let py = 0; py < H; py++) {
      for (let px = 0; px < W; px++) {
        const x = ((px + 0.5) / W - 0.5) * SOIL.w;
        const z = ((py + 0.5) / H - 0.5) * SOIL.d;
        let c = 0;
        for (const g of geoms) c = Math.max(c, coverage(g, x, z));
        const v = Math.round(c * 255);
        const o = (py * W + px) * 4;
        img.data[o] = v;
        img.data[o + 1] = v;
        img.data[o + 2] = v;
        img.data[o + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.NoColorSpace;
    return t;
  }, [geoms]);
  useEffect(() => () => mask.dispose(), [mask]);
  return mask;
}

function Soil({
  geoms,
  stress,
  showStress,
  selectedZone,
  hoveredZone,
}: {
  geoms: ZoneGeom[];
  stress: number[];
  showStress: boolean;
  selectedZone: number | null;
  hoveredZone: number | null;
}) {
  const maps = useTerrainSurface("brown_mud", [5.5, 4.2]);
  const mask = useParcelMask(geoms);
  const invalidate = useThree((s) => s.invalidate);
  const colorRef = useRef<THREE.BufferAttribute>(null);

  const data = useMemo(() => {
    const g = buildGrid(SOIL.w, SOIL.d, SOIL.nx, SOIL.nz, (x, z) => surfaceY(geoms, x, z));
    const Z = geoms.length;
    const cov = new Float32Array(g.vertexCount * Z);
    for (let k = 0; k < g.vertexCount; k++) {
      const x = g.positions[k * 3];
      const z = g.positions[k * 3 + 2];
      for (let i = 0; i < Z; i++) cov[k * Z + i] = coverage(geoms[i], x, z);
    }
    return { ...g, cov, colors: new Float32Array(g.vertexCount * 3).fill(1) };
  }, [geoms]);

  useLayoutEffect(() => {
    const attr = colorRef.current;
    if (!attr) return;
    const arr = attr.array as Float32Array;
    const Z = geoms.length;
    const tints = geoms.map((_, i) => {
      const s = showStress ? (stress[i] ?? 0.4) : 0.35;
      const t = lerpRGB(soilMoist, soilDry, Math.min(1, s * 1.1));
      const lift = (i === selectedZone ? 0.14 : 0) + (i === hoveredZone ? 0.07 : 0);
      return t.map((v) => v * (1 + lift));
    });
    for (let k = 0; k < data.vertexCount; k++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let tot = 0;
      for (let i = 0; i < Z; i++) {
        const c = data.cov[k * Z + i];
        if (c <= 0) continue;
        r += c * tints[i][0];
        g += c * tints[i][1];
        b += c * tints[i][2];
        tot += c;
      }
      arr[k * 3] = tot > 0 ? r / tot : 1;
      arr[k * 3 + 1] = tot > 0 ? g / tot : 1;
      arr[k * 3 + 2] = tot > 0 ? b / tot : 1;
    }
    attr.needsUpdate = true;
    invalidate();
  }, [data, geoms, stress, showStress, selectedZone, hoveredZone, invalidate]);

  return (
    <mesh receiveShadow raycast={() => null} renderOrder={1}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-normal" args={[data.normals, 3]} />
        <bufferAttribute attach="attributes-uv" args={[data.uvs, 2]} />
        <bufferAttribute ref={colorRef} attach="attributes-color" args={[data.colors, 3]} />
        <bufferAttribute attach="index" args={[data.index, 1]} />
      </bufferGeometry>
      <meshStandardMaterial
        {...maps}
        vertexColors
        transparent
        alphaMap={mask}
        roughness={1}
        normalScale={[1.25, 1.25]}
      />
    </mesh>
  );
}

/* ------------------------------- vegetation ------------------------------- */

interface Plant {
  x: number;
  y: number;
  z: number;
  zone: number;
  s: number;
  yaw: number;
  v: number;
}

/** Crop tufts sit on the furrow ridges, row by row, clipped to each irregular parcel. */
function useCrops(geoms: ZoneGeom[]) {
  return useMemo(() => {
    const r = rng(11);
    const out: Plant[] = [];
    const step = 0.17;
    geoms.forEach((g, zi) => {
      const c = Math.cos(g.angle);
      const s = Math.sin(g.angle);
      let minA = Infinity;
      let maxA = -Infinity;
      let minB = Infinity;
      let maxB = -Infinity;
      for (const p of g.poly) {
        const a = p[0] * c + p[1] * s;
        const b = -p[0] * s + p[1] * c;
        minA = Math.min(minA, a);
        maxA = Math.max(maxA, a);
        minB = Math.min(minB, b);
        maxB = Math.max(maxB, b);
      }
      for (let a = minA; a <= maxA; a += step) {
        const curve = 0.06 * Math.sin(a * 0.55 + g.angle * 9);
        const k0 = Math.floor((minB - 0.3) / FURROW_LAMBDA);
        const k1 = Math.ceil((maxB + 0.3) / FURROW_LAMBDA);
        for (let k = k0; k <= k1; k++) {
          const across = FURROW_LAMBDA * (k + 0.25) - curve;
          const along = a + (r() - 0.5) * 0.06;
          const x = along * c - across * s;
          const z = along * s + across * c;
          if (zoneAt(geoms, x, z) !== zi || coverage(g, x, z) < 0.93) continue;
          out.push({ x, y: surfaceY(geoms, x, z) - 0.004, z, zone: zi, s: 0.82 + r() * 0.4, yaw: r() * Math.PI * 2, v: r() });
        }
      }
    });
    return out;
  }, [geoms]);
}

/** Leaf palettes for the playback hues: maize green, cool cover-crop green, yellow-green bean. */
const HUE_LUSH: RGB[] = [cropLush, [0.2, 0.48, 0.27], [0.4, 0.55, 0.16]];

function Crops({
  geoms,
  stress,
  showStress,
  look,
}: {
  geoms: ZoneGeom[];
  stress: number[];
  showStress: boolean;
  /** Per-zone playback look. Absent = plants are tinted by stress only (the original behaviour). */
  look?: CropLook[];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const plants = useCrops(geoms);
  const tuft = useMemo(() => createTuftGeometry(5, 0.14, 7), []);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => () => tuft.dispose(), [tuft]);

  useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    plants.forEach((p, i) => {
      const st = showStress ? (stress[p.zone] ?? 0.4) : 0.3;
      const lk = look?.[p.zone];
      q.setFromAxisAngle(up, p.yaw);
      let c: RGB;
      if (lk) {
        // Playback: each plant has a fixed random rank `v`, so growing the cover adds plants without reshuffling them.
        const shown = p.v <= lk.cover;
        const h = lk.height * (0.9 + 0.2 * p.v);
        const w = 0.5 + 0.3 * Math.min(1.2, lk.height);
        if (shown) sc.set(p.s * w, p.s * h, p.s * w);
        else sc.set(0, 0, 0);
        c = lerpRGB(HUE_LUSH[lk.hue], cropDry, Math.min(1, lk.maturity));
      } else {
        sc.set(p.s * 0.8, p.s * (1 - 0.4 * st), p.s * 0.8);
        c = lerpRGB(cropLush, cropDry, Math.min(1, st * 1.15));
      }
      pos.set(p.x, p.y, p.z);
      m.compose(pos, q, sc);
      mesh.setMatrixAt(i, m);
      const k = 0.86 + p.v * 0.28;
      col.setRGB(c[0] * k, c[1] * k, c[2] * k);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [plants, stress, showStress, look, invalidate]);

  return (
    <instancedMesh key={plants.length} ref={ref} args={[tuft, undefined, plants.length]} castShadow receiveShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.85} />
    </instancedMesh>
  );
}

/** Tall grass and a few stones around the field edges ground the parcels in a landscape. */
function Margins({ geoms }: { geoms: ZoneGeom[] }) {
  const grassRef = useRef<THREE.InstancedMesh>(null);
  const rockRef = useRef<THREE.InstancedMesh>(null);
  const tuft = useMemo(() => createTuftGeometry(6, 0.26, 21), []);
  const invalidate = useThree((s) => s.invalidate);

  const { grass, rocks } = useMemo(() => {
    const r = rng(5);
    const free = (x: number, z: number) => geoms.every((g) => coverage(g, x, z) < 0.04);
    const grass: Plant[] = [];
    let tries = 0;
    while (grass.length < 4200 && tries < 40000) {
      tries++;
      const x = (r() - 0.5) * 32;
      const z = (r() - 0.5) * 25;
      const edge = Math.hypot(x / 16, z / 12.5);
      // Dense around the parcels, thinning into open meadow so no oval ring of tufts is visible.
      if (edge > 1 || r() > 1 - smoothstep(0.4, 1, edge) || !free(x, z)) continue;
      grass.push({ x, y: baseHeight(x, z) - 0.006, z, zone: -1, s: 0.7 + r() * 0.9, yaw: r() * Math.PI * 2, v: r() });
    }
    const rocks: Plant[] = [];
    tries = 0;
    while (rocks.length < 34 && tries < 4000) {
      tries++;
      const x = (r() - 0.5) * 20;
      const z = (r() - 0.5) * 15;
      if (Math.hypot(x / 9.6, z / 7.4) > 1 || !free(x, z)) continue;
      rocks.push({ x, y: baseHeight(x, z), z, zone: -1, s: 0.05 + r() * r() * 0.16, yaw: r() * Math.PI * 2, v: r() });
    }
    return { grass, rocks };
  }, [geoms]);

  useEffect(() => () => tuft.dispose(), [tuft]);

  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const sc = new THREE.Vector3();
    const pos = new THREE.Vector3();
    const col = new THREE.Color();
    const up = new THREE.Vector3(0, 1, 0);
    const gm = grassRef.current;
    if (gm) {
      grass.forEach((p, i) => {
        q.setFromAxisAngle(up, p.yaw);
        sc.set(p.s, p.s * (0.8 + p.v * 0.5), p.s);
        pos.set(p.x, p.y, p.z);
        m.compose(pos, q, sc);
        gm.setMatrixAt(i, m);
        const t = p.v;
        col.setRGB(0.24 + 0.2 * t, 0.36 + 0.08 * t, 0.1 + 0.05 * t);
        gm.setColorAt(i, col);
      });
      gm.instanceMatrix.needsUpdate = true;
      if (gm.instanceColor) gm.instanceColor.needsUpdate = true;
    }
    const rm = rockRef.current;
    if (rm) {
      rocks.forEach((p, i) => {
        q.setFromEuler(new THREE.Euler(p.v * 2, p.yaw, p.v * 3));
        sc.set(p.s * 1.4, p.s * 0.8, p.s);
        pos.set(p.x, p.y + p.s * 0.3, p.z);
        m.compose(pos, q, sc);
        rm.setMatrixAt(i, m);
        const g = 0.32 + p.v * 0.18;
        col.setRGB(g, g * 0.94, g * 0.82);
        rm.setColorAt(i, col);
      });
      rm.instanceMatrix.needsUpdate = true;
      if (rm.instanceColor) rm.instanceColor.needsUpdate = true;
    }
    invalidate();
  }, [grass, rocks, invalidate]);

  return (
    <>
      <instancedMesh key={`g${grass.length}`} ref={grassRef} args={[tuft, undefined, grass.length]} receiveShadow frustumCulled={false}>
        <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.9} />
      </instancedMesh>
      <instancedMesh key={`r${rocks.length}`} ref={rockRef} args={[undefined, undefined, rocks.length]} castShadow receiveShadow>
        <dodecahedronGeometry args={[1, 1]} />
        <meshStandardMaterial roughness={1} flatShading />
      </instancedMesh>
    </>
  );
}

/* ----------------------------- interaction bits --------------------------- */

function Markers({
  geoms,
  selectedPoint,
  onSelectPoint,
}: {
  geoms: ZoneGeom[];
  selectedPoint: { zone: number; point: number } | null;
  onSelectPoint?: (zone: number, point: number) => void;
}) {
  return (
    <group>
      {geoms.flatMap((g, zi) =>
        g.points.map(([x, z], pi) => {
          const y = surfaceY(geoms, x, z);
          const sel = selectedPoint?.zone === zi && selectedPoint.point === pi;
          return (
            <group
              key={`${zi}-${pi}`}
              position={[x, y, z]}
              onClick={(e: ThreeEvent<MouseEvent>) => {
                e.stopPropagation();
                onSelectPoint?.(zi, pi);
              }}
            >
              <mesh position={[0, 0.2, 0]} castShadow>
                <cylinderGeometry args={[0.012, 0.012, 0.4, 8]} />
                <meshStandardMaterial color="#2a2720" roughness={0.6} />
              </mesh>
              <mesh position={[0, 0.42, 0]} castShadow>
                <sphereGeometry args={[sel ? 0.085 : 0.06, 16, 16]} />
                <meshStandardMaterial color={sel ? "#ffb347" : HARVEST} emissive={HARVEST} emissiveIntensity={sel ? 0.55 : 0.18} roughness={0.5} />
              </mesh>
              {sel && (
                <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                  <ringGeometry args={[0.13, 0.17, 32]} />
                  <meshBasicMaterial color={HARVEST} side={THREE.DoubleSide} />
                </mesh>
              )}
              <mesh position={[0, 0.3, 0]}>
                <sphereGeometry args={[0.16, 8, 8]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} />
              </mesh>
            </group>
          );
        }),
      )}
    </group>
  );
}

function Selection({ geoms, zone }: { geoms: ZoneGeom[]; zone: number | null }) {
  const points = useMemo(() => {
    if (zone === null || !geoms[zone]) return null;
    const ring = outline(geoms[zone]);
    const pts = ring.map(([x, z]) => new THREE.Vector3(x, surfaceY(geoms, x, z) + 0.07, z));
    pts.push(pts[0].clone());
    return pts;
  }, [geoms, zone]);
  if (!points) return null;
  return <Line points={points} color={HARVEST} lineWidth={3} />;
}

/* ------------------------------ layer overlays ----------------------------- */

/** A conceptual layer draped on the terrain. Fades in when mounted; keyed by mode so a switch cross-fades. */
function LayerOverlay({ mode, geoms, stress, cover }: { mode: LayerMode; geoms: ZoneGeom[]; stress: number[]; cover?: number[] }) {
  const texture = useMemo(() => createLayerTexture(mode, geoms, stress, cover), [mode, geoms, stress, cover]);
  const grid = useMemo(() => buildGrid(OVERLAY.w, OVERLAY.d, 110, 85, (x, z) => baseHeight(x, z) + 0.3), []);
  const matRef = useRef<THREE.MeshBasicMaterial>(null);
  const fade = useRef(0);
  const invalidate = useThree((s) => s.invalidate);

  useEffect(() => () => texture.dispose(), [texture]);

  useFrame((_, dt) => {
    const m = matRef.current;
    if (!m || fade.current >= 1) return;
    fade.current = Math.min(1, fade.current + dt * 2.4);
    m.opacity = fade.current;
    invalidate();
  });

  return (
    <mesh renderOrder={4} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[grid.positions, 3]} />
        <bufferAttribute attach="attributes-uv" args={[grid.uvs, 2]} />
        <bufferAttribute attach="index" args={[grid.index, 1]} />
      </bufferGeometry>
      <meshBasicMaterial ref={matRef} map={texture} transparent opacity={0} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Streaks falling through the rain layer. Static when the scene is not animating. */
function RainStreaks() {
  const lines = useRef<THREE.LineSegments>(null);
  const frameloop = useThree((s) => s.frameloop);
  const data = useMemo(() => {
    const r = rng(77);
    const n = 320;
    const pos = new Float32Array(n * 6);
    const speed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (r() - 0.5) * 12 - 1.5;
      const z = (r() - 0.5) * 9 - 1;
      const y = 0.4 + r() * 4.6;
      pos.set([x, y, z, x - 0.04, y + 0.34, z], i * 6);
      speed[i] = 2.2 + r() * 1.6;
    }
    return { pos, speed, n };
  }, []);

  useFrame((_, dt) => {
    const g = lines.current?.geometry;
    if (!g || frameloop !== "always") return;
    const a = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < data.n; i++) {
      let y = a.getY(i * 2) - data.speed[i] * dt;
      if (y < 0.2) y += 4.8;
      a.setY(i * 2, y);
      a.setY(i * 2 + 1, y + 0.34);
    }
    a.needsUpdate = true;
  });

  return (
    <lineSegments ref={lines} frustumCulled={false} raycast={() => null}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.pos, 3]} />
      </bufferGeometry>
      <lineBasicMaterial color="#5b6fd6" transparent opacity={0.6} depthWrite={false} />
    </lineSegments>
  );
}

/** A low sun with a soft halo, for the sunlight and temperature layer. */
function SunOrb() {
  return (
    <group position={[-6.2, 5.2, -7]} raycast={() => null}>
      <mesh raycast={() => null}>
        <sphereGeometry args={[0.55, 24, 24]} />
        <meshBasicMaterial color="#ffb347" fog={false} toneMapped={false} />
      </mesh>
      <mesh raycast={() => null}>
        <sphereGeometry args={[1.1, 24, 24]} />
        <meshBasicMaterial color="#ffd48a" transparent opacity={0.28} fog={false} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

/* --------------------------------- scene ---------------------------------- */

export function FarmScene({
  zones,
  stress,
  showPoints,
  showStress,
  showLabels,
  selectedZone,
  selectedPoint,
  onSelectZone,
  onSelectPoint,
  labels,
  layerMode = null,
  cropLook,
}: FarmSceneProps) {
  const geoms = useMemo(() => buildZoneGeoms(zones), [zones]);
  // Content-keyed so a re-render with equal values never repaints the overlay texture.
  const coverKey = cropLook ? cropLook.map((l) => l.cover.toFixed(2)).join(",") : "";
  const cover = useMemo(() => (coverKey ? coverKey.split(",").map(Number) : undefined), [coverKey]);
  const [hovered, setHovered] = useState<number | null>(null);

  // Coarse, invisible copy of the terrain used only for picking (cheap to raycast).
  const pick = useMemo(() => buildGrid(16, 12, 64, 48, (x, z) => baseHeight(x, z) + 0.04), []);

  function handleMove(e: ThreeEvent<PointerEvent>) {
    const idx = zoneAt(geoms, e.point.x, e.point.z);
    const next = idx >= 0 ? idx : null;
    setHovered((h) => (h === next ? h : next));
    (e.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", next !== null ? "pointer" : "grab");
  }

  function handleOut(e: ThreeEvent<PointerEvent>) {
    setHovered(null);
    (e.nativeEvent.target as HTMLElement | null)?.style.setProperty("cursor", "grab");
  }

  function handleClick(e: ThreeEvent<MouseEvent>) {
    const idx = zoneAt(geoms, e.point.x, e.point.z);
    onSelectZone?.(idx >= 0 ? idx : null);
  }

  return (
    <group>
      <Ground />
      <Soil geoms={geoms} stress={stress} showStress={showStress} selectedZone={selectedZone} hoveredZone={hovered} />
      <Crops geoms={geoms} stress={stress} showStress={showStress} look={cropLook} />
      <Margins geoms={geoms} />
      {layerMode && <LayerOverlay key={layerMode} mode={layerMode} geoms={geoms} stress={stress} cover={cover} />}
      {layerMode === "gpm" && <RainStreaks />}
      {layerMode === "power" && <SunOrb />}
      <Selection geoms={geoms} zone={selectedZone} />
      {showPoints && <Markers geoms={geoms} selectedPoint={selectedPoint} onSelectPoint={onSelectPoint} />}

      {/* In-canvas labels (Billboard+Text). Avoid drei <Html> portals — they create
          React DOM roots that can sync-unmount during R3F/React 19 render and crash /app/zones. */}
      {showLabels &&
        geoms.map((g, i) => {
          const active = i === selectedZone;
          return (
            <Billboard
              key={i}
              position={[g.centroid[0], surfaceY(geoms, g.centroid[0], g.centroid[1]) + 0.75, g.centroid[1]]}
              follow
            >
              <Text
                fontSize={0.32}
                letterSpacing={0.02}
                color={active ? "#f8f5ec" : "#1f1d18"}
                outlineWidth={0.018}
                outlineColor={active ? "#1f1d18" : "#f2eddd"}
                anchorX="center"
                anchorY="middle"
                textAlign="center"
                depthOffset={-2}
              >
                {labels?.[i] ?? `Zone ${i + 1}`}
              </Text>
            </Billboard>
          );
        })}

      <mesh onPointerMove={handleMove} onPointerOut={handleOut} onClick={handleClick}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[pick.positions, 3]} />
          <bufferAttribute attach="index" args={[pick.index, 1]} />
        </bufferGeometry>
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
