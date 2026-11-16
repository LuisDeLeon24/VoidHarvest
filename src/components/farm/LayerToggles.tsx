"use client";

import { twinLayerMeta, twinLayerOrder } from "@/components/farm/viewportModes";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { cn } from "@/lib/utils";
import { OVERLAY_LAYER_IDS, type TwinLayerId } from "@/types/farm-twin";

const overlays = new Set<string>(OVERLAY_LAYER_IDS);

/**
 * Twin layer switches. Overlay layers behave like a radio group (one at a time, click again to hide);
 * "Crop cover" and "Sampling points" are independent toggles. Every switch is a real button with `aria-pressed`.
 */
export function LayerToggles({ layers = twinLayerOrder, className }: { layers?: TwinLayerId[]; className?: string }) {
  const state = useFarmTwin((s) => s.layers);
  const setLayer = useFarmTwin((s) => s.setLayer);

  return (
    <ul className={cn("flex flex-wrap gap-2", className)} aria-label="Farm layers">
      {layers.map((id) => {
        const meta = twinLayerMeta[id];
        const on = state[id];
        return (
          <li key={id}>
            <button
              type="button"
              aria-pressed={on}
              title={`${meta.hint}${overlays.has(id) ? " Shows one layer at a time." : ""}`}
              onClick={() => setLayer(id, !on)}
              className={cn(
                "focus-ring min-h-9 rounded-xl px-3.5 py-1.5 text-[13px] transition-[box-shadow,color]",
                on ? "neu-pressed font-medium text-ink" : "neu-interactive text-ink-soft",
              )}
            >
              {meta.label}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
