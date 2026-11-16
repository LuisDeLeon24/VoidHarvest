import type { Metadata } from "next";
import Link from "next/link";
import { Reveal } from "@/components/landing/Reveal";
import { TechChapter, TechnicalStory } from "@/components/technical/TechnicalStory";

export const metadata: Metadata = {
  title: "Technical Background",
  description:
    "How VoidHarvest joins a field station in Jocotenango, NASA and Copernicus services, Guatemalan open data, AquaCrop, and a soil-moisture model trained on SMAP.",
};

type FormulaSource = {
  label: string;
  href: string;
};

const formulaSources = {
  fao56: {
    label: "FAO, Crop evapotranspiration, Irrigation and Drainage Paper 56",
    href: "https://www.fao.org/3/x0490e/x0490e00.htm",
  },
  aquastat: {
    label: "FAO AQUASTAT, irrigation water requirements",
    href: "https://www.fao.org/aquastat/en/data-analysis/irrig-water-use/irrig-water-requirement/",
  },
  soilgrids: {
    label: "ISRIC SoilGrids documentation",
    href: "https://docs.isric.org/globaldata/soilgrids/",
  },
  soilgridsFaq: {
    label: "SoilGrids FAQ: layers, units and depths",
    href: "https://docs.isric.org/globaldata/soilgrids/SoilGrids_faqs_01.html",
  },
  renard: {
    label: "Renard et al. (1997), USDA Agriculture Handbook 703",
    href: "https://agris.fao.org/search/en/records/647396d5e01106880098030a",
  },
  cfr: {
    label: "7 CFR 610.12, equations for soil loss by water",
    href: "https://www.law.cornell.edu/cfr/text/7/610.12",
  },
  modis: {
    label: "ORNL DAAC, MODIS and VIIRS land-product subsets",
    href: "https://modis.ornl.gov/data/modis_webservice.html",
  },
  hls: {
    label: "NASA Harmonized Landsat Sentinel-2",
    href: "https://www.earthdata.nasa.gov/data/projects/hls",
  },
  srtm: {
    label: "NASA SRTM Global 1 arc second V003",
    href: "https://data.nasa.gov/dataset/nasa-shuttle-radar-topography-mission-global-1-arc-second-v003-e47e1",
  },
  bouroncle: {
    label: "Bouroncle et al. (2016), Climatic Change 141, adaptive capacity in Central America",
    href: "https://doi.org/10.1007/s10584-016-1792-0",
  },
} satisfies Record<string, FormulaSource>;

const formulas: {
  symbol: string;
  name: string;
  equation: string;
  note: string;
  sources?: FormulaSource[];
}[] = [
  {
    symbol: "D_clim",
    name: "Climate water balance",
    equation: "Σ(P − ET0)",
    note: "mm. More negative means more climate pressure. It is not water in the soil and not irrigation. Crop evapotranspiration is ETc = Kc × ET0.",
    sources: [formulaSources.fao56, formulaSources.aquastat],
  },
  {
    symbol: "AI",
    name: "Aridity index",
    equation: "ΣP / ΣET0",
    note: "Lower means a drier climate. It does not, by itself, pick a crop.",
    sources: [formulaSources.fao56],
  },
  {
    symbol: "CDD_max",
    name: "Longest dry spell",
    equation: "days with P < 1 mm",
    note: "A missing day breaks the spell. It is not treated as a dry day. The 1 mm threshold is conventional.",
  },
  {
    symbol: "R_heavy",
    name: "Heavy-rain days",
    equation: "count(P ≥ 25 mm)",
    note: "A storm signal. It is not observed erosion and it is not the RUSLE rainfall factor R.",
    sources: [formulaSources.renard, formulaSources.cfr],
  },
  {
    symbol: "GDD",
    name: "Growing degree days",
    equation: "Σ max(0, T* − 10°C)",
    note: "Temperatures clipped between 10°C and 30°C. Thresholds are generic until a variety is named.",
  },
  {
    symbol: "PAWC",
    name: "Available water",
    equation: "texture → mm/m",
    note: "SoilGrids estimate, about 250 m. A map prediction, not a sample from the pit.",
    sources: [formulaSources.soilgrids, formulaSources.soilgridsFaq],
  },
  {
    symbol: "SOC",
    name: "Organic carbon, 0–30 cm",
    equation: "thickness × density × SOC",
    note: "t/ha from the 0–5, 5–15 and 15–30 cm layers. Needs a local check.",
    sources: [formulaSources.soilgrids, formulaSources.soilgridsFaq],
  },
  {
    symbol: "ΔNDVI",
    name: "Greenness anomaly",
    equation: "last − mean of the window",
    note: "MODIS at 250 m, HLS at 30 m if MODIS fails and an Earthdata token is set. Greenness is not yield.",
    sources: [formulaSources.modis, formulaSources.hls],
  },
];

