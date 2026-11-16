"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { PriorityOrderList } from "@/components/decision/PriorityOrderList";
import { FarmViewport } from "@/components/farm/FarmViewport";
import { ZoneMapEditor } from "@/components/farm/ZoneMapEditor";
import { Button } from "@/components/ui/Button";
import { Field, SelectInput, TextInput } from "@/components/ui/Field";
import { Icon } from "@/components/ui/Icon";
import { useFarmTwin } from "@/lib/farm/farmTwinStore";
import { priorityLabels } from "@/lib/demo/rankScenarios";
import { departments } from "@/lib/mock/departments";
import { plantById, plantCategories, plants } from "@/lib/mock/plants";
import { useSession } from "@/lib/session/sessionStore";
import { cn, formatNumber } from "@/lib/utils";
import { TWIN_LIMITS } from "@/types/farm-twin";

const STEPS = [
  { id: "basics", title: "Name your farm", blurb: "A few basics so the rest of the session has somewhere to live." },
  { id: "parcels", title: "Draw your parcels", blurb: "Schematic canvas — not a surveyed map. Shape at least one field." },
  { id: "preview", title: "See it in 3D", blurb: "Same parcels as the map. Orbit the schematic terrain." },
  { id: "crops", title: "Crops you grow", blurb: "Pick from the demonstration catalog. You will place them next." },
  { id: "assign", title: "Assign to parcels", blurb: "What grows where in this session — not an optimised plan." },
  { id: "conditions", title: "Field conditions", blurb: "Approximate notes. They do not drive scientific models yet." },
  { id: "priorities", title: "What matters most", blurb: "Same weights as Compare. Demonstration ranking only." },
  { id: "review", title: "Ready to explore", blurb: "Confirm and open Farm Intelligence with this session farm." },
] as const;

type StepId = (typeof STEPS)[number]["id"];

const control =
  "focus-ring neu-inset w-full rounded-xl! px-3.5 py-2.5 text-[13.5px] text-ink placeholder:text-ink-muted";

/**
 * Full-screen farm onboarding. Builds the shared twin; never mounts inside the platform sidebar layout.
 */
