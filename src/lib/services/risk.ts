import { getPool } from "@/lib/db/pool";

/**
 * Spatial climate-risk exposure from PostGIS.
 *
 * For each municipality it computes the share of basic-grain area that overlaps a
 * hazard layer: `p_{m,s} = area(crop ∩ hazard) / area(crop)`, bounded to [0, 1].
 */

export const DEFAULT_HAZARD_LAYERS = [
  "indicadores_cc:areas_agricolas_deslizamientos",
  "indicadores_cc:areas_agricolas_inundaciones",
] as const;

export const DEFAULT_CROP_LAYER = "fisico_natural:agri_granos_basicos";

export interface RiskExposure {
  codigo_mun: string;
  municipio: string | null;
  hazard: string;
  exposure: number;
}

export async function computeRiskExposure(
  hazardLayers: readonly string[] = DEFAULT_HAZARD_LAYERS,
  cropLayer: string = DEFAULT_CROP_LAYER,
): Promise<RiskExposure[]> {
  const pool = getPool();
  const { rows } = await pool.query<RiskExposure>(
    `with crop as (
       select properties->>'codigo_mun' as codigo_mun,
              properties->>'municipio' as municipio,
              geom
       from spatial_features
       where layer = $2
     ),
     base as (
       select codigo_mun,
              max(municipio) as municipio,
              sum(ST_Area(geom::geography)) as total_m2
       from crop
       group by codigo_mun
     )
     select b.codigo_mun,
            b.municipio,
            h.layer as hazard,
            coalesce(
              least(
                1.0,
                coalesce(
                  sum(ST_Area(ST_Intersection(c.geom, h.geom)::geography)),
                  0
                ) / nullif(b.total_m2, 0)
              ),
              0
            )::float8 as exposure
     from base b
     join crop c on c.codigo_mun = b.codigo_mun
     join spatial_features h on h.layer = any($1)
     group by b.codigo_mun, b.municipio, b.total_m2, h.layer
     order by b.codigo_mun, h.layer`,
    [hazardLayers as string[], cropLayer],
  );
  return rows;
}
