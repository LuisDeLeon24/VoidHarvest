import type { LayerMode, SceneFraming } from "@/components/three/SceneCanvas";
import type { FarmViewportMode, OverlayLayerId, TwinLayerId } from "@/types/farm-twin";

/** Per-screen presentation of the shared twin. Geometry never differs between modes: only camera and defaults. */
export interface ViewportModeSpec {
  framing: SceneFraming;
  /** Tailwind classes that size the 3D frame. Callers may override with `heightClassName`. */
  height: string;
  /** Parcel labels in the scene: just the name, or the name plus the crop the playback shows. */
  labels: "none" | "name" | "crop";
  /** Evaluate the demo rotation playback for crop cover. */
  playback: "always" | "when-coverage-layer" | "never";
  /** Pins: always on, always off, or follow the twin's "Sampling points" layer. */
  points: "on" | "off" | "layer";
  /** Draw the twin's environment overlay layers (only the Environment screen exposes the toggles). */
  overlays: boolean;
  /** Parcels and pins can be selected by clicking the 3D scene. */
  selectable: boolean;
  /** Extra world units kept in frame so overlays are never cut off. */
  fitPadding: number;
  label: string;
}

export const viewportModes: Record<FarmViewportMode, ViewportModeSpec> = {
  overview: {
    framing: "panorama",
    height: "aspect-[4/3] min-h-[280px] sm:aspect-[16/9] lg:aspect-[21/9]",
    labels: "name",
    playback: "never",
    points: "on",
    overlays: false,
    selectable: true,
    fitPadding: 0,
    label: "Conceptual panoramic 3D schematic of the demo farm's parcels on rolling terrain, tinted by demonstration water stress.",
  },
  rotations: {
    framing: "panorama",
    height: "aspect-[4/3] min-h-[300px] sm:aspect-[16/9] lg:aspect-[21/9] lg:max-h-[620px]",
    labels: "crop",
    playback: "always",
    points: "off",
    overlays: false,
    selectable: true,
    fitPadding: 0,
    label: "Conceptual 3D schematic of the demo farm showing the crop on each parcel for the chosen rotation strategy and month.",
  },
  zones: {
    framing: "panorama",
    height: "aspect-[4/3] min-h-[320px] sm:aspect-[16/10] lg:aspect-[2/1] lg:max-h-[620px]",
    labels: "name",
    playback: "never",
    points: "on",
    overlays: false,
    selectable: true,
    fitPadding: 0,
    label: "Conceptual 3D schematic of the field parcels with their planned sampling points.",
  },
  calendar: {
    framing: "plan",
    height: "h-[380px] lg:h-[460px]",
    labels: "crop",
    playback: "always",
    points: "off",
    overlays: false,
    selectable: true,
    fitPadding: 0,
    label: "Conceptual 3D schematic of the demo farm seen from above, showing which parcels are planted with which crop in the chosen month.",
  },
  environment: {
    framing: "panorama",
    height: "aspect-[4/3] min-h-[300px] sm:aspect-[16/9] lg:aspect-[21/9] lg:max-h-[600px]",
    labels: "name",
    playback: "when-coverage-layer",
    points: "layer",
    overlays: true,
    selectable: true,
    fitPadding: 1.2,
    label: "Conceptual 3D schematic of the demo farm with a demonstration environment layer draped over it.",
  },
  landing: {
    framing: "panorama",
    height: "h-full",
    labels: "none",
    playback: "never",
    points: "on",
    overlays: false,
    selectable: false,
    fitPadding: 0,
    label: "Interactive 3D conceptual schematic of a farm on rolling terrain with furrowed parcels and sampling points. Drag to orbit.",
  },
};

export interface TwinLayerMeta {
  label: string;
  /** What it shows, in plain words (for tooltips and the layer list). */
  hint: string;
  /** The scene overlay used for it. `coverage` and `points` have none. */
  overlay: LayerMode | null;
}

export const twinLayerMeta: Record<TwinLayerId, TwinLayerMeta> = {
  moisture: { label: "Soil moisture", hint: "Wetter soil in blue, drier in sand.", overlay: "smap" },
  rain: { label: "Rain", hint: "Where recent storms were heavier or lighter.", overlay: "gpm" },
  temp: { label: "Temperature", hint: "Warmer and cooler areas of the farm.", overlay: "power" },
  ndvi: { label: "Greenness", hint: "How green the plants look, from bare soil to dense leaves.", overlay: "hls" },
  stress: { label: "Plant stress", hint: "Hotter patches hint at plants short of water.", overlay: "ecostress" },
  erosion: { label: "Erosion risk", hint: "Steeper, barer ground washes away more easily.", overlay: "erosion" },
  coverage: { label: "Crop cover", hint: "Shows the crop growing on each parcel instead of stress colours.", overlay: null },
  points: { label: "Sampling points", hint: "The planned places to measure soil moisture.", overlay: null },
};

/** Order the layers are listed in the UI. */
export const twinLayerOrder: TwinLayerId[] = ["moisture", "rain", "temp", "ndvi", "stress", "erosion", "coverage", "points"];

export function activeOverlay(layers: Record<TwinLayerId, boolean>): OverlayLayerId | null {
  const order: OverlayLayerId[] = ["moisture", "rain", "temp", "ndvi", "stress", "erosion"];
  return order.find((id) => layers[id]) ?? null;
}
