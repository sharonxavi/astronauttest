import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The project sits outside the nearest parent lockfile; pin the workspace root
  // so Turbopack stops inferring the home directory.
  turbopack: { root: __dirname },

  // Every route is prerendered and there is no server-side work, so ship a plain
  // static bundle: no functions, no runtime, just files on a CDN.
  output: "export",

  // Static hosts serve /path as /path/index.html.
  trailingSlash: true,
};

export default nextConfig;
