/**
 * Prefix for files served from `public/`.
 *
 * GitHub Pages serves a project site from `/<repo>/`, not the domain root.
 * Next rewrites its own bundle URLs for that, but not raw strings like
 * "/models/astronaut.glb", so those have to be prefixed by hand or they 404 in
 * production while working perfectly on localhost.
 */
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export const asset = (path: string) => `${BASE}${path}`;
