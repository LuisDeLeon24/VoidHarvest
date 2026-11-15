import { Billboard, ContactShadows, Text } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildSolid } from "@/components/three/heightfield";
import { FURROW_LAMBDA, cropLush, lerpRGB, rng } from "@/components/three/terrain";
import { createTuftGeometry } from "@/components/three/tuft";
import { useTerrainSurface } from "@/components/three/useTerrainTextures";

/**
 * Soil cutaway: a furrowed, textured topsoil block over two subsoil strata, with crop tufts and
 * the two probe depths. A schematic diagram, never a real soil profile.
 */

const W = 4;
const D = 3;
const TOP = 0.54;
const ROW = FURROW_LAMBDA * 1.15;

function topY(x: number, z: number) {
  const ridge = 0.034 * Math.sin((2 * Math.PI * z) / ROW);
  const swell = 0.025 * Math.sin(x * 1.3 + 0.4) + 0.012 * Math.sin(x * 3.1 + z * 2.2);
  return TOP + ridge + swell;
}

function Topsoil() {
  const maps = useTerrainSurface("brown_mud", [3, 2.2]);
  const data = useMemo(() => buildSolid(W, D, 170, 130, topY, 0), []);
  return (
    <mesh castShadow receiveShadow>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[data.positions, 3]} />
        <bufferAttribute attach="attributes-normal" args={[data.normals, 3]} />
        <bufferAttribute attach="attributes-uv" args={[data.uvs, 2]} />
        <bufferAttribute attach="index" args={[data.index, 1]} />
      </bufferGeometry>
      <meshStandardMaterial {...maps} color="#8f7a64" roughness={1} normalScale={[1.3, 1.3]} side={THREE.DoubleSide} />
    </mesh>
  );
}

function Strata() {
  const maps = useTerrainSurface("brown_mud", [1.6, 1.1]);
  const layers = [
    { y: -0.45, h: 0.9, color: "#b2906c" },
    { y: -1.35, h: 0.9, color: "#d3b890" },
  ];
  return (
    <>
      {layers.map((l) => (
        <mesh key={l.y} position={[0, l.y, 0]} receiveShadow>
          <boxGeometry args={[W, l.h, D]} />
          <meshStandardMaterial {...maps} color={l.color} roughness={1} normalScale={[0.8, 0.8]} />
        </mesh>
      ))}
    </>
  );
}

function Seedlings() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tuft = useMemo(() => createTuftGeometry(5, 0.2, 13), []);
  const invalidate = useThree((s) => s.invalidate);
  const plants = useMemo(() => {
    const r = rng(3);
    const out: Array<{ x: number; y: number; z: number; s: number; yaw: number; v: number }> = [];
    for (let k = -6; k <= 5; k++) {
      const z = ROW * (k + 0.25);
      if (Math.abs(z) > D / 2 - 0.12) continue;
      for (let x = -W / 2 + 0.16; x <= W / 2 - 0.16; x += 0.17) {
        const xx = x + (r() - 0.5) * 0.05;
        out.push({ x: xx, y: topY(xx, z) - 0.004, z, s: 1.5 + r() * 0.5, yaw: r() * Math.PI * 2, v: r() });
      }
    }
    return out;
  }, []);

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
      q.setFromAxisAngle(up, p.yaw);
      sc.set(p.s, p.s, p.s);
      pos.set(p.x, p.y, p.z);
      m.compose(pos, q, sc);
      mesh.setMatrixAt(i, m);
      const c = lerpRGB(cropLush, [0.3, 0.5, 0.16], p.v * 0.5);
      col.setRGB(c[0], c[1], c[2]);
      mesh.setColorAt(i, col);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    invalidate();
  }, [plants, invalidate]);

  return (
    <instancedMesh ref={ref} args={[tuft, undefined, plants.length]} castShadow frustumCulled={false}>
      <meshStandardMaterial vertexColors side={THREE.DoubleSide} roughness={0.85} />
    </instancedMesh>
  );
}

/**
 * Large in-canvas label next to a probe. Billboard + troika Text (no drei <Html> portal): the label is part of
 * the scene, always faces the camera, and its offset is in screen space so it never overlaps the probe.
 */
function ProbeLabel({
  position,
  color,
  title,
  subtitle,
}: {
  position: [number, number, number];
  color: string;
  title: string;
  subtitle: string;
}) {
  return (
    <Billboard position={position} follow>
      <Text
        position={[0.24, 0.1, 0]}
        fontSize={0.3}
        letterSpacing={0.01}
        color={color}
        outlineWidth={0.03}
        outlineColor="#f6f1e2"
        anchorX="left"
        anchorY="middle"
        depthOffset={-2}
      >
        {title}
      </Text>
      <Text
        position={[0.24, -0.14, 0]}
        fontSize={0.17}
        maxWidth={2.6}
        lineHeight={1.2}
        color="#1f1d18"
        outlineWidth={0.022}
        outlineColor="#f6f1e2"
        anchorX="left"
        anchorY="top"
        depthOffset={-2}
      >
        {subtitle}
      </Text>
    </Billboard>
  );
}

export function SoilScene({ showProbes, showLabels = false }: { showProbes: boolean; showLabels?: boolean }) {
  return (
    <group position={[0, 0.5, 0]}>
      <Topsoil />
      <Strata />
      <Seedlings />
      {showProbes && (
        <group position={[1.05, 0, 1.52]}>
          <mesh position={[0, -0.7, 0]} castShadow>
            <cylinderGeometry args={[0.03, 0.03, 2.5, 12]} />
            <meshStandardMaterial color="#d8d2bf" roughness={0.5} metalness={0.2} />
          </mesh>
          {/* surface reading */}
          <mesh position={[0, 0.62, 0]}>
            <sphereGeometry args={[0.12, 20, 20]} />
            <meshStandardMaterial color="#5b7fe0" emissive="#5b7fe0" emissiveIntensity={0.3} roughness={0.4} />
          </mesh>
          {/* 30 cm reading */}
          <mesh position={[0, -0.9, 0]}>
            <sphereGeometry args={[0.12, 20, 20]} />
            <meshStandardMaterial color="#d9780f" emissive="#d9780f" emissiveIntensity={0.3} roughness={0.4} />
          </mesh>
          {showLabels && (
            <>
              <ProbeLabel position={[0, 0.62, 0]} color="#3556b8" title="Surface" subtitle="Satellites can read this top layer." />
              <ProbeLabel position={[0, -0.9, 0]} color="#b45f08" title="30 cm" subtitle="Where roots drink. Satellites cannot see it." />
            </>
          )}
        </group>
      )}
      <ContactShadows position={[0, -1.81, 0]} opacity={0.35} scale={9} blur={2.6} far={3.2} frames={1} />
    </group>
  );
}
