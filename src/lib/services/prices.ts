import { CkanConnector } from "@/lib/connectors";

/**
 * Basic-grain wholesale prices from the SENACYT CKAN datastore
 * ("Precios al mayorista de productos agropecuarios e hidrobiológicos").
 *
 * The datastore rows expose: Actor, Peridiocidad, Mercado, Producto, Medida,
 * Fecha, Moneda, Precio. We keep only basic grains (maize, beans, rice) measured
 * per quintal, which is the unit used across the economic model.
 */

export const BASIC_GRAIN_KEYWORDS = ["maiz", "maíz", "frijol", "arroz"];

export interface PriceResource {
  resourceId: string;
  name: string | null;
}

export interface AgriPriceRecord {
  resourceId: string;
  market: string | null;
  actor: string | null;
  product: string;
  measure: string;
  price: number;
  currency: string | null;
  periodicity: string | null;
  observedAt: string;
}

/** Datastore-active price resources already registered by the CKAN sync. */
export async function listPriceResources(): Promise<PriceResource[]> {
  const connector = CkanConnector.forPortal("senacyt");
  const dataset = await connector.getPackageDetails(
    "precios-al-mayorista-de-productos-agropecuarios-e-hidrobiologicos",
  );
  const resources = (dataset.resources ?? [])
    .filter((resource) => resource.datastore_active || /202[3-5].*\.csv$/i.test(resource.name ?? ""))
    .sort((a, b) => (b.name ?? "").localeCompare(a.name ?? ""))
    .slice(0, 12);
  return resources.map((resource) => ({ resourceId: resource.id, name: resource.name ?? null }));
}

function isBasicGrain(product: string): boolean {
  const normalized = product.toLowerCase();
  return BASIC_GRAIN_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function toNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(String(value).replaceAll(",", "").trim());
  return Number.isFinite(parsed) ? parsed : null;
}

function toText(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/** Fetches basic-grain prices from every provided datastore resource. */
export async function fetchAgriPrices(
  resources: PriceResource[],
): Promise<AgriPriceRecord[]> {
  const connector = CkanConnector.forPortal("senacyt");
  const records: AgriPriceRecord[] = [];

  for (const resource of resources) {
    try {
      const { records: rows } = await connector.datastoreSearch(
        resource.resourceId,
        { limit: 1000 },
      );
      for (const row of rows) {
        const product = toText(row.Producto);
        if (!product || !isBasicGrain(product)) continue;
        const price = toNumber(row.Precio);
        if (price === null) continue;
        const fecha = toText(row.Fecha) ?? toText(row.Año) ?? toText(row.Anio);
        records.push({
          resourceId: resource.resourceId,
          market: toText(row.Mercado),
          actor: toText(row.Actor),
          product,
          measure: toText(row.Medida) ?? "",
          price,
          currency: toText(row.Moneda),
          periodicity: toText(row.Peridiocidad),
          observedAt: fecha ? fecha.slice(0, 10) : "1900-01-01",
        });
      }
    } catch {
      // Skip resources that are unavailable or not queryable via the datastore.
    }
  }

  return records;
}