export function FarmOnboardingWizard() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const markOnboarding = useSession((s) => s.markOnboarding);
  const completeOnboarding = useSession((s) => s.completeOnboarding);
  const phase = useSession((s) => s.phase);
  const resetToGuest = useSession((s) => s.resetToGuest);
  const startRegistration = useSession((s) => s.startRegistration);

  const farm = useFarmTwin((s) => s.farm);
  const parcels = useFarmTwin((s) => s.parcels);
  const cropAssignment = useFarmTwin((s) => s.cropAssignment);
  const priorityOrder = useFarmTwin((s) => s.priorityOrder);
  const setFarmProfile = useFarmTwin((s) => s.setFarmProfile);
  const addParcel = useFarmTwin((s) => s.addParcel);
  const removeParcel = useFarmTwin((s) => s.removeParcel);
  const renameParcel = useFarmTwin((s) => s.renameParcel);
  const setCrop = useFarmTwin((s) => s.setCrop);
  const setPriorityOrder = useFarmTwin((s) => s.setPriorityOrder);

  useEffect(() => {
    // Already finished this session → dashboard. Guests start a new demo farm here.
    if (phase === "ready" || phase === "demo") {
      router.replace("/app");
      return;
    }
    if (phase === "guest") {
      startRegistration();
      return;
    }
    markOnboarding();
  }, [phase, markOnboarding, router, startRegistration]);

  const department = departments.find((d) => d.id === farm.departmentId);
  const catalogPlants = useMemo(
    () => farm.catalogCropIds.map((id) => plantById(id)).filter(Boolean),
    [farm.catalogCropIds],
  );

  const basicsValid =
    farm.name.trim().length > 2 && Boolean(farm.departmentId) && Boolean(farm.municipality) && (farm.areaHa ?? 0) > 0;
  const parcelsValid = parcels.length >= 1;
  const cropsValid = farm.catalogCropIds.length >= 1;
  const assignValid = parcels.every((p) => Boolean(cropAssignment[p.id]?.crop));
  // Conditions: elevation/slope required; soil & irrigation optional.
  const conditionsValid = (farm.meanSlopePct ?? -1) >= 0 && (farm.elevationM ?? -1) >= 0;

  function canNext(index: number) {
    const id = STEPS[index].id;
    if (id === "basics") return basicsValid;
    if (id === "parcels" || id === "preview") return parcelsValid;
    if (id === "crops") return cropsValid;
    if (id === "assign") return assignValid;
    if (id === "conditions") return conditionsValid;
    return true;
  }

  function toggleCatalogCrop(id: string) {
    const on = farm.catalogCropIds.includes(id);
    setFarmProfile({ catalogCropIds: on ? farm.catalogCropIds.filter((c) => c !== id) : [...farm.catalogCropIds, id] });
  }

  function finish() {
    if (!basicsValid || !parcelsValid || !cropsValid || !assignValid) return;
    completeOnboarding();
    router.push("/app");
  }

  const meta = STEPS[step];
  const stepId: StepId = meta.id;

  const visual: ReactNode = (() => {
    if (stepId === "parcels") {
      return parcels.length === 0 ? (
        <EmptyViz label="Add a parcel to start drawing" action={<Button onClick={() => addParcel()}>Add first parcel</Button>} />
      ) : (
        <ZoneMapEditor className="h-full min-h-[280px] w-full bg-sand-100/40" />
      );
    }
    if (stepId === "preview" || stepId === "review" || stepId === "assign" || stepId === "basics") {
      return parcels.length === 0 ? (
        <EmptyViz label="Your farm will appear here once parcels are drawn" />
      ) : (
        <FarmViewport
          mode="zones"
          chrome="bare"
          className="h-full"
          heightClassName="h-full min-h-[280px]"
          showLabels={stepId === "review" || stepId === "assign"}
          allowZoom={stepId === "preview"}
        />
      );
    }
    if (stepId === "crops") {
      return (
        <div className="flex h-full flex-col justify-center px-8 py-10 lg:px-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Selected</p>
          <ul className="mt-6 space-y-3">
            {catalogPlants.length === 0 ? (
              <li className="text-[18px] font-light text-ink-soft">None yet</li>
            ) : (
              catalogPlants.map((p) => (
                <li key={p!.id} className="hairline-b pb-3 text-[22px] font-light tracking-wide text-ink">
                  {p!.commonName}
                  <span className="mt-0.5 block text-[13px] text-ink-soft">{p!.variety}</span>
                </li>
              ))
            )}
          </ul>
        </div>
      );
    }
    if (stepId === "conditions") {
      return (
        <div className="flex h-full flex-col justify-end bg-gradient-to-t from-sand-200/80 to-transparent px-8 py-10 lg:px-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Session notes</p>
          <p className="mt-3 max-w-md text-[20px] font-light leading-snug text-ink">
            {farm.elevationM != null ? `${farm.elevationM} m` : "—"} ·{" "}
            {farm.meanSlopePct != null ? `${farm.meanSlopePct}% slope` : "—"}
          </p>
          <p className="mt-2 max-w-md text-[14px] leading-relaxed text-ink-soft">{farm.soilNote || "Soil note optional"}</p>
        </div>
      );
    }
    if (stepId === "priorities") {
      return (
        <div className="flex h-full flex-col justify-center px-8 py-10 lg:px-12">
          <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Order</p>
          <ol className="mt-6 space-y-4">
            {priorityOrder.map((k, i) => (
              <li key={k} className="flex items-baseline gap-4">
                <span className="text-[28px] font-light tabular-nums text-harvest">{i + 1}</span>
                <span className="text-[22px] font-light tracking-wide text-ink">{priorityLabels[k]}</span>
              </li>
            ))}
          </ol>
        </div>
      );
    }
    return null;
  })();

  return (
    <div className="flex min-h-svh flex-col">
      {/* Top bar */}
      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-10">
        <div>
          <p className="text-[15px] font-light tracking-[0.16em] text-ink">VOIDHARVEST</p>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Build your farm</p>
        </div>
        <div className="hidden min-w-[8rem] flex-1 items-center gap-3 sm:flex sm:max-w-xs sm:justify-end lg:max-w-sm">
          <div className="h-0.5 flex-1 bg-sand-200" role="presentation">
            <div
              className="h-full bg-harvest transition-[width] duration-300 ease-out"
              style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
            />
          </div>
          <p className="shrink-0 text-[12px] tabular-nums text-ink-muted">
            {step + 1} / {STEPS.length}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            resetToGuest();
            router.push("/");
          }}
          className="focus-ring text-[13px] text-ink-soft hover:text-ink"
        >
          Exit
        </button>
      </header>

      <p className="border-y border-harvest/25 bg-harvest/10 px-5 py-2.5 text-center text-[13px] leading-snug text-ink sm:px-8">
        If you are a judge and short on time, press Continue. Every step is already filled with test data.
      </p>

      <div className="mx-5 h-0.5 bg-sand-200 sm:hidden" role="presentation">
        <div className="h-full bg-harvest transition-[width]" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
      </div>
      <p className="px-5 pt-2 text-[12px] tabular-nums text-ink-muted sm:hidden">
        Step {step + 1} of {STEPS.length}
      </p>

      {/* Split body */}
      <div className="grid flex-1 lg:grid-cols-2">
        <div className="flex flex-col px-5 py-8 sm:px-8 lg:px-12 lg:py-12 xl:px-16">
          <p className="text-[12px] font-medium uppercase tracking-[0.16em] text-ink-muted">Step {step + 1}</p>
          <h1 className="mt-3 max-w-lg text-[32px] font-light leading-[1.1] tracking-wide text-ink sm:text-[40px] lg:text-[44px]">
            {meta.title}
          </h1>
          <p className="mt-3 max-w-md text-[15px] leading-relaxed text-ink-soft">{meta.blurb}</p>

          <div className="mt-8 flex-1">{renderStepControls(stepId)}</div>

          <div className="mt-10 flex flex-wrap items-center gap-3 pt-4">
            <Button type="button" variant="secondary" onClick={() => setStep((s) => Math.max(0, s - 1))} disabled={step === 0}>
              Back
            </Button>
            {step < STEPS.length - 1 ? (
              <Button type="button" onClick={() => setStep((s) => s + 1)} disabled={!canNext(step)}>
                Continue
              </Button>
            ) : (
              <Button type="button" onClick={finish} disabled={!basicsValid || !parcelsValid || !cropsValid || !assignValid}>
                Finish and explore
              </Button>
            )}
            {step > 0 && (
              <button
                type="button"
                onClick={() => setStep((s) => Math.max(0, s - 1))}
                className="focus-ring ml-auto text-[12.5px] text-ink-muted hover:text-ink sm:ml-0"
              >
                Review previous
              </button>
            )}
          </div>
          <p className="mt-4 text-[11.5px] text-ink-muted">Session only — nothing is saved to a server.</p>
        </div>

        <aside className="relative min-h-[42svh] overflow-hidden bg-sand-100/60 lg:min-h-0 lg:border-l lg:border-sand-200/80">
          {visual}
        </aside>
      </div>
    </div>
  );

  function renderStepControls(id: StepId) {
    if (id === "basics") {
      return (
        <div className="grid max-w-md gap-4">
          <Field label="Farm name">
            <TextInput value={farm.name} onChange={(e) => setFarmProfile({ name: e.target.value })} placeholder="e.g. Highland milpa" />
          </Field>
          <Field label="Area (hectares)">
            <TextInput
              type="number"
              min={0.1}
              step={0.1}
              value={farm.areaHa ?? ""}
              onChange={(e) => setFarmProfile({ areaHa: e.target.value === "" ? null : Number(e.target.value) })}
              placeholder="2.4"
            />
          </Field>
          <Field label="Department">
            <SelectInput value={farm.departmentId} onChange={(e) => setFarmProfile({ departmentId: e.target.value, municipality: "" })}>
              <option value="">Select…</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </SelectInput>
          </Field>
          <Field label="Municipality">
            <SelectInput
              value={farm.municipality}
              onChange={(e) => setFarmProfile({ municipality: e.target.value })}
              disabled={!department}
            >
              <option value="">Select…</option>
              {department?.municipalities.map((m) => (
                <option key={m.name} value={m.name}>
                  {m.name}
                </option>
              ))}
            </SelectInput>
          </Field>
        </div>
      );
    }

    if (id === "parcels") {
      return (
        <div className="max-w-md space-y-4">
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" onClick={() => addParcel()} disabled={parcels.length >= TWIN_LIMITS.maxParcels}>
              <Icon name="plus" className="h-4 w-4" /> Add parcel
            </Button>
          </div>
          <ul className="space-y-2">
            {parcels.map((p) => (
              <li key={p.id} className="flex items-center gap-2">
                <TextInput className="max-w-[10rem]" value={p.name} onChange={(e) => renameParcel(p.id, e.target.value)} aria-label={`Rename ${p.name}`} />
                <button type="button" onClick={() => removeParcel(p.id)} className="focus-ring text-[12.5px] text-crimson hover:underline">
                  Remove
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[12.5px] text-ink-muted">Drag corners on the canvas. Double-click a corner to remove it.</p>
        </div>
      );
    }

    if (id === "preview") {
      return (
        <p className="max-w-sm text-[14.5px] leading-relaxed text-ink-soft">
          {parcels.length} parcel{parcels.length === 1 ? "" : "s"} on the shared twin. This is the same scene Overview and Field Zones will use.
        </p>
      );
    }

    if (id === "crops") {
      return (
        <div className="max-h-[42svh] max-w-lg space-y-5 overflow-y-auto pr-1 lg:max-h-[52svh]">
          {plantCategories.map((cat) => {
            const list = plants.filter((p) => p.category === cat);
            if (!list.length) return null;
            return (
              <div key={cat}>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{cat}</p>
                <ul className="space-y-1">
                  {list.map((p) => {
                    const on = farm.catalogCropIds.includes(p.id);
                    return (
                      <li key={p.id}>
                        <button
                          type="button"
                          aria-pressed={on}
                          onClick={() => toggleCatalogCrop(p.id)}
                          className={cn(
                            "focus-ring flex w-full items-center gap-3 px-2 py-2 text-left",
                            on ? "bg-sand-100" : "hover:bg-sand-50",
                          )}
                        >
                          <span className={cn("flex h-4 w-4 items-center justify-center border", on ? "border-harvest bg-harvest text-white" : "border-sand-400")} aria-hidden>
                            {on && <Icon name="check" className="h-3 w-3" />}
                          </span>
                          <span className="text-[14px] text-ink">
                            {p.commonName}
                            <span className="text-ink-soft"> · {p.variety}</span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </div>
      );
    }

    if (id === "assign") {
      return (
        <ul className="max-w-md space-y-4">
          {parcels.map((p) => (
            <li key={p.id}>
              <Field label={p.name}>
                <SelectInput
                  value={
                    farm.catalogCropIds.find((id) => plantById(id)?.commonName === cropAssignment[p.id]?.crop) ?? ""
                  }
                  onChange={(e) => {
                    const plant = plantById(e.target.value);
                    setCrop(p.id, plant ? plant.commonName : null);
                  }}
                >
                  <option value="">Select crop…</option>
                  {farm.catalogCropIds.map((id) => {
                    const plant = plantById(id);
                    if (!plant) return null;
                    return (
                      <option key={id} value={id}>
                        {plant.commonName}
                      </option>
                    );
                  })}
                </SelectInput>
              </Field>
            </li>
          ))}
        </ul>
      );
    }

    if (id === "conditions") {
      return (
        <div className="grid max-w-md gap-4 sm:grid-cols-2">
          <Field label="Elevation (m)">
            <TextInput
              type="number"
              value={farm.elevationM ?? ""}
              onChange={(e) => setFarmProfile({ elevationM: e.target.value === "" ? null : Number(e.target.value) })}
              placeholder="1520"
            />
          </Field>
          <Field label="Mean slope (%)">
            <TextInput
              type="number"
              min={0}
              max={100}
              value={farm.meanSlopePct ?? ""}
              onChange={(e) => setFarmProfile({ meanSlopePct: e.target.value === "" ? null : Number(e.target.value) })}
              placeholder="14"
            />
          </Field>
          <Field label="Season (optional)" className="sm:col-span-2">
            <TextInput value={farm.season} onChange={(e) => setFarmProfile({ season: e.target.value })} placeholder="Rainy then dry season" />
          </Field>
          <Field label="Soil note (optional)" className="sm:col-span-2">
            <textarea className={cn(control, "min-h-[72px] resize-y")} value={farm.soilNote} onChange={(e) => setFarmProfile({ soilNote: e.target.value })} />
          </Field>
          <Field label="Irrigation (optional)" className="sm:col-span-2">
            <TextInput value={farm.irrigationNote} onChange={(e) => setFarmProfile({ irrigationNote: e.target.value })} placeholder="Rainfed" />
          </Field>
        </div>
      );
    }

    if (id === "priorities") {
      return <PriorityOrderList className="max-w-md" order={priorityOrder} onChange={setPriorityOrder} />;
    }

    // review
    return (
      <dl className="max-w-md space-y-3 text-[14px]">
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Farm</dt>
          <dd className="mt-0.5 text-ink">
            {farm.name} · {farm.areaHa != null ? `${formatNumber(farm.areaHa, 1)} ha` : "—"} · {farm.municipality}
            {department ? `, ${department.name}` : ""}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Parcels & crops</dt>
          <dd className="mt-0.5 text-ink-soft">
            {parcels.map((p) => `${p.name}: ${cropAssignment[p.id]?.crop ?? "—"}`).join(" · ")}
          </dd>
        </div>
        <div>
          <dt className="text-[11px] uppercase tracking-[0.12em] text-ink-muted">Priorities</dt>
          <dd className="mt-0.5 text-ink-soft">{priorityOrder.map((k) => priorityLabels[k]).join(" › ")}</dd>
        </div>
      </dl>
    );
  }
}

function EmptyViz({ label, action }: { label: string; action?: ReactNode }) {
  return (
    <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-4 px-8 text-center">
      <p className="max-w-xs text-[15px] text-ink-soft">{label}</p>
      {action}
    </div>
  );
}
