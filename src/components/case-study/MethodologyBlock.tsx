import { Scene3D } from "@/components/three/Scene3D";
import type { SamplingDesign } from "@/types/case-study";

export function MethodologyBlock({ design }: { design: SamplingDesign }) {
  const stats = [
    { label: "Zones", value: design.zones },
    { label: "Points per zone", value: design.pointsPerZone },
    { label: "Sampling points", value: design.totalPoints },
    { label: "Depths", value: design.depthNote ?? "Surface + 30 cm" },
    { label: "Planned readings", value: design.plannedReadings },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
      <div>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.label} className="neu-raised px-4 py-3">
              <dt className="text-[11.5px] font-medium uppercase tracking-[0.1em] text-ink-muted">{s.label}</dt>
              <dd className="mt-1 text-[20px] font-light text-ink">{s.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[13px] text-ink-soft">
          {design.zones} quadrants × {design.pointsPerZone} point
          {design.pointsPerZone === 1 ? "" : "s"} = {design.totalPoints} points.
          {design.status === "planned" ? " This is the plan, not a result." : " This is what the visit did."}
        </p>
        <ol className="mt-5 space-y-3">
          {design.steps.map((step, i) => (
            <li key={step} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-surface-inset text-[13px] font-medium text-ink shadow-soft-sm">
                {i + 1}
              </span>
              <span className="pt-0.5 text-[14.5px] leading-relaxed text-ink-soft">{step}</span>
            </li>
          ))}
        </ol>
      </div>
      <Scene3D
        variant="soil"
        className="h-[340px]"
        label="3D schematic of soil with a surface probe and a 30 centimetre probe. Drag to rotate."
        caption={
          design.status === "planned"
            ? "Conceptual schematic of the two sampling depths. Not a real soil profile."
            : "Schematic only. The visit placed probes between 20 and 50 cm, not this two-depth drawing."
        }
      />
    </div>
  );
}
