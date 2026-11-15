import type { CkanPackage, CkanPortal, CkanSearchResult } from "@/types";
import { fetchJson } from "./http";

/** CKAN action API base URLs for the public portals used by this project. */
export const CKAN_PORTALS: Record<CkanPortal, string> = {
  senacyt: "https://catalogo.senacyt.gob.gt/api/3/action",
  ine: "https://datos.ine.gob.gt/api/3/action",
};

interface CkanActionResponse<T> {
  success: boolean;
  result: T;
}

/** Public CKAN portals can be slow; allow more time than the default. */
const CKAN_TIMEOUT_MS = 60_000;

export interface DatastoreSearchParams {
  limit?: number;
  offset?: number;
  q?: string;
}

/** Client for standard CKAN action APIs (portal agnostic). */
export class CkanConnector {
  constructor(private readonly baseUrl: string) {}

  static forPortal(portal: CkanPortal): CkanConnector {
    return new CkanConnector(CKAN_PORTALS[portal]);
  }

  async listPackages(): Promise<string[]> {
    const data = await fetchJson<CkanActionResponse<string[]>>(
      `${this.baseUrl}/package_list`,
      { timeoutMs: CKAN_TIMEOUT_MS },
    );
    return data.result;
  }

  async getPackageDetails(packageId: string): Promise<CkanPackage> {
    const url = new URL(`${this.baseUrl}/package_show`);
    url.searchParams.set("id", packageId);
    const data = await fetchJson<CkanActionResponse<CkanPackage>>(
      url.toString(),
      { timeoutMs: CKAN_TIMEOUT_MS },
    );
    return data.result;
  }

  async searchPackages(
    query: string,
    rows = 20,
    fq?: string,
  ): Promise<CkanSearchResult> {
    const url = new URL(`${this.baseUrl}/package_search`);
    if (query) url.searchParams.set("q", query);
    if (fq) url.searchParams.set("fq", fq);
    url.searchParams.set("rows", String(rows));
    const data = await fetchJson<CkanActionResponse<CkanSearchResult>>(
      url.toString(),
      { timeoutMs: CKAN_TIMEOUT_MS },
    );
    return data.result;
  }

  async datastoreSearch(
    resourceId: string,
    params: DatastoreSearchParams = {},
  ): Promise<{
    records: Record<string, unknown>[];
    total: number;
    fields: string[];
  }> {
    const url = new URL(`${this.baseUrl}/datastore_search`);
    url.searchParams.set("resource_id", resourceId);
    if (params.limit !== undefined) {
      url.searchParams.set("limit", String(params.limit));
    }
    if (params.offset !== undefined) {
      url.searchParams.set("offset", String(params.offset));
    }
    if (params.q) url.searchParams.set("q", params.q);

    const data = await fetchJson<
      CkanActionResponse<{
        records: Record<string, unknown>[];
        total: number;
        fields?: { id: string; type?: string }[];
      }>
    >(url.toString(), { timeoutMs: CKAN_TIMEOUT_MS });

    return {
      records: data.result.records,
      total: data.result.total,
      fields: (data.result.fields ?? [])
        .map((field) => field.id)
        .filter((id) => id !== "_id"),
    };
  }
}
