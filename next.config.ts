import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Plain static files in out/, published to GitHub Pages by .github/workflows/deploy.yml.
  // (Cache Components and Partial Prefetching are not supported with static export.)
  output: "export",
  // Shown in the footer as "Last updated": the time of each build/deploy.
  env: {
    LAST_UPDATED: new Date().toISOString(),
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
