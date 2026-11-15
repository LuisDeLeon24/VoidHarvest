import { useTexture } from "@react-three/drei";
import { useEffect, useMemo } from "react";
import * as THREE from "three";

/** CC0 Poly Haven maps shipped in /public/textures/terrain (see ATTRIBUTION.md there). */
export type TerrainSurface = "brown_mud" | "leafy_grass";

export interface SurfaceMaps {
  map: THREE.Texture;
  normalMap: THREE.Texture;
  roughnessMap: THREE.Texture;
}

const base = "/textures/terrain";

/**
 * Loads a PBR set (diffuse + GL normal + roughness) and returns repeat-wrapped clones.
 * Clones share the decoded image, so the same surface can tile differently in two meshes
 * without re-downloading. Diffuse is sRGB, data maps stay linear.
 */
export function useTerrainSurface(surface: TerrainSurface, repeat: [number, number]): SurfaceMaps {
  const loaded = useTexture({
    map: `${base}/${surface}_diff_1k.jpg`,
    normalMap: `${base}/${surface}_nor_1k.jpg`,
    roughnessMap: `${base}/${surface}_rough_1k.jpg`,
  });
  const [rx, ry] = repeat;

  const maps = useMemo(() => {
    const make = (src: THREE.Texture, srgb: boolean) => {
      const t = src.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, ry);
      t.anisotropy = 8;
      t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      t.needsUpdate = true;
      return t;
    };
    return {
      map: make(loaded.map, true),
      normalMap: make(loaded.normalMap, false),
      roughnessMap: make(loaded.roughnessMap, false),
    };
  }, [loaded, rx, ry]);

  useEffect(
    () => () => {
      maps.map.dispose();
      maps.normalMap.dispose();
      maps.roughnessMap.dispose();
    },
    [maps],
  );

  return maps;
}
