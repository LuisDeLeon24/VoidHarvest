import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: ["192.168.1.72"],
  cacheComponents: true,
  partialPrefetching: true,
  outputFileTracingIncludes: {
    "/api/nasa/smap": ["./data/smap/jocotenango-spl4smgp-008-2025-q1.csv"],
  },
  /**
   * The earlier mill/ERP prototype is out of the product. Its routes still exist in the repo but are not
   * reachable: every visit lands on the decision platform overview.
   */
  async redirects() {
    const erpRoutes = [
      "/app/profitability",
      "/app/metrics",
      "/app/erosion",
      "/app/farms/new",
      "/app/irrigation",
      "/app/compliance/:path*",
      "/app/traceability",
      "/app/quality",
      "/app/catalogs/:path*",
    ];
    return erpRoutes.map((source) => ({ source, destination: "/app", permanent: false }));
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
