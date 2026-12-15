import { copyFile, mkdir, stat } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

async function exists(path) {
  try {
    await stat(path);
    return true;
  } catch {
    return false;
  }
}

async function copyIfPresent(from, to) {
  if (!(await exists(from))) {
    console.warn(`[vendor] skip missing ${from}`);
    return;
  }
  await mkdir(dirname(to), { recursive: true });
  await copyFile(from, to);
  console.log(`[vendor] ${to.replace(root + "/", "")}`);
}

const tailwindCandidates = [
  "node_modules/@tailwindcss/browser/dist/index.global.js",
  "node_modules/@tailwindcss/browser/dist/index.js",
];

for (const candidate of tailwindCandidates) {
  if (await exists(resolve(root, candidate))) {
    await copyIfPresent(
      resolve(root, candidate),
      resolve(root, "public/vendor/tailwindcss-browser.js"),
    );
    break;
  }
}

// ONNX Runtime Web's WASM runtime is loaded from the CDN pinned by
// Transformers.js. The model weights are cached by the browser after the
// first download, and keeping the runtime out of the repo avoids a 28 MB
// binary file and deployment size limits.
