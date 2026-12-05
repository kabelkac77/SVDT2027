import type { NextConfig } from "next";
import path from "node:path";
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";
if (basePath && !/^\/[a-z0-9-]+$/.test(basePath)) {
  throw new Error(
    "NEXT_PUBLIC_BASE_PATH must be a single lowercase path segment",
  );
}
const staticExport = process.env.SVDT_STATIC_EXPORT === "true";
const config: NextConfig = {
  basePath,
  ...(staticExport
    ? { output: "export", trailingSlash: true, distDir: ".next-export" }
    : {}),
  // The development badge covers the first mobile navigation button.
  devIndicators: false,
  poweredByHeader: false,
  turbopack: { root: path.resolve(import.meta.dirname, "..") },
};
export default config;
