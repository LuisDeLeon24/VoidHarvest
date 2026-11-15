"use client";

/**
 * Realistic-but-schematic 3D scenes (React Three Fiber).
 * Loaded only on the client via `Scene3D` (next/dynamic, ssr: false).
 * Signals `onReady` after textures are in, the camera has fitted, and one useful frame has drawn.
 */

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState, type MutableRefObject } from "react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three/examples/jsm/controls/OrbitControls.js";
import { fieldBox, fitCamera, framings, type SceneFraming } from "@/components/three/cameraFit";
import { FarmScene } from "@/components/three/FarmScene";
import type { LayerMode } from "@/components/three/layerModes";
import { SoilScene } from "@/components/three/SoilScene";
import { defaultStress, defaultZones, type SceneZone } from "@/components/three/terrain";
import type { CropLook } from "@/types/farm-twin";

export type SceneVariant = "farm" | "soil";

export type { LayerMode, SceneFraming, SceneZone };

export interface SceneCanvasProps {
  variant: SceneVariant;
  /** Allow motion: auto-rotate and continuous frames. */
  animate: boolean;
  /** Allow wheel/pinch zoom. Wheel zoom only engages after the scene is clicked, so page scroll is never hijacked. */
  allowZoom?: boolean;
  /** 0-1 stress per zone (drier = more stress). Optional. */
  zoneStress?: number[];
  /** Zone polygons on the 0-100 schematic canvas. Defaults to the five demo zones. */
  zones?: SceneZone[];
  zoneLabels?: string[];
  showPoints?: boolean;
  /** Tint soil and crops by zoneStress. */
  showStress?: boolean;
  showLabels?: boolean;
  /** Soil layers visibility in the "soil" variant. */
  showProbes?: boolean;
  selectedZone?: number | null;
  selectedPoint?: { zone: number; point: number } | null;
  onSelectZone?: (zone: number | null) => void;
  onSelectPoint?: (zone: number, point: number) => void;
  /** "panorama" = low wide frame with gentle sway; "orbit" = free three-quarter orbit. Farm only. */
  framing?: SceneFraming;
  /** Increment to re-run the camera fit (Reset View). */
  resetKey?: number;
  /** Fraction of the width reserved on the left for overlaid text: pushes the farm to the right. */
  viewShift?: number;
  /** Conceptual NASA layer drawn over the farm. */
  layerMode?: LayerMode | null;
  /** Extra world units kept in frame around the parcels (e.g. so a layer overlay is never cut off). */
  fitPadding?: number;
  /** Per-zone crop look from the demo rotation playback (farm only). */
  cropLook?: CropLook[];
  /** Fired once when textures, camera fit and a rendered frame are ready. */
  onReady?: () => void;
  /** Fired when the drei loading manager reports a hard error. */
  onLoadError?: (message: string) => void;
  /** Keep the frame loop running while the parent waits for onReady (camera fit + first frames). */
  keepRendering?: boolean;
}

/** Matches --surface-base so the scene melts into the neumorphic well around it. */
const SKY = "#f1ecdc";

function Lighting({ isFarm }: { isFarm: boolean }) {
  return (
    <>
      <hemisphereLight args={["#fff7e3", "#9a8a62", 0.45]} />
      <directionalLight
        position={[-6, 9, 7]}
        intensity={1.9}
        color="#fff1d6"
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-left={-9}
        shadow-camera-right={9}
        shadow-camera-top={9}
        shadow-camera-bottom={-9}
        shadow-camera-near={1}
        shadow-camera-far={30}
        shadow-bias={-0.0004}
        shadow-normalBias={0.025}
        shadow-radius={4}
      />
      <Environment resolution={256} frames={1} environmentIntensity={isFarm ? 0.4 : 0.6}>
        <Lightformer form="rect" intensity={2.2} color="#fff6e2" position={[0, 7, 0]} rotation-x={Math.PI / 2} scale={[16, 16, 1]} />
        <Lightformer form="rect" intensity={1.1} color="#ffe9c4" position={[-8, 3, -4]} rotation-y={Math.PI / 2} scale={[10, 5, 1]} />
        <Lightformer form="rect" intensity={0.6} color="#dfe8f5" position={[8, 2.5, 5]} rotation-y={-Math.PI / 2} scale={[10, 4, 1]} />
      </Environment>
    </>
  );
}

