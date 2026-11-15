"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { RegionAgriSummary, RegionReport } from "@/types";
import {
  benefitCostRatio,
  equivalentAnnualAnnuity,
  grossIncome,
  grossMargin,
  irr,
  npv,
} from "@/lib/services/economics";
import {
  QUINTAL_TO_TONNE,
  hectaresToManzanas,
  quintalPerManzanaToTonnePerHectare,
} from "@/lib/domain/units";
import { normalize } from "@/lib/domain/sustainability-weights";

const DEFAULT_MUNICIPALITY = "Jocotenango";

const COLORS = {
  primary: "#2563eb",
  accent: "#16a34a",
  warn: "#f59e0b",
  danger: "#dc2626",
  muted: "#94a3b8",
  grid: "#e5e7eb",
};

const HAZARD_LABELS: Record<string, string> = {
  "areas_agricolas_deslizamientos": "Deslizamientos (agrícola)",
  "areas_agricolas_inundaciones": "Inundaciones (agrícola)",
  "areas_agricolas_corredor_seco": "Corredor seco",
  "areas_ganaderas_deslizamiento": "Deslizamientos (ganadero)",
  "areas_ganaderas_inundaciones": "Inundaciones (ganadero)",
  "areas_ganaderas_sequia": "Sequía (ganadero)",
};

function hazardLabel(hazard: string): string {
  const key = hazard.split(":").pop() ?? hazard;
  return HAZARD_LABELS[key] ?? key.replaceAll("_", " ");
}

