import type { CkanPackage, HdxDataset, WfsLayer } from "@/types";

/** Pure, network-free rules that decide what counts as agronomy data. */

/** SENACYT organizations whose datasets are relevant to agronomy. */
export const AGRONOMY_ORGS = [
  "ministerio-de-agricultura-ganaderia-y-alimentacion",
] as const;

/** INE package slugs relevant to agronomy (yields, prices, food balance). */
export const INE_AGRONOMY_SLUGS = [
  "hoja-de-balance-de-alimentos-hba",
  "hoja-de-balance-de-alimentos-hba-actualizacion-2024",
  "precios-de-referencia",
  "precios-promedio-canasta-basica-alimentaria",
  "indice-de-precios-al-por-mayor",
  "ipc-por-producto-ano-2024-100-0",
  "exportaciones-ano-2022",
  "importaciones-ano-2022",
  "destace",
  "8-acceso-a-la-tierra",
  "8-acceso-a-la-tierra-2024",
  "costos-de-la-cba-urbana-y-rural",
  "encasba-2019",
  "base-de-datos-de-incentivos-inab",
] as const;

/** IDEG WFS layers that describe crops, soils, land use or livestock. */
export const WFS_AGRONOMY_LAYER_PATTERNS: RegExp[] = [
  /^fisico_natural:agri_granos_basicos$/i,
  /^fisico_natural:ganaderia_pasto_cultivado$/i,
  /^fisico_natural:clasificacion_tierras_capacidad_uso_/i,
  /^fisico_natural:cobertura_vegetal_uso_tierra_/i,
  /^fisico_natural:suelo_nivel_orden_/i,
  /^fisico_natural:zonificacion_tierras_/i,
  /^fisico_natural:bosques_uso_tierra_/i,
  /^indicadores_cc:agricultura_/i,
  /^indicadores_cc:areas_agricolas_/i,
  /^indicadores_cc:areas_ganaderas_/i,
  /^indicadores_cc:agri_/i,
  /^indicadores_cc:potencial_forestal_/i,
  /^pder_chixoy:uso_suelo$/i,
];

/** Server-side query used to bias HDX results toward agronomy. */
export const HDX_AGRONOMY_QUERY = "guatemala agriculture";

/** Keyword stems matched against HDX titles, notes and tags. */
export const AGRONOMY_KEYWORDS = [
  "agricultur",
  "agricola",
  "agrícola",
  "agropecuar",
  "agro",
  "cultivo",
  "cosecha",
  "siembra",
  "grano",
  "maiz",
  "maíz",
  "frijol",
  "cafe",
  "café",
  "suelo",
  "riego",
  "fertiliz",
  "plaga",
  "ganader",
  "pecuar",
  "pasto",
  "forraje",
  "alimentar",
  "rendimiento",
  "crop",
  "harvest",
  "livestock",
  "agriculture",
  "soil",
  "irrigation",
  "fertilizer",
  "maize",
  "coffee",
  "grain",
  "beans",
  "food security",
] as const;

export function isAgronomyText(text: string | null | undefined): boolean {
  if (!text) return false;
  const value = text.toLowerCase();
  return AGRONOMY_KEYWORDS.some((keyword) => value.includes(keyword));
}

export function isAgronomyOrg(
  organization: string | null | undefined,
): boolean {
  if (!organization) return false;
  return (AGRONOMY_ORGS as readonly string[]).includes(organization);
}

export function isAgronomyLayer(layer: WfsLayer | string): boolean {
  const name = typeof layer === "string" ? layer : layer.name;
  return WFS_AGRONOMY_LAYER_PATTERNS.some((pattern) => pattern.test(name));
}

export function isAgronomyInePackage(
  pkg: Pick<CkanPackage, "name" | "id">,
): boolean {
  const slug = pkg.name ?? pkg.id;
  return (INE_AGRONOMY_SLUGS as readonly string[]).includes(slug);
}

export function isAgronomyHdxDataset(
  dataset: Pick<HdxDataset, "title" | "notes" | "tags">,
): boolean {
  const tagText = (dataset.tags ?? []).map((tag) => tag.name).join(" ");
  return (
    isAgronomyText(dataset.title) ||
    isAgronomyText(dataset.notes) ||
    isAgronomyText(tagText)
  );
}
