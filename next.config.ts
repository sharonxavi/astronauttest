import type { NextConfig } from "next";

/**
 * GitHub Pages serves a project site from `https://<user>.github.io/<repo>/`,
 * so the app has to be built aware of that prefix or every asset 404s. The repo
 * name is read from the environment the workflow already provides, which keeps
 * the value correct without hard-coding it here.
 *
 * A user site (`<user>.github.io`) and a custom domain both serve from the
 * root, so those get no prefix.
 */
const repo = process.env.GITHUB_REPOSITORY?.split("/")[1] ?? "";
const isUserSite = repo.endsWith(".github.io");
const basePath = process.env.GITHUB_ACTIONS && repo && !isUserSite ? `/${repo}` : "";

const nextConfig: NextConfig = {
  // The project sits outside the nearest parent lockfile; pin the workspace root
  // so Turbopack stops inferring the home directory.
  turbopack: { root: __dirname },

  // Every route is prerendered and there is no server-side work, so ship a plain
  // static bundle: no functions, no runtime, just files on a CDN.
  output: "export",

  // Static hosts serve /path as /path/index.html.
  trailingSlash: true,

  basePath,
  assetPrefix: basePath || undefined,

  // Exposed to the client so raw `public/` paths (the models and the Draco
  // decoder) can be prefixed too. Next only rewrites its own bundle URLs.
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