const integer = new Intl.NumberFormat("es-GT", { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat("es-GT", { maximumFractionDigits: 1 });
const money = new Intl.NumberFormat("es-GT", {
  style: "currency",
  currency: "GTQ",
  maximumFractionDigits: 0,
});
const percent = new Intl.NumberFormat("es-GT", {
  style: "percent",
  maximumFractionDigits: 0,
});

function toNumber(value: unknown): number {
  return typeof value === "number" ? value : Number(value);
}

function Card({
  title,
  hint,
  children,
  className = "",
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`flex flex-col gap-4 rounded-2xl border border-black/10 bg-white p-5 dark:border-white/10 dark:bg-zinc-950 ${className}`}
    >
      <header className="flex flex-col gap-1">
        <h2 className="text-base font-semibold">{title}</h2>
        {hint && (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{hint}</p>
        )}
      </header>
      {children}
    </section>
  );
}

function Stat({
  label,
  value,
  unit,
  tone = "default",
}: {
  label: string;
  value: string;
  unit?: string;
  tone?: "default" | "good" | "warn" | "bad";
}) {
  const toneClass =
    tone === "good"
      ? "text-emerald-600 dark:text-emerald-400"
      : tone === "warn"
        ? "text-amber-600 dark:text-amber-400"
        : tone === "bad"
          ? "text-red-600 dark:text-red-400"
          : "";
  return (
    <div className="rounded-xl border border-black/10 px-4 py-3 dark:border-white/10">
      <p className={`text-2xl font-semibold tabular-nums ${toneClass}`}>
        {value}
        {unit && (
          <span className="ml-1 text-sm font-normal text-zinc-500 dark:text-zinc-400">
            {unit}
          </span>
        )}
      </p>
      <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">{label}</p>
    </div>
  );
}

function Tag({ tone }: { tone: "measured" | "assumed" }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
        tone === "measured"
          ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400"
          : "bg-amber-500/15 text-amber-700 dark:text-amber-400"
      }`}
    >
      {tone === "measured" ? "medido" : "asumido"}
    </span>
  );
}

function Field({
  label,
  value,
  min,
  max,
  step,
  onChange,
  suffix,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  suffix?: string;
}) {
  return (
    <label className="flex flex-col gap-1 text-sm">
      <span className="flex items-center justify-between text-zinc-600 dark:text-zinc-300">
        {label}
        <span className="font-medium tabular-nums">
          {decimal.format(value)}
          {suffix ? ` ${suffix}` : ""}
        </span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
        className="accent-blue-600"
      />
    </label>
  );
}

function aggregateByHazard(
  rows: { hazard: string; hazard_ha: number }[],
): { name: string; value: number }[] {
  const totals = new Map<string, number>();
  for (const row of rows) {
    totals.set(row.hazard, (totals.get(row.hazard) ?? 0) + row.hazard_ha);
  }
  return [...totals.entries()]
    .map(([hazard, value]) => ({ name: hazardLabel(hazard), value }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.value - a.value);
}

export function RegionReportView({ report }: { report: RegionReport }) {
  const { regions, hazards, prices, risk } = report;

  const defaultRegion =
    regions.find(
      (region) =>
        region.municipio === DEFAULT_MUNICIPALITY &&
        region.departamen.includes("Sacatep"),
    ) ??
    [...regions].sort((a, b) => b.basic_grains_ha - a.basic_grains_ha)[0];

  const [selectedMun, setSelectedMun] = useState(defaultRegion?.codigo_mun ?? "");

  const selected = useMemo(
    () => regions.find((region) => region.codigo_mun === selectedMun) ?? defaultRegion,
    [regions, selectedMun, defaultRegion],
  );

  const department = selected?.departamen ?? "";

  const departmentRegions = useMemo(
    () =>
      regions
        .filter((region) => region.departamen === department)
        .sort((a, b) => b.basic_grains_ha - a.basic_grains_ha),
    [regions, department],
  );

  const departmentOptions = useMemo(() => {
    const byDepartment = new Map<string, RegionAgriSummary[]>();
    for (const region of regions) {
      const list = byDepartment.get(region.departamen) ?? [];
      list.push(region);
      byDepartment.set(region.departamen, list);
    }
    return [...byDepartment.entries()]
      .map(([name, list]) => ({
        name,
        municipalities: list.sort((a, b) => a.municipio.localeCompare(b.municipio)),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [regions]);

  const barData = departmentRegions.map((region) => ({
    name: region.municipio,
    granos: Math.round(region.basic_grains_ha),
    codigo: region.codigo_mun,
  }));

  const hazardData = useMemo(
    () =>
      aggregateByHazard(
        hazards.filter((row) => row.codigo_mun === selected?.codigo_mun),
      ),
    [hazards, selected],
  );

  const riskData = useMemo(
    () =>
      risk
        .filter((row) => row.codigo_mun === selected?.codigo_mun)
        .map((row) => ({
          name: hazardLabel(row.hazard),
          exposure: Math.round(row.exposure * 1000) / 10,
        })),
    [risk, selected],
  );

  const departmentTotals = useMemo(() => {
    return departmentRegions.reduce(
      (acc, region) => ({
        grains: acc.grains + region.basic_grains_ha,
        forest: acc.forest + region.forest_potential_ha,
        pasture: acc.pasture + region.pasture_ha,
      }),
      { grains: 0, forest: 0, pasture: 0 },
    );
  }, [departmentRegions]);

  const environmentalIndex = useMemo(() => {
    if (!selected) return 0;
    const forests = departmentRegions.map((region) => region.forest_potential_ha);
    const forestMin = Math.min(...forests, 0);
    const forestMax = Math.max(...forests, 1);
    const forestScore = normalize(
      selected.forest_potential_ha,
      forestMin,
      forestMax,
      "beneficial",
    );
    const selectedRisk = risk.filter(
      (row) => row.codigo_mun === selected.codigo_mun,
    );
    const exposure =
      selectedRisk.length > 0
        ? selectedRisk.reduce((sum, row) => sum + row.exposure, 0) /
          selectedRisk.length
        : 0;
    const exposureScore = normalize(exposure, 0, 1, "detrimental");
    return Math.round(((forestScore + exposureScore) / 2) * 100);
  }, [selected, departmentRegions, risk]);

  const priceProducts = useMemo(() => {
    const latest = new Map<string, { product: string; price: number; observed_at: string | null; measure: string | null }>();
    for (const row of prices) {
      const existing = latest.get(row.product);
      if (!existing || (row.observed_at ?? "") > (existing.observed_at ?? "")) {
        latest.set(row.product, {
          product: row.product,
          price: row.price,
          observed_at: row.observed_at,
          measure: row.measure,
        });
      }
    }
    return [...latest.values()].sort((a, b) => a.product.localeCompare(b.product));
  }, [prices]);

  const defaultProduct =
    priceProducts.find((row) => row.product.toLowerCase().includes("maíz blanco, de primera")) ??
    priceProducts.find((row) => row.product.toLowerCase().includes("maíz")) ??
    priceProducts[0];

  const [productName, setProductName] = useState(defaultProduct?.product ?? "");
  const activeProduct =
    priceProducts.find((row) => row.product === productName) ?? defaultProduct;

  const [yieldQqMz, setYieldQqMz] = useState(38);
  const [costPerMz, setCostPerMz] = useState(3500);
  const [discountRate, setDiscountRate] = useState(12);
  const [years, setYears] = useState(3);

  const economics = useMemo(() => {
    const areaHa = selected?.basic_grains_ha ?? 0;
    const pricePerQuintal = activeProduct?.price ?? 0;
    const pricePerTonne = pricePerQuintal / QUINTAL_TO_TONNE;
    const yieldTPerHa = quintalPerManzanaToTonnePerHectare(yieldQqMz);
    const areaMz = hectaresToManzanas(areaHa);
    const income = grossIncome(yieldTPerHa, pricePerTonne, areaHa);
    const cost = costPerMz * areaMz;
    const margin = grossMargin(income, cost);
    const bcr = cost > 0 ? benefitCostRatio(income, cost) : null;
    const rate = discountRate / 100;

    const cashFlows: number[] = [];
    for (let year = 0; year < years; year += 1) {
      cashFlows.push(-cost);
      cashFlows.push(income);
    }
    const value = npv(cashFlows, rate);
    const internalRate = irr(cashFlows);
    const annuity = equivalentAnnualAnnuity(value, rate, years);

    return {
      areaHa,
      pricePerQuintal,
      yieldTPerHa,
      income,
      cost,
      margin,
      bcr,
      npv: value,
      irr: internalRate,
      eaa: annuity,
    };
  }, [selected, activeProduct, yieldQqMz, costPerMz, discountRate, years]);

  const priceTrend = useMemo(() => {
    if (!activeProduct) return [];
    return prices
      .filter((row) => row.product === activeProduct.product)
      .sort((a, b) => (a.observed_at ?? "").localeCompare(b.observed_at ?? ""))
      .map((row) => ({
        date: row.observed_at ?? "",
        precio: row.price,
      }));
  }, [prices, activeProduct]);

  if (!selected) {
    return (
      <p className="rounded-lg bg-amber-500/10 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
        No hay datos regionales. Ejecuta la ingesta de WFS y precios para poblar
        el informe.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <Card
        title="Región del informe"
        hint="Elige un municipio. Por defecto: Jocotenango (Sacatepéquez)."
      >
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex flex-col gap-1 text-sm">
            <span className="text-zinc-500 dark:text-zinc-400">Municipio</span>
            <select
              value={selectedMun}
              onChange={(event) => setSelectedMun(event.target.value)}
              className="min-w-64 rounded-lg border border-black/10 bg-transparent px-3 py-2 dark:border-white/10"
            >
              {departmentOptions.map((option) => (
                <optgroup key={option.name} label={option.name}>
                  {option.municipalities.map((region) => (
                    <option key={region.codigo_mun} value={region.codigo_mun}>
                      {region.municipio}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <div className="text-sm text-zinc-500 dark:text-zinc-400">
            Departamento: <strong>{department}</strong> ·{" "}
            {departmentRegions.length} municipios con datos
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat
          label={`Granos básicos · ${selected.municipio}`}
          value={integer.format(selected.basic_grains_ha)}
          unit="ha"
        />
        <Stat
          label={`Granos básicos · ${department}`}
          value={integer.format(departmentTotals.grains)}
          unit="ha"
        />
        <Stat
          label="Potencial forestal (depto.)"
          value={integer.format(departmentTotals.forest)}
          unit="ha"
        />
        <Stat
          label="Índice ambiental (parcial)"
          value={String(environmentalIndex)}
          unit="/ 100"
          tone={environmentalIndex >= 60 ? "good" : environmentalIndex >= 40 ? "warn" : "bad"}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title={`Granos básicos por municipio · ${department}`}
          hint="Área sembrada de maíz y frijol (WFS IDEG). Resaltado: región seleccionada."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} margin={{ left: -10, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 10 }}
                  interval={0}
                  angle={-35}
                  textAnchor="end"
                  height={70}
                />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(value) => [`${integer.format(toNumber(value))} ha`, "Granos básicos"]} />
                <Bar dataKey="granos" radius={[4, 4, 0, 0]}>
                  {barData.map((entry) => (
                    <Cell
                      key={entry.codigo}
                      fill={entry.codigo === selected.codigo_mun ? COLORS.primary : COLORS.muted}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card
          title={`Composición de amenazas · ${selected.municipio}`}
          hint="Área agrícola expuesta por tipo de amenaza (WFS IDEG)."
        >
          {hazardData.length > 0 ? (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={hazardData}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={95}
                    paddingAngle={2}
                  >
                    {hazardData.map((entry, index) => (
                      <Cell
                        key={entry.name}
                        fill={
                          [COLORS.primary, COLORS.warn, COLORS.accent, COLORS.danger, COLORS.muted][
                            index % 5
                          ]
                        }
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => `${decimal.format(toNumber(value))} ha`} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Sin capas de amenaza para este municipio.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card
          title="Índice ambiental (parcial)"
          hint="Solo dimensión ambiental: exposición climática + potencial forestal. Calculado con datos de la región; no incluye las dimensiones económica ni social."
        >
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadialBarChart
                data={[{ name: "Índice", value: environmentalIndex, fill: COLORS.accent }]}
                innerRadius="70%"
                outerRadius="100%"
                startAngle={90}
                endAngle={-270}
              >
                <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                <RadialBar dataKey="value" cornerRadius={8} background />
              </RadialBarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-center text-2xl font-semibold">
            {environmentalIndex}
            <span className="text-sm font-normal text-zinc-500"> / 100</span>
          </p>
        </Card>

        <Card
          title={`Exposición a riesgo · ${selected.municipio}`}
          hint="p = área(granos ∩ amenaza) / área(granos), acotado a [0, 1] (PostGIS)."
          className="lg:col-span-2"
        >
          {riskData.length > 0 ? (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={riskData} layout="vertical" margin={{ left: 40, right: 16 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                  <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                  <YAxis type="category" dataKey="name" width={160} tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(value) => `${toNumber(value)}%`} />
                  <Bar dataKey="exposure" fill={COLORS.danger} radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="text-sm text-zinc-500 dark:text-zinc-400">
              Sin exposición calculable para este municipio.
            </p>
          )}
        </Card>
      </div>

      <Card
        title="Economía del ciclo de granos básicos"
        hint="Precios de mercado medidos (SENACYT); rendimiento, costo y tasa son supuestos ajustables."
      >
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex flex-col gap-1 text-sm">
                <span className="flex items-center gap-2 text-zinc-500 dark:text-zinc-400">
                  Producto <Tag tone="measured" />
                </span>
                <select
                  value={activeProduct?.product ?? ""}
                  onChange={(event) => setProductName(event.target.value)}
                  className="min-w-56 rounded-lg border border-black/10 bg-transparent px-3 py-2 dark:border-white/10"
                >
                  {priceProducts.map((row) => (
                    <option key={row.product} value={row.product}>
                      {row.product}
                    </option>
                  ))}
                </select>
              </label>
              <Stat
                label={`Precio ${activeProduct?.observed_at ?? "—"}`}
                value={money.format(activeProduct?.price ?? 0)}
                unit="/ qq"
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
              Supuestos <Tag tone="assumed" />
            </div>
            <Field
              label="Rendimiento"
              value={yieldQqMz}
              min={10}
              max={90}
              step={1}
              suffix="qq/mz"
              onChange={setYieldQqMz}
            />
            <Field
              label="Costo de producción"
              value={costPerMz}
              min={500}
              max={12000}
              step={100}
              suffix="Q/mz"
              onChange={setCostPerMz}
            />
            <Field
              label="Tasa de descuento"
              value={discountRate}
              min={0}
              max={30}
              step={0.5}
              suffix="%"
              onChange={setDiscountRate}
            />
            <Field
              label="Ciclos proyectados"
              value={years}
              min={1}
              max={10}
              step={1}
              suffix="años"
              onChange={setYears}
            />
          </div>

          <div className="flex flex-col gap-3">
            <div className="grid grid-cols-2 gap-3">
              <Stat
                label={`Ingreso bruto (${integer.format(economics.areaHa)} ha)`}
                value={money.format(economics.income)}
                tone="good"
              />
              <Stat label="Costo total" value={money.format(economics.cost)} tone="bad" />
              <Stat
                label="Margen bruto"
                value={money.format(economics.margin)}
                tone={economics.margin >= 0 ? "good" : "bad"}
              />
              <Stat
                label="Relación B/C"
                value={economics.bcr === null ? "—" : decimal.format(economics.bcr)}
                tone={economics.bcr !== null && economics.bcr >= 1 ? "good" : "bad"}
              />
              <Stat
                label="VAN (NPV)"
                value={money.format(economics.npv)}
                tone={economics.npv >= 0 ? "good" : "bad"}
              />
              <Stat
                label="TIR (IRR)"
                value={economics.irr === null ? "—" : percent.format(economics.irr)}
              />
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Flujo modelado: por cada ciclo, costo en t₀ y ingreso en t₁ (cosecha).
              EAA anual = {money.format(economics.eaa)}. La TIR se omite (—) cuando el
              flujo no tiene cambio de signo.
            </p>
          </div>
        </div>

        {priceTrend.length > 1 && (
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={priceTrend} margin={{ left: -10, right: 8, top: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={COLORS.grid} />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} domain={["auto", "auto"]} />
                <Tooltip formatter={(value) => [`${money.format(toNumber(value))} / qq`, "Precio"]} />
                <Line
                  type="monotone"
                  dataKey="precio"
                  stroke={COLORS.primary}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </Card>

      <Card title="Datos, supuestos y limitaciones">
        <ul className="flex list-disc flex-col gap-2 pl-5 text-sm text-zinc-600 dark:text-zinc-300">
          <li>
            Áreas de granos básicos, pasto, corredor seco, potencial forestal y
            amenazas provienen del WFS de IDEG/SEGEPLAN (medido).
          </li>
          <li>
            Precios mayoristas provienen del catálogo SENACYT (medido); el
            rendimiento, el costo de producción y la tasa de descuento son
            supuestos ajustables, no medidos en esta región.
          </li>
          <li>
            El índice ambiental es parcial: omite las dimensiones económica y
            social de SAFA y la dimensión hídrica (no ingestada).
          </li>
          <li>
            Jocotenango (Sacatepéquez) solo aparece en las capas de granos
            básicos y deslizamientos; por eso el informe lo contextualiza con su
            departamento y con el resto del país.
          </li>
          <li>
            Generado: {new Date(report.generatedAt).toLocaleString("es-GT")}.
          </li>
        </ul>
      </Card>
    </div>
  );
}

type PanelStatus = "loading" | "error" | "ready";

interface RegionReportPayload {
  ok: boolean;
  error?: string;
  data?: RegionReport;
}

export function RegionReportPanel() {
  const [status, setStatus] = useState<PanelStatus>("loading");
  const [report, setReport] = useState<RegionReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function run() {
      setStatus("loading");
      setError(null);
      try {
        const response = await fetch("/api/reports/regions", {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload = (await response.json()) as RegionReportPayload;
        if (!response.ok || !payload.ok || !payload.data) {
          throw new Error(payload.error ?? `HTTP ${response.status}`);
        }
        if (!active) return;
        setReport(payload.data);
        setStatus("ready");
      } catch (cause) {
        if (!active || (cause as Error)?.name === "AbortError") return;
        setError(cause instanceof Error ? cause.message : String(cause));
        setStatus("error");
      }
    }

    void run();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  if (status === "loading") {
    return (
      <p className="rounded-2xl border border-black/10 px-4 py-6 text-sm text-zinc-500 dark:border-white/10 dark:text-zinc-400">
        Cargando el informe regional…
      </p>
    );
  }

  if (status === "error") {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-red-500/20 bg-red-500/5 px-4 py-6 text-sm dark:border-red-500/20">
        <p className="text-red-600 dark:text-red-400">
          No se pudo cargar el informe: {error}
        </p>
        <p className="text-zinc-500 dark:text-zinc-400">
          Verifica que la base esté migrada y poblada (<code>npm run migrate</code>).
        </p>
      </div>
    );
  }

  return report ? <RegionReportView report={report} /> : null;
}
