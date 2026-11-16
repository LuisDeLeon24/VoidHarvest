import type { GeoJsonFeatureCollection, WfsLayer } from "@/types";
import { fetchJsonInsecure, fetchTextInsecure } from "./http";

/**
 * Geoserver OGC WFS endpoint for the Guatemalan Spatial Data Infrastructure
 * (IDEG, SEGEPLAN). The CONAP geoportal referenced in early notes is offline.
 */
export const IDEG_WFS_ENDPOINT =
  "https://ideg.segeplan.gob.gt/geoserver/ows";

interface FetchLayerOptions {
  /** WFS 1.1.0 uses `maxFeatures`; 0 or undefined means no limit. */
  maxFeatures?: number;
  /** GeoServer paging offset supported by IDEG's WFS endpoint. */
  startIndex?: number;
  /** Optional GeoServer CQL filter to keep regional extracts small. */
  cqlFilter?: string;
}

/** Client for OGC WFS services that return GeoJSON. */
export class WfsConnector {
  constructor(private readonly endpoint: string = IDEG_WFS_ENDPOINT) {}

  async fetchGeoJsonLayer(
    typeName: string,
    { maxFeatures = 0, startIndex = 0, cqlFilter }: FetchLayerOptions = {},
  ): Promise<GeoJsonFeatureCollection> {
    const url = new URL(this.endpoint);
    url.searchParams.set("service", "WFS");
    url.searchParams.set("version", "1.1.0");
    url.searchParams.set("request", "GetFeature");
    url.searchParams.set("typeName", typeName);
    url.searchParams.set("outputFormat", "application/json");
    // Force lat/lon so geometries can be stored as SRID 4326 in PostGIS.
    url.searchParams.set("srsName", "EPSG:4326");
    if (maxFeatures > 0) {
      url.searchParams.set("maxFeatures", String(maxFeatures));
    }
    if (startIndex > 0) {
      url.searchParams.set("startIndex", String(startIndex));
    }
    if (cqlFilter) url.searchParams.set("CQL_FILTER", cqlFilter);

    return fetchJsonInsecure<GeoJsonFeatureCollection>(url.toString(), {
      timeoutMs: 60_000,
    });
  }

  /** Lists published feature types (layers) from GetCapabilities. */
  async listLayers(): Promise<WfsLayer[]> {
    const url = new URL(this.endpoint);
    url.searchParams.set("service", "WFS");
    url.searchParams.set("version", "1.1.0");
    url.searchParams.set("request", "GetCapabilities");

    const xml = await fetchTextInsecure(url.toString(), { timeoutMs: 60_000 });
    const names = new Set<string>();
    for (const match of xml.matchAll(/<Name>([^<]+)<\/Name>/g)) {
      const name = match[1].trim();
      if (name.includes(":")) names.add(name);
    }
    return [...names].sort().map((name) => ({ name }));
  }
}