const formulaReferences: FormulaSource[] = [
  formulaSources.fao56,
  formulaSources.aquastat,
  formulaSources.soilgrids,
  formulaSources.soilgridsFaq,
  formulaSources.renard,
  formulaSources.cfr,
  formulaSources.modis,
  formulaSources.hls,
  formulaSources.srtm,
  formulaSources.bouroncle,
];

const services = [
  { name: "NASA POWER", detail: "Rain, temperature and the Hargreaves ET0 behind formulas 1–5. About a 0.5° cell. No token." },
  { name: "MODIS via ORNL", detail: "NDVI and EVI every 16 days at 250 m. The direct route can time out. Formulas then try HLS." },
  { name: "NASA HLS", detail: "30 m NDVI from Sentinel-2 harmonized reflectance. Needs EARTHDATA_TOKEN. Clouds can leave few clear pixels." },
  { name: "SoilGrids", detail: "Clay, sand, silt, carbon, pH and bulk density. Not a NASA product and not a field sample." },
  { name: "SMAP L4 sample", detail: "Bundled AppEEARS point for Jocotenango, January–March 2025, every 3 hours. 9 km, m³/m³. It does not feed the formulas." },
  { name: "SRTM", detail: "Elevation and a neighbor-pixel slope at about 30 m. Needs Earthdata. Slope alone is not RUSLE." },
  { name: "ECOSTRESS", detail: "Land-surface temperature and daily ET from Collection 3. Targeted instrument, so an empty window is normal. Optional water-stress index uses POWER ET0." },
  { name: "FAO GAEZ v5", detail: "Suitability, attainable yield and crop water deficit for maize, bean, coffee, sugarcane, cassava and banana. Historical 2001–2020, about 1 km." },
  { name: "AquaCrop", detail: "Twenty seasons, 2004–2023, for the maize preset. Avocado and lime are annual proxies, not validated tree models." },
  { name: "Soil-moisture model", detail: "Predicts m³/m³ for one 9 km Jocotenango pixel from five POWER inputs. Hold-out error 0.070, R² 0.29. Not a yield projection." },
  { name: "Copernicus", detail: "Sentinel-2 scene search is public. NDVI statistics need a Sentinel Hub client. ERA5 is an async climate job at 0.25° and needs a CDS key." },
  { name: "NASA GIBS", detail: "A PNG for looking, including NDVI and IMERG rain pictures. A 200 response can still be an empty image." },
  { name: "CMR catalog", detail: "Finds granules for SMAP, GPM, GLDAS, GEDI and others. Listing a file is not the same as reading its variables." },
];

const localFeeds = [
  { name: "HDX", detail: "Guatemala agriculture metadata and price or production file links." },
  { name: "SENACYT / MAGA", detail: "Wholesale prices, costs, land-use zoning and organic-operator lists." },
  { name: "INE", detail: "Reference prices, CPI, food balance sheets, land access and the 2019 agricultural survey." },
  { name: "IDEG / SEGEPLAN", detail: "WFS layers for basic grains, soils, land cover and climate-hazard overlap. Municipal, not a single parcel." },
  { name: "Supabase", detail: "Postgres and PostGIS store the ingest. Public read. Sync writes stay on the server." },
];

