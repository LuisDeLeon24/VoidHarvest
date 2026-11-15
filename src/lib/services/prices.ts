import { CkanConnector } from "@/lib/connectors";
import { getPool } from "@/lib/db/pool";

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
  const pool = getPool();
  const { rows } = await pool.query<{ resource_id: string; name: string | null }>(
    `select r.resource_id, r.name
       from ckan_resources r
       join ckan_packages p
         on p.package_id = r.package_id and p.portal = r.portal
      where r.portal = 'senacyt'
        and r.datastore_active
        and p.title ilike '%precios al mayorista%'
      order by r.resource_id`,
  );
  return rows.map((row) => ({ resourceId: row.resource_id, name: row.name }));
}

function isBasicGrain(product: string): boolean {
  const normalized = product.toLowerCase();
  return BASIC_GRAIN_KEYWORDS.some((keyword) => normalized.includes(keyword));
}

function toNumber(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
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
        const fecha = toText(row.Fecha);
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
