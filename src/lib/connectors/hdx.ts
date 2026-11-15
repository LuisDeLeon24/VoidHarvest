import type { HdxDataset } from "@/types";
import { fetchJson } from "./http";

const HDX_BASE_URL = "https://data.humdata.org/api/3/action";

interface CkanActionResponse<T> {
  success: boolean;
  result: T;
}

interface PackageSearchResult {
  count: number;
  results: HdxDataset[];
}

/** Client for the Humanitarian Data Exchange (CKAN) API. */
export class HdxConnector {
  constructor(private readonly baseUrl: string = HDX_BASE_URL) {}

  async searchDatasets(query: string, rows = 20): Promise<HdxDataset[]> {
    const url = new URL(`${this.baseUrl}/package_search`);
    url.searchParams.set("q", query);
    url.searchParams.set("rows", String(rows));

    const data = await fetchJson<CkanActionResponse<PackageSearchResult>>(
      url.toString(),
    );
    return data.result.results;
  }

  async searchGuatemalaDatasets(rows = 20): Promise<HdxDataset[]> {
    return this.searchDatasets("guatemala", rows);
  }

  async getDataset(id: string): Promise<HdxDataset> {
    const url = new URL(`${this.baseUrl}/package_show`);
    url.searchParams.set("id", id);
    const data = await fetchJson<CkanActionResponse<HdxDataset>>(
      url.toString(),
    );
    return data.result;
  }

  /** Downloads a resource, returning JSON when possible and raw text otherwise. */
  async fetchResource(url: string): Promise<unknown> {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch HDX resource: ${url}`);
    }
    const contentType = response.headers.get("content-type") ?? "";
    return contentType.includes("application/json")
      ? await response.json()
      : await response.text();
  }
}
