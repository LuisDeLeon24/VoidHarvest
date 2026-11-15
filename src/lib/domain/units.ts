/**
 * Unit conversions for Guatemalan agricultural data.
 *
 * Local series frequently use the *quintal* (qq) and the *manzana* (mz);
 * all calculations in the pipeline are done in tonnes (t) and hectares (ha).
 */

/** 1 quintal = 100 lb = 45.3592 kg = 0.0453592 t. */
export const QUINTAL_TO_TONNE = 0.0453592;

/** 1 manzana ≈ 0.6987 ha (10,000 varas²). */
export const MANZANA_TO_HECTARE = 0.6987;

/** Real (constant) price base year used by INE's CPI series. */
export const CPI_BASE_YEAR = 2024;

export function quintalesToTonnes(quintales: number): number {
  return quintales * QUINTAL_TO_TONNE;
}

export function tonnesToQuintales(tonnes: number): number {
  return tonnes / QUINTAL_TO_TONNE;
}

export function manzanasToHectares(manzanas: number): number {
  return manzanas * MANZANA_TO_HECTARE;
}

export function hectaresToManzanas(hectares: number): number {
  return hectares / MANZANA_TO_HECTARE;
}

/** Converts a yield expressed as quintales per manzana to tonnes per hectare. */
export function quintalPerManzanaToTonnePerHectare(
  quintalesPerManzana: number,
): number {
  return quintalesToTonnes(quintalesPerManzana) / MANZANA_TO_HECTARE;
}

/**
 * Deflates a nominal value to a base year using INE CPI index values
 * (e.g. `ipc-por-producto-ano-2024-100-0`): `real = nominal × (ipc_base / ipc_t)`.
 */
export function deflateToBaseYear(
  nominal: number,
  ipcBase: number,
  ipcCurrent: number,
): number {
  if (ipcCurrent === 0) {
    throw new Error("Cannot deflate using a CPI index value of 0.");
  }
  return nominal * (ipcBase / ipcCurrent);
}
