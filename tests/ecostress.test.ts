import assert from "node:assert/strict";
import test from "node:test";

import {
  CLOUD_ASSET_SUFFIX,
  ET_ASSET_SUFFIX,
  LST_ASSET_SUFFIX,
  QC_ASSET_SUFFIX,
  computeRwsi,
  evaluateEtSample,
  evaluateLstSample,
  kelvinToCelsius,
  selectEcostressAsset,
} from "../src/lib/nasa/ecostress";
import type { DataAsset } from "../src/lib/nasa/cmr";

const assets: DataAsset[] = [
  { filename: "ECO_scene_cloud.tif", url: "https://example.test/cloud.tif", format: "tif" },
  { filename: "ECO_scene_LST.tif", url: "https://example.test/lst.tif", format: "tif" },
  { filename: "ECO_scene_QC.tif", url: "https://example.test/qc.tif", format: "tif" },
  { filename: "ECO_scene_ETdaily.tif", url: "https://example.test/et.tif", format: "tif" },
  { filename: "ECO_scene_LST_err.tif", url: "https://example.test/error.tif", format: "tif" },
];

test("selects each requested ECOSTRESS TIFF suffix without matching related bands", () => {
  assert.equal(selectEcostressAsset(assets, LST_ASSET_SUFFIX)?.filename, "ECO_scene_LST.tif");
  assert.equal(selectEcostressAsset(assets, ET_ASSET_SUFFIX)?.filename, "ECO_scene_ETdaily.tif");
  assert.equal(selectEcostressAsset(assets, CLOUD_ASSET_SUFFIX)?.filename, "ECO_scene_cloud.tif");
  assert.equal(selectEcostressAsset(assets, QC_ASSET_SUFFIX)?.filename, "ECO_scene_QC.tif");
  assert.equal(selectEcostressAsset(assets, "_missing.tif"), undefined);
});

test("converts V003 L2T native Kelvin to Celsius without a scale factor", () => {
  assert.equal(kelvinToCelsius(300), 300 - 273.15);
});

test("masks cloudy, fill and unusable QC pixels while retaining valid LST", () => {
  assert.deepEqual(evaluateLstSample({ lstKelvin: 300, cloud: 0, qc: 0 }), {
    lstC: 26.85,
    quality: "clear",
  });
  assert.equal(evaluateLstSample({ lstKelvin: 300, cloud: 1, qc: 0 }).quality, "masked");
  assert.equal(evaluateLstSample({ lstKelvin: 300, cloud: 255, qc: 0 }).quality, "masked");
  assert.equal(evaluateLstSample({ lstKelvin: 300, cloud: 0, qc: 3 }).quality, "masked");
  assert.deepEqual(evaluateLstSample({ lstKelvin: Number.NaN, cloud: 0, qc: 0 }), {
    lstC: null,
    quality: "no_data",
  });
  assert.equal(evaluateLstSample({ lstKelvin: -9999, cloud: 0, qc: 0, noData: -9999 }).quality, "no_data");
});

test("masks cloud and fill pixels in ET", () => {
  assert.deepEqual(evaluateEtSample({ etMmDay: 4.25, cloud: 0 }), {
    etMmDay: 4.25,
    quality: "clear",
  });
  assert.equal(evaluateEtSample({ etMmDay: 4.25, cloud: 1 }).quality, "masked");
  assert.equal(evaluateEtSample({ etMmDay: Number.NaN, cloud: 0 }).quality, "no_data");
  assert.equal(evaluateEtSample({ etMmDay: -9999, cloud: 0 }).quality, "no_data");
  assert.equal(evaluateEtSample({ etMmDay: 0, cloud: 0, noData: 0 }).quality, "no_data");
});

test("computes RWSI and clamps it to the unit interval", () => {
  assert.equal(computeRwsi(3, 5), 0.4);
  assert.equal(computeRwsi(8, 5), 0);
  assert.equal(computeRwsi(0, 5), 1);
  assert.equal(computeRwsi(3, 0), null);
  assert.equal(computeRwsi(null, 5), null);
});
