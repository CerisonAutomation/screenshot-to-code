import type { NextConfig } from "next";

// The dev server blocks unknown cross-origin HMR requests. Set
// ALLOWED_DEV_ORIGINS (comma-separated hostnames) when you open `next dev`
// through a tunnel or preview proxy. Production builds are not affected.
const allowedDevOrigins = (process.env.ALLOWED_DEV_ORIGINS ?? "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

// Every route in this app is static. Set NEXT_STATIC_EXPORT=1 to write a plain
// `out/` folder for static hosts (GitHub Pages, Cloudflare assets, any CDN).
// Normal `next build` / `next start` keeps the standard Next.js server.
const isStaticExport = process.env.NEXT_STATIC_EXPORT === "1";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(isStaticExport ? { output: "export", images: { unoptimized: true } } : {}),
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  // Transformers.js and ONNX Runtime are loaded only inside a browser worker.
  // Keeping them external to the server bundle avoids native/WASM bundling issues.
  serverExternalPackages: ["@huggingface/transformers", "onnxruntime-web"],
  turbopack: {
    resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"],
  },
  ...(isStaticExport
    ? {}
    : {
        async headers() {
          return [
            {
              source: "/(.*)",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
              ],
            },
          ];
        },
      }),
};

export default nextConfig;