const money: {
  name: string;
  equation: string;
  note: string;
  sources?: FormulaSource[];
}[] = [
  { name: "Gross margin", equation: "Σ (yield × price × area − cost)", note: "Real 2024 quetzales. Quintales and manzanas are converted before multiplying." },
  { name: "NPV, BCR, IRR, EAA", equation: "discounted inflows and outflows", note: "Compares a short grain cycle with a longer perennial one. IRR can have more than one root, so NPV and the annual equivalent lead." },
  { name: "Risk-adjusted margin", equation: "expected margin − λ × volatility", note: "Exposure is the share of crop land overlapping drought, flood or landslide polygons. Loss rates are assumptions, not layers." },
  {
    name: "Sustainability score",
    equation: "weighted, min-max indicators in [0, 1]",
    note: "Soil, forest, inputs, climate exposure, and food access. A high income term can hide soil damage. Water is omitted because those layers are not ingested. The same weighted form is used for municipal adaptive capacity in Central America.",
    sources: [formulaSources.bouroncle],
  },
];

const modelFeatures = ["7-day rain", "30-day rain", "Temperature", "Reference ET0", "Day of year"];

const notYet = [
  "GLDAS, GEDI and GRACE are catalogued in CMR. Their files are not decoded.",
  "Live SMAP, GPM and VIIRS values are not extracted. The soil-moisture card uses the bundled 2025 sample.",
  "RUSLE erosion stays uncalculated until local rain, soil and cover factors exist.",
  "GAEZ future climates, municipal summaries and extra crops are outside this route.",
  "ERA5 returns a job and, when it finishes, a point series. It is not a field forecast.",
];

