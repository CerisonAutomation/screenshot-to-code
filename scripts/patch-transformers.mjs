// Build-time workarounds for @huggingface/transformers 4.3.2 and onnxruntime-web.
//
// 1. TensorOpRegistry helper sessions (transformers.js#1806)
//    TensorOpRegistry creates tiny helper ONNX sessions (Resize, MatMul, ...)
//    with empty session options. ONNX Runtime Web then prefers WebGPU for them,
//    which can fail (for example on the LFM2.5-VL image resize) and cannot be
//    configured because TensorOpRegistry is not exported. Pin these helper ops
//    to WASM in the installed browser build.
//
// 2. Bundled ORT WASM asset
//    Transformers.js already points ONNX Runtime at the jsDelivr-hosted WASM
//    at runtime (wasmPaths in transformers.web.js). The onnxruntime-web
//    WebGPU bundle still contains a static `new URL("...asyncify.wasm",
//    import.meta.url)` reference, so bundlers emit a 25.6 MiB asset that
//    nothing fetches at runtime. Replace that reference with the CDN URL so
//    bundlers do not emit the file (this also keeps hosts with a 25 MiB
//    per-asset limit, such as Cloudflare Workers assets, deployable).
//
// The script is idempotent and runs before dev, before build, and after install.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const nodeModules = path.join(root, "node_modules");
let changed = false;

// ---------------------------------------------------------------------------
// 1. Transformers.js helper ops -> WASM
// ---------------------------------------------------------------------------
const transformersPath = path.join(nodeModules, "@huggingface", "transformers", "dist", "transformers.web.js");
if (existsSync(transformersPath)) {
  const MARKER = "// screenshot-to-code patch";
  const source = readFileSync(transformersPath, "utf8");
  const before = `var TensorOpRegistry = class {
  static session_options = {
    // TODO: Allow for multiple execution providers
    // executionProviders: ['webgpu'],
  };`;
  const after = `var TensorOpRegistry = class {
  static session_options = {
    ${MARKER}: pin helper ops to WASM (transformers.js#1806).
    executionProviders: ['wasm'],
  };`;
  if (!source.includes(MARKER)) {
    if (source.includes(before)) {
      writeFileSync(transformersPath, source.replace(before, after));
      changed = true;
    } else {
      console.warn(
        "patch-transformers: TensorOpRegistry snippet not found. The installed @huggingface/transformers version may already contain a fix; leaving it unchanged.",
      );
    }
  }
}

// ---------------------------------------------------------------------------
// 2. Keep the ORT WASM out of the bundle; it is loaded from jsDelivr at runtime
// ---------------------------------------------------------------------------
const ortDir = path.join(nodeModules, "onnxruntime-web");
const ortBundlePath = path.join(ortDir, "dist", "ort.webgpu.bundle.min.mjs");
const ortPackagePath = path.join(ortDir, "package.json");
if (existsSync(ortBundlePath) && existsSync(ortPackagePath)) {
  const ortVersion = JSON.parse(readFileSync(ortPackagePath, "utf8")).version;
  const cdnUrl = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ortVersion}/dist/ort-wasm-simd-threaded.asyncify.wasm`;
  const needle = 'new URL("ort-wasm-simd-threaded.asyncify.wasm",import.meta.url).href';
  const ortSource = readFileSync(ortBundlePath, "utf8");
  if (ortSource.includes(needle)) {
    writeFileSync(ortBundlePath, ortSource.replaceAll(needle, JSON.stringify(cdnUrl)));
    changed = true;
  } else if (!ortSource.includes(cdnUrl)) {
    console.warn(
      "patch-transformers: onnxruntime-web static WASM reference not found. A newer version may have changed it; leaving it unchanged.",
    );
  }
}

if (changed) {
  console.log("Patched local Transformers.js / onnxruntime-web builds for browser use.");
}
