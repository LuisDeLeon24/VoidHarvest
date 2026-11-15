import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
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
