import type { CkanPackage, HdxDataset, WfsLayer } from "@/types";
import { CkanConnector, HdxConnector, WfsConnector } from "@/lib/connectors";
import {
  AGRONOMY_ORGS,
  HDX_AGRONOMY_QUERY,
  isAgronomyHdxDataset,
  isAgronomyInePackage,
  isAgronomyLayer,
  isAgronomyOrg,
} from "@/lib/domain/agronomy";

/** Network helpers that return only agronomy-relevant records per source. */

export async function fetchHdxAgronomy(rows = 20): Promise<HdxDataset[]> {
  const connector = new HdxConnector();
  const pageSize = Math.min(Math.max(rows * 4, 20), 100);
  const datasets = await connector.searchDatasets(HDX_AGRONOMY_QUERY, pageSize);
  return datasets.filter(isAgronomyHdxDataset).slice(0, rows);
}

export async function fetchSenacytAgronomy(rows = 50): Promise<CkanPackage[]> {
  const connector = CkanConnector.forPortal("senacyt");
  const fq = `organization:${AGRONOMY_ORGS[0]}`;
  const result = await connector.searchPackages("", rows, fq);
  return result.results.filter((pkg) =>
    isAgronomyOrg(pkg.organization?.name),
  );
}

export async function fetchIneAgronomy(): Promise<CkanPackage[]> {
  const connector = CkanConnector.forPortal("ine");
  const names = await connector.listPackages();
  const targets = names.filter((name) =>
    isAgronomyInePackage({ name, id: name }),
  );

  const packages: CkanPackage[] = [];
  for (const name of targets) {
    try {
      packages.push(await connector.getPackageDetails(name));
    } catch {
      // Skip packages that are temporarily unavailable on the INE portal.
    }
  }
  return packages;
}

export async function listAgronomyLayers(): Promise<WfsLayer[]> {
  const layers = await new WfsConnector().listLayers();
  return layers.filter(isAgronomyLayer);
}