const SOIL_POSE = { position: new THREE.Vector3(6, 3.5, 7), target: new THREE.Vector3(0, -0.4, 0) };

function CameraRig({
  isFarm,
  box,
  framing,
  resetKey,
  viewShift,
  sway,
  fittedRef,
}: {
  isFarm: boolean;
  box: THREE.Box3;
  framing: SceneFraming;
  resetKey: number;
  viewShift: number;
  sway: boolean;
  fittedRef: MutableRefObject<boolean>;
}) {
  const get = useThree((s) => s.get);
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const hasControls = useThree((s) => s.controls !== null);
  const last = useRef({ aspect: 0, reset: -1, box: null as THREE.Box3 | null, framing: "" });
  const swayRange = useRef<{ lo: number; hi: number } | null>(null);

  useLayoutEffect(() => {
    if (size.width < 2 || size.height < 2) return;
    const { camera: baseCamera, scene, controls: baseControls } = get();
    const camera = baseCamera as THREE.PerspectiveCamera;
    const controls = baseControls as OrbitControlsImpl | null;
    const aspect = size.width / size.height;
    const prev = last.current;
    const refit =
      prev.reset !== resetKey || prev.box !== box || prev.framing !== framing || Math.abs(aspect - prev.aspect) / (prev.aspect || 1) > 0.03;

    if (isFarm && viewShift > 0) camera.setViewOffset(size.width, size.height, -viewShift * size.width, 0, size.width, size.height);
    else camera.clearViewOffset();

    if (refit) {
      last.current = { aspect, reset: resetKey, box, framing };
      let target: THREE.Vector3;
      let distance: number;
      let limits: { lo: number; hi: number } | null = null;
      if (isFarm) {
        const spec = framings[framing];
        camera.fov = spec.fov;
        const pose = fitCamera(box, { fov: spec.fov, aspect, framing, reserve: viewShift });
        camera.position.copy(pose.position);
        target = pose.target;
        distance = pose.distance;
        swayRange.current = spec.sweep < 1 ? { lo: spec.azimuth - spec.sweep, hi: spec.azimuth + spec.sweep } : null;
        limits = spec.sweep < 1 ? { lo: spec.azimuth - 0.9, hi: spec.azimuth + 0.9 } : null;
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.near = distance * 1.05;
          scene.fog.far = distance * 1.95;
        }
        camera.far = distance * 6 + 40;
      } else {
        camera.position.copy(SOIL_POSE.position);
        target = SOIL_POSE.target;
        distance = camera.position.distanceTo(target);
        swayRange.current = null;
      }
      camera.near = Math.max(0.1, distance / 80);
      camera.lookAt(target);
      if (controls) {
        controls.target.copy(target);
        controls.minDistance = isFarm ? distance * 0.45 : 5;
        controls.maxDistance = isFarm ? distance * 1.4 : 12;
        controls.minAzimuthAngle = limits ? limits.lo : -Infinity;
        controls.maxAzimuthAngle = limits ? limits.hi : Infinity;
        controls.update();
      }
      fittedRef.current = true;
    }
    camera.updateProjectionMatrix();
    invalidate();
  }, [get, hasControls, size.width, size.height, isFarm, box, framing, resetKey, viewShift, invalidate, fittedRef]);

  useFrame((state) => {
    const range = swayRange.current;
    const controls = state.controls as OrbitControlsImpl | null;
    if (!sway || !controls || !range || !controls.autoRotate) return;
    const a = controls.getAzimuthalAngle();
    if (a <= range.lo + 0.02) controls.autoRotateSpeed = -Math.abs(controls.autoRotateSpeed);
    else if (a >= range.hi - 0.02) controls.autoRotateSpeed = Math.abs(controls.autoRotateSpeed);
  });

  return null;
}

/** Mounted as a child of Suspense alongside the scene — proves textures finished and the tree resolved. */
function SceneContentReady({ readyRef }: { readyRef: MutableRefObject<boolean> }) {
  useEffect(() => {
    readyRef.current = true;
    return () => {
      readyRef.current = false;
    };
  }, [readyRef]);
  return null;
}

/**
 * Waits for: Suspense scene mounted (textures via useTexture), camera fitted, then two rendered frames.
 * Avoids drei `useProgress` — it breaks under Turbopack HMR / dynamic import of this chunk.
 */
