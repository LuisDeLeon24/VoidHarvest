export type GaezCropCode = "MAIZ" | "BEAN" | "COFF" | "SUGC" | "CASV" | "BANA";
export type GaezWaterManagement = "LRLM" | "HRLM" | "LILM" | "HILM";

export type GaezCropResult = {
  crop: { code: GaezCropCode; name: string };
  suitabilityIndex: number | null;
  attainableYieldKgHa: number | null;
  cropWaterDeficitMm: number | null;
  ybi: number | null;
  quality: "available" | "no_data";
};

export type GaezPointResult = {
  version: "5";
  period: "HP0120";
  climate: "AGERA5";
  scenario: "HIST";
  waterManagement: GaezWaterManagement;
  resolution: "30 arc-seconds (~1 km)";
  units: {
    suitabilityIndex: "GAEZ published index";
    attainableYield: "kg/ha (crop-specific GAEZ basis)";
    cropWaterDeficit: "mm/crop cycle";
    ybi: "actual yield / GAEZ attainable yield";
  };
  actualYieldKgHa: number | null;
  crops: GaezCropResult[];
};
