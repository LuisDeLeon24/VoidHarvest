import { inflateRawSync } from "node:zlib";

import { searchDatasetAssets } from "./cmr";
import { fetchEarthdataBytes, requireEarthdataToken } from "./earthdata";
import { ApiError } from "./http";

function extractHgtFromZip(zipBytes: ArrayBuffer): Buffer {
  const zip = Buffer.from(zipBytes);
  let eocd = -1;
  const earliest = Math.max(0, zip.length - 65_557);
  for (let offset = zip.length - 22; offset >= earliest; offset -= 1) {
    if (zip.readUInt32LE(offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0) throw new ApiError(502, "SRTM_INVALID_ZIP", "NASA returned an invalid SRTM archive.");

  const entryCount = zip.readUInt16LE(eocd + 10);
  let cursor = zip.readUInt32LE(eocd + 16);
  for (let index = 0; index < entryCount; index += 1) {
    if (zip.readUInt32LE(cursor) !== 0x02014b50) break;
    const method = zip.readUInt16LE(cursor + 10);
    const compressedSize = zip.readUInt32LE(cursor + 20);
    const nameLength = zip.readUInt16LE(cursor + 28);
    const extraLength = zip.readUInt16LE(cursor + 30);
    const commentLength = zip.readUInt16LE(cursor + 32);
    const localOffset = zip.readUInt32LE(cursor + 42);
    const filename = zip.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    if (filename.toLowerCase().endsWith(".hgt")) {
      const localNameLength = zip.readUInt16LE(localOffset + 26);
      const localExtraLength = zip.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = zip.subarray(start, start + compressedSize);
      if (method === 0) return Buffer.from(compressed);
      if (method === 8) return inflateRawSync(compressed);
      throw new ApiError(502, "SRTM_UNSUPPORTED_COMPRESSION", `Unsupported ZIP compression method ${method}.`);
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  throw new ApiError(502, "SRTM_HGT_MISSING", "The SRTM archive does not contain an HGT elevation tile.");
}

function sampleHgt(hgt: Buffer, lat: number, lon: number): {
  elevationMeters: number;
  slopeDegrees: number;
  tile: string;
} {
  const samplesPerSide = Math.sqrt(hgt.length / 2);
  if (!Number.isInteger(samplesPerSide) || (samplesPerSide !== 3601 && samplesPerSide !== 1201)) {
    throw new ApiError(502, "SRTM_INVALID_TILE", "The SRTM HGT tile has an unexpected size.");
  }

  const tileLat = Math.floor(lat);
  const tileLon = Math.floor(lon);
  const row = Math.max(0, Math.min(samplesPerSide - 1, Math.round((tileLat + 1 - lat) * (samplesPerSide - 1))));
  const col = Math.max(0, Math.min(samplesPerSide - 1, Math.round((lon - tileLon) * (samplesPerSide - 1))));
  const read = (y: number, x: number): number => hgt.readInt16BE((y * samplesPerSide + x) * 2);
  const elevation = read(row, col);
  const north = read(Math.max(0, row - 1), col);
  const south = read(Math.min(samplesPerSide - 1, row + 1), col);
  const west = read(row, Math.max(0, col - 1));
  const east = read(row, Math.min(samplesPerSide - 1, col + 1));
  if ([elevation, north, south, west, east].some((value) => value === -32768)) {
    throw new ApiError(404, "SRTM_NO_ELEVATION", "SRTM has no elevation value for this point.");
  }

  const stepDegrees = 1 / (samplesPerSide - 1);
  const dx = 111_320 * Math.cos((lat * Math.PI) / 180) * stepDegrees;
  const dy = 110_574 * stepDegrees;
  const dzdx = (east - west) / (2 * dx);
  const dzdy = (south - north) / (2 * dy);
  const slopeDegrees = (Math.atan(Math.hypot(dzdx, dzdy)) * 180) / Math.PI;
  const tile = `${tileLat >= 0 ? "N" : "S"}${String(Math.abs(tileLat)).padStart(2, "0")}${tileLon >= 0 ? "E" : "W"}${String(Math.abs(tileLon)).padStart(3, "0")}`;
  return { elevationMeters: elevation, slopeDegrees: Math.round(slopeDegrees * 100) / 100, tile };
}

export async function getTerrainSample(lat: number, lon: number) {
  const token = requireEarthdataToken();
  const search = await searchDatasetAssets({ datasetId: "srtm", lat, lon, limit: 1 });
  const asset = search.assets.find((candidate) => candidate.filename.toLowerCase().endsWith(".hgt.zip"));
  if (!asset) throw new ApiError(404, "SRTM_TILE_NOT_FOUND", "CMR has no SRTM tile for this location.");
  const bytes = await fetchEarthdataBytes(asset.url, token);
  return {
    ...sampleHgt(extractHgtFromZip(bytes), lat, lon),
    source: "NASA SRTMGL1 v003",
    resolution: "1 arc-second (~30 m)",
  };
}