export default function TechnicalBackgroundPage() {
  return (
    <>
      <div className="hero-glow">
        <div className="mx-auto max-w-6xl px-5 py-14 md:py-20">
          <p className="text-[11.5px] font-semibold uppercase tracking-[0.2em] text-harvest">Technical background</p>
          <h1 className="mt-3 max-w-3xl text-[34px] font-light leading-tight text-ink md:text-[48px]">
            From a soil pit in Jocotenango to a number you can check
          </h1>
          <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-ink-soft md:text-[17px]">
            VoidHarvest keeps two kinds of evidence apart. One is what the team measures in the orchard. The other is
            what NASA, Copernicus, FAO and Guatemalan open data say about the same place. A custom model predicts soil
            moisture for the 9 km pixel, in the same units as SMAP. When a source fails, the screen says so.
          </p>
        </div>
      </div>

      <TechnicalStory>
        <TechChapter id="place" kicker="01 / 08" title="One point, on purpose">
          <p>
            The case-study farm is in Jocotenango, Sacatepéquez, near Antigua. NASA and FAO routes accept a latitude
            and longitude, and fall back to 14.5861, −90.8031 when both are omitted.
          </p>
          <p>That point is a grid cell, not the outline of the parcel. A 9 km SMAP value and a 30 m slope answer different questions.</p>
        </TechChapter>
        <TechChapter id="pit" kicker="02 / 08" title="The measurement satellites cannot take">
          <p>
            The station sits in a dug pit with probes and a tape, so depth is part of the reading. Surface moisture is
            what a satellite can approach. Roots live further down.
          </p>
          <p>Decision screens still plan a second reading at 30 cm. Until those points are stored, the zone view stays a demonstration.</p>
        </TechChapter>
        <TechChapter id="team" kicker="03 / 08" title="The visit is the case study">
          <p>
            On the morning of 15 November 2026, Pablo Polanco (Kiwi), Benjamín Cardona and Luis De León measured three
            quadrants: milpa, avocado and lemon. One hole each, next to the roots of that crop.
          </p>
        </TechChapter>
        <TechChapter id="station" kicker="04 / 08" title="A station, not a dashboard">
          <p>
            A microcontroller next to the pit streams soil moisture and temperature to a laptop. The log is the ground
            check: a percent and a degree, taken where the hole is.
          </p>
          <p>Those rows are local evidence. They are not copied from SMAP, and SMAP is not copied from them.</p>
        </TechChapter>
        <TechChapter id="log" kicker="05 / 08" title="Record the place with the value">
          <p>
            Someone writes the reading down beside the pit. Later it can be compared with the satellite window for the
            same dates. Disagreement is a result, not a bug to hide.
          </p>
        </TechChapter>
        <TechChapter id="ph" kicker="06 / 08" title="How the pH screen is read">
          <p>
            Each cup is a composite from one quadrant. There is no pH meter. Two reagents decide the band: a sodium
            bicarbonate solution, and acetic acid from vinegar.
          </p>
          <p>
            Bicarbonate that fizzes means the soil is acidic enough to release carbon dioxide. Vinegar that fizzes
            means carbonates are present, the alkaline side of the screen. Silence on both sides, or only a weak foam
            at the edge, is read as near neutral. A clear fizz on one side and none on the other picks that side.
          </p>
          <p>The rule turns a reaction into a band. It does not return a decimal. The band for each cup is further down.</p>
        </TechChapter>
        <TechChapter id="flow" kicker="07 / 08" title="What the sketch is pointing at">
          <p>
            NASA, ESA, local catalogs and other public sets enter the backend. A database holds the Guatemalan ingest.
            AquaCrop projects about twenty seasons. Next.js is the seam to the screens.
          </p>
          <p>
            The custom model on that sketch predicts soil moisture, not a crop score. It learns five POWER inputs and
            is checked against SMAP. AquaCrop remains the twenty-season crop projection.
          </p>
        </TechChapter>
        <TechChapter id="satellite" kicker="08 / 08" title="A picture is not a statistic">
          <p>
            NASA GIBS returns a PNG, here an NDVI snapshot around the point. It is for looking. Pixel means, trends
            and quality flags come from MODIS, HLS or Sentinel Hub.
          </p>
          <p>Successful image responses can still be empty if that layer has no pixels for the date.</p>
        </TechChapter>
      </TechnicalStory>

      <section className="bg-surface-sidebar py-24 md:py-32" aria-labelledby="ph-results-title">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Field pH</p>
            <h2 id="ph-results-title" className="mt-3 max-w-3xl text-[32px] font-light leading-tight text-ink md:text-[40px]">
              What each cup did
            </h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-ink-soft">
              One composite per quadrant, 15 November 2026. The bands come from the bicarbonate and vinegar rule above.
              They are a field screen, not a laboratory pH.
            </p>
          </Reveal>
          <ul className="mt-10 grid gap-4 md:grid-cols-3">
            <li>
              <Reveal>
                <article className="neu-raised h-full p-5">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">C1 · Milpa</p>
                  <h3 className="mt-2 text-[20px] font-medium text-ink">Slightly acid to neutral</h3>
                  <p className="mt-2 font-mono text-[13px] text-harvest">about 6.5–7.0</p>
                  <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
                    Bicarbonate stayed quiet. Vinegar made a small foam at the edges, without a strong fizz.
                  </p>
                </article>
              </Reveal>
            </li>
            <li>
              <Reveal delay={0.06}>
                <article className="neu-raised h-full p-5">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">C2 · Avocado</p>
                  <h3 className="mt-2 text-[20px] font-medium text-ink">Slightly acid</h3>
                  <p className="mt-2 font-mono text-[13px] text-harvest">below 6.0</p>
                  <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
                    Bicarbonate bubbled clearly. Vinegar did not react.
                  </p>
                </article>
              </Reveal>
            </li>
            <li>
              <Reveal delay={0.12}>
                <article className="neu-raised h-full p-5">
                  <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">C3 · Lemon</p>
                  <h3 className="mt-2 text-[20px] font-medium text-ink">Neutral</h3>
                  <p className="mt-2 font-mono text-[13px] text-harvest">around 7.0</p>
                  <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">
                    Bicarbonate stayed quiet. Vinegar made a surface foam, not a violent fizz. That can sit from
                    neutral toward slightly alkaline.
                  </p>
                </article>
              </Reveal>
            </li>
          </ul>
        </div>
      </section>

      <section className="bg-surface-base py-24 md:py-32" aria-labelledby="path-title">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 lg:grid-cols-[0.8fr_1.2fr]">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Request path</p>
            <h2 id="path-title" className="mt-3 text-[32px] font-light leading-tight text-ink md:text-[40px]">
              One client, then a fallback
            </h2>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="space-y-4 text-[16px] leading-relaxed text-ink-soft">
              <p>
                The landing and the farm screens read through <span className="text-ink">src/lib/data/client.ts</span>.
                Environment, planting windows, elevation and rotation yields ask the live bundle first. Zones, the
                written case study and the explanations stay local, because no service covers them.
              </p>
              <p>
                The live read is cached for about an hour so the public pages can prerender. It asks POWER, the SMAP
                sample, MODIS, SRTM, ECOSTRESS, GAEZ and AquaCrop together. A failed theme keeps its demonstration
                card. A null is left null. It is not turned into zero.
              </p>
              <p>
                API answers use <span className="text-ink">ok</span>, <span className="text-ink">meta</span>,{" "}
                <span className="text-ink">sources</span> and <span className="text-ink">data</span>. Partial failures
                land in <span className="text-ink">layerErrors</span>. Tokens never ship to the browser.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-surface-sidebar py-24 md:py-32" aria-labelledby="formula-title">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Formulas</p>
            <h2 id="formula-title" className="mt-3 max-w-3xl text-[32px] font-light leading-tight text-ink md:text-[40px]">
              Eight indicators you can recompute
            </h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-ink-soft">
              <span className="text-ink">GET /api/formulas</span> builds these for a window of up to 366 days. ET0 is
              Hargreaves–Samani from POWER temperature, latitude and extraterrestrial radiation, as set out for
              limited climate data in{" "}
              <a
                href={formulaSources.fao56.href}
                target="_blank"
                rel="noreferrer"
                className="focus-ring rounded-sm text-ink underline underline-offset-2"
              >
                FAO Irrigation and Drainage Paper 56
              </a>
              . Status is calculated, estimate, partial, or unavailable.
            </p>
          </Reveal>
          <ul className="mt-10 grid gap-4 md:grid-cols-2">
            {formulas.map((item, index) => (
              <li key={item.symbol}>
                <Reveal delay={Math.min(index, 4) * 0.05}>
                  <article className="neu-raised h-full p-5">
                    <p className="font-mono text-[13px] text-harvest">{item.symbol}</p>
                    <h3 className="mt-1 text-[18px] font-medium text-ink">{item.name}</h3>
                    <p className="mt-2 font-mono text-[13px] text-ink-soft">{item.equation}</p>
                    <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">{item.note}</p>
                    {item.sources ? (
                      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-muted">
                        {item.sources.map((source, sourceIndex) => (
                          <span key={source.href}>
                            {sourceIndex > 0 ? " · " : null}
                            <a
                              href={source.href}
                              target="_blank"
                              rel="noreferrer"
                              className="focus-ring rounded-sm underline underline-offset-2 hover:text-ink"
                            >
                              {source.label}
                            </a>
                          </span>
                        ))}
                      </p>
                    ) : null}
                  </article>
                </Reveal>
              </li>
            ))}
          </ul>
          <Reveal>
            <p className="mt-8 max-w-3xl text-[15px] leading-relaxed text-ink-soft">
              A rotation index can weight water, soil, greenness and erosion across scenarios the caller sends. It does
              not invent the scenarios. The weighted min-max form follows{" "}
              <a
                href={formulaSources.bouroncle.href}
                target="_blank"
                rel="noreferrer"
                className="focus-ring rounded-sm text-ink underline underline-offset-2"
              >
                Bouroncle et al. (2016)
              </a>
              . The weights are a VoidHarvest proposal. RUSLE, A = R × K × LS
              × C × P, is written down and not computed. The equation is{" "}
              <a
                href={formulaSources.renard.href}
                target="_blank"
                rel="noreferrer"
                className="focus-ring rounded-sm text-ink underline underline-offset-2"
              >
                Renard et al. (1997)
              </a>{" "}
              and{" "}
              <a
                href={formulaSources.cfr.href}
                target="_blank"
                rel="noreferrer"
                className="focus-ring rounded-sm text-ink underline underline-offset-2"
              >
                7 CFR 610.12
              </a>
              .{" "}
              <a
                href={formulaSources.srtm.href}
                target="_blank"
                rel="noreferrer"
                className="focus-ring rounded-sm text-ink underline underline-offset-2"
              >
                SRTM
              </a>{" "}
              slope is only the start of LS.
            </p>
          </Reveal>
          <Reveal>
            <div className="mt-12 max-w-3xl">
              <h3 className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Sources</h3>
              <ol className="mt-4 space-y-2 text-[14px] leading-relaxed text-ink-soft">
                {formulaReferences.map((source) => (
                  <li key={source.href}>
                    <a
                      href={source.href}
                      target="_blank"
                      rel="noreferrer"
                      className="focus-ring rounded-sm underline underline-offset-2 hover:text-ink"
                    >
                      {source.label}
                    </a>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-[13px] leading-relaxed text-ink-muted">
                Longest dry spell and growing degree days use the thresholds written on the cards. Those cutoffs stay
                conventional until a variety and a local guide name them.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="py-24 md:py-32" aria-labelledby="model-title">
        <div className="mx-auto grid max-w-6xl items-start gap-12 px-5 lg:grid-cols-[1fr_1fr]">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Custom model</p>
            <h2 id="model-title" className="mt-3 text-[32px] font-light leading-tight text-ink md:text-[40px]">
              Soil moisture, in SMAP units
            </h2>
            <div className="mt-5 space-y-4 text-[16px] leading-relaxed text-ink-soft">
              <p>
                The custom model predicts volumetric soil moisture: cubic metres of water per cubic metre of soil.
                That is the same measure SMAP reports. It does not rank crops and it does not project a yield.
              </p>
              <p>
                Training used one pixel about 9 km across, centered on Jocotenango at 14.58, −90.74, with daily rows
                from 2023 through November 2026. The label is the real SMAP moisture. The five inputs are built from
                NASA POWER daily climate: 7-day rain, 30-day rain, temperature, reference evapotranspiration and the
                day of the year.
              </p>
              <p>
                The last 102 days were held out of training. Mean error there was 0.070 m³/m³ and R² was 0.29. It is a
                first version, and it is not precise. The simulation page asks it for the latest POWER day. AquaCrop,
                on that same page, is still the twenty-season crop projection.
              </p>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="neu-raised p-6">
              <p className="text-[12px] font-semibold uppercase tracking-[0.16em] text-ink-muted">Features in the matrix</p>
              <ul className="mt-4 flex flex-wrap gap-2">
                {modelFeatures.map((feature) => (
                  <li key={feature} className="rounded-full bg-surface-inset px-3 py-1.5 text-[13px] text-ink">
                    {feature}
                  </li>
                ))}
              </ul>
              <p className="mt-6 font-mono text-[13px] leading-relaxed text-ink-soft">
                moisture = model(rain 7d, rain 30d, temperature, ET0, day of year)
              </p>
              <p className="mt-4 text-[14px] leading-relaxed text-ink-soft">
                Held-out error 0.070 m³/m³, R² 0.29. The service also asks for NDVI and slope; this model does not use
                them, so the call sends zero.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-surface-sidebar py-24 md:py-32" aria-labelledby="services-title">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Satellite and models</p>
            <h2 id="services-title" className="mt-3 max-w-3xl text-[32px] font-light leading-tight text-ink md:text-[40px]">
              What each service is allowed to claim
            </h2>
          </Reveal>
          <ul className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {services.map((item, index) => (
              <li key={item.name}>
                <Reveal delay={Math.min(index, 5) * 0.04}>
                  <article className="h-full border border-black/10 bg-surface-base p-5">
                    <h3 className="text-[16px] font-medium text-ink">{item.name}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-ink-soft">{item.detail}</p>
                  </article>
                </Reveal>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="py-24 md:py-32" aria-labelledby="guatemala-title">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Guatemala</p>
            <h2 id="guatemala-title" className="mt-3 max-w-3xl text-[32px] font-light leading-tight text-ink md:text-[40px]">
              Open records, then the money math
            </h2>
            <p className="mt-4 max-w-2xl text-[16px] leading-relaxed text-ink-soft">
              HDX, SENACYT, INE and IDEG stay out of the NASA adapters. They feed the data explorer and the regional
              report. Prices are deflated to 2024 quetzales with the INE CPI.
            </p>
          </Reveal>
          <ul className="mt-8 grid gap-3 md:grid-cols-2">
            {localFeeds.map((item) => (
              <li key={item.name} className="flex gap-4 py-3">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-harvest" aria-hidden="true" />
                <p className="text-[15px] leading-relaxed text-ink-soft">
                  <span className="font-medium text-ink">{item.name}. </span>
                  {item.detail}
                </p>
              </li>
            ))}
          </ul>
          <ul className="mt-8 grid gap-4 md:grid-cols-2">
            {money.map((item, index) => (
              <li key={item.name}>
                <Reveal delay={index * 0.05}>
                  <article className="neu-raised h-full p-5">
                    <h3 className="text-[18px] font-medium text-ink">{item.name}</h3>
                    <p className="mt-2 font-mono text-[13px] text-ink-soft">{item.equation}</p>
                    <p className="mt-3 text-[14px] leading-relaxed text-ink-soft">{item.note}</p>
                    {item.sources ? (
                      <p className="mt-3 text-[12.5px] leading-relaxed text-ink-muted">
                        {item.sources.map((source) => (
                          <a
                            key={source.href}
                            href={source.href}
                            target="_blank"
                            rel="noreferrer"
                            className="focus-ring rounded-sm underline underline-offset-2 hover:text-ink"
                          >
                            {source.label}
                          </a>
                        ))}
                      </p>
                    ) : null}
                  </article>
                </Reveal>
              </li>
            ))}
          </ul>
          <Reveal>
            <p className="mt-8 text-[15px] leading-relaxed text-ink-soft">
              <Link href="/datos" className="focus-ring rounded-sm text-ink underline">
                Data explorer
              </Link>
              {" · "}
              <Link href="/informes" className="focus-ring rounded-sm text-ink underline">
                Regional report
              </Link>
              {" · "}
              <Link href="/simulacion" className="focus-ring rounded-sm text-ink underline">
                AquaCrop
              </Link>
              {" · "}
              <Link href="/validacion-global" className="focus-ring rounded-sm text-ink underline">
                GAEZ and ECOSTRESS check
              </Link>
              {" · "}
              <Link href="/case-study" className="focus-ring rounded-sm text-ink underline">
                Case study
              </Link>
            </p>
          </Reveal>
        </div>
      </section>

      <section className="bg-surface-base pb-24 md:pb-32" aria-labelledby="limits-title">
        <div className="mx-auto max-w-6xl px-5">
          <Reveal>
            <p className="text-[12px] font-semibold uppercase tracking-[0.22em] text-harvest">Limits</p>
            <h2 id="limits-title" className="mt-3 text-[32px] font-light leading-tight text-ink md:text-[40px]">
              Catalogued is not calculated
            </h2>
          </Reveal>
          <ul className="mt-8 max-w-3xl space-y-3">
            {notYet.map((line) => (
              <li key={line} className="text-[15px] leading-relaxed text-ink-soft">
                {line}
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