function SceneReadyMonitor({
  fittedRef,
  contentReadyRef,
  onReady,
}: {
  fittedRef: MutableRefObject<boolean>;
  contentReadyRef: MutableRefObject<boolean>;
  onReady?: () => void;
}) {
  const reported = useRef(false);
  const framesOk = useRef(0);

  useFrame(() => {
    if (reported.current || !onReady) return;
    if (!contentReadyRef.current || !fittedRef.current) {
      framesOk.current = 0;
      return;
    }
    framesOk.current += 1;
    // Two frames after fit + content: projection applied, then a fully drawn farm.
    if (framesOk.current < 2) return;
    reported.current = true;
    onReady();
  });

  return null;
}

export default function SceneCanvas({
  variant,
  animate,
  allowZoom = true,
  zoneStress = defaultStress,
  zones = defaultZones,
  zoneLabels,
  showPoints = true,
  showStress = true,
  showLabels = false,
  showProbes = true,
  selectedZone = null,
  selectedPoint = null,
  onSelectZone,
  onSelectPoint,
  framing = "orbit",
  resetKey = 0,
  viewShift = 0,
  layerMode = null,
  fitPadding = 0,
  cropLook,
  onReady,
  onLoadError: _onLoadError,
  keepRendering = false,
}: SceneCanvasProps) {
  void _onLoadError;
  const isFarm = variant === "farm";
  const zonesKey = JSON.stringify(zones.map((z) => z.schematic));
  // Keyed on polygon content: a fresh array with the same zones must never refit (and reset the user's orbit).
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const box = useMemo(() => fieldBox(zones, fitPadding), [zonesKey, fitPadding]);
  const [wheelZoom, setWheelZoom] = useState(false);
  const fittedRef = useRef(false);
  const contentReadyRef = useRef(false);

  // New geometry identity → wait for a fresh camera fit before signalling ready again (parent may remount).
  useEffect(() => {
    fittedRef.current = false;
    contentReadyRef.current = false;
  }, [zonesKey, variant, framing, fitPadding]);

  return (
    <Canvas
      dpr={[1, 1.75]}
      frameloop={animate || keepRendering ? "always" : "demand"}
      shadows="percentage"
      camera={{ position: isFarm ? [10.6, 8.2, 12.4] : [6, 3.5, 7], fov: isFarm ? 34 : 34 }}
      gl={{ antialias: true, powerPreference: "default" }}
      onPointerDown={() => setWheelZoom(true)}
      onPointerLeave={() => setWheelZoom(false)}
      style={{ cursor: "grab" }}
    >
      <color attach="background" args={[SKY]} />
      {isFarm && <fog attach="fog" args={[SKY, 19, 38]} />}
      <CameraRig
        isFarm={isFarm}
        box={box}
        framing={framing}
        resetKey={resetKey}
        viewShift={viewShift}
        sway={animate && framing === "panorama" && selectedZone === null}
        fittedRef={fittedRef}
      />
      <Lighting isFarm={isFarm} />
      <Suspense fallback={null}>
        {isFarm ? (
          <FarmScene
            zones={zones}
            stress={zoneStress}
            showPoints={showPoints}
            showStress={showStress}
            showLabels={showLabels}
            selectedZone={selectedZone}
            selectedPoint={selectedPoint}
            onSelectZone={onSelectZone}
            onSelectPoint={onSelectPoint}
            labels={zoneLabels}
            layerMode={layerMode}
            cropLook={cropLook}
          />
        ) : (
          <SoilScene showProbes={showProbes} showLabels={showLabels} />
        )}
        <SceneContentReady readyRef={contentReadyRef} />
      </Suspense>
      {/* Outside Suspense so the monitor keeps ticking while textures suspend. */}
      <SceneReadyMonitor fittedRef={fittedRef} contentReadyRef={contentReadyRef} onReady={onReady} />
      <OrbitControls
        makeDefault
        enablePan={false}
        enableZoom={allowZoom && wheelZoom}
        enableDamping
        dampingFactor={0.08}
        autoRotate={animate && selectedZone === null}
        autoRotateSpeed={0.5}
        minPolarAngle={Math.PI / 6}
        maxPolarAngle={Math.PI / 2.15}
      />
    </Canvas>
  );
}
