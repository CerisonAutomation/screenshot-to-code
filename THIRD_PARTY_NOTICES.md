# Third-party notices

Screenshot to Code is released under the MIT License (see `LICENSE`), © 2026 CerisonAutomation. It depends on the following third-party software, assets and model terms. Only permissively licensed code is used. Full license texts ship inside each npm package under `node_modules/<package>/` and in the upstream repositories.

## Default model weights (not bundled)

- **Model**: `LiquidAI/LFM2.5-VL-450M-ONNX`, revision `95c283d4497a56477a83177079fa6b7121abb1b1` on Hugging Face.
- **License**: LFM Open License v1.0 — https://www.liquid.ai/lfm-license. The license permits free commercial use below 10 million USD annual revenue and has other terms. It is not an OSI-approved license.
- **Distribution**: The weights are **not** included in this repository or deployed site. The browser downloads them directly from Hugging Face when the user runs the local model. Your use of the weights is governed by the LFM Open License.

## Assets and code adapted from other projects

- **Feather Icons** — GitHub mark SVG path in `components/github-icon.tsx`. MIT License, Copyright (c) 2013-2023 Cole Bemis, https://feathericons.com. Full notice:

  > The MIT License (MIT)
  >
  > Copyright (c) 2013-2023 Cole Bemis
  >
  > Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
  >
  > The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
  >
  > THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

- **Sample gallery mockups** in `public/samples/` are original SVG illustrations created for this project.
- **No code** is copied from any audited screenshot-to-code repository. See `docs/REPO_AUDIT.md`.

## Upstream workarounds

`scripts/patch-transformers.mjs` modifies installed packages locally at install/dev/build time. It does not redistribute them and is idempotent.

1. **`@huggingface/transformers` 4.3.2** (`dist/transformers.web.js`): sets `TensorOpRegistry.session_options.executionProviders = ['wasm']` so tiny helper ONNX ops (image resize) run on WASM instead of ignoring the chosen device. Reference: https://github.com/huggingface/transformers.js/issues/1806 (issue open and PR #1807 unmerged as of 2026-12-15; `4.3.2` is the latest stable release).
2. **`onnxruntime-web`** (`dist/ort.webgpu.bundle.min.mjs`): replaces the static `new URL("ort-wasm-simd-threaded.asyncify.wasm", import.meta.url).href` reference with the pinned jsDelivr URL (`https://cdn.jsdelivr.net/npm/onnxruntime-web@<version>/dist/ort-wasm-simd-threaded.asyncify.wasm`). Transformers.js already loads the ORT WASM and `.mjs` runtime from jsDelivr at runtime via `wasmPaths`, so this only stops bundlers from emitting an unused 25.6 MiB asset.

## JavaScript dependencies

| Package | Version | License | Role |
| --- | --- | --- | --- |
| next | 16.5.1 | MIT | App Router framework |
| react / react-dom | 19.3.1 | MIT | UI runtime |
| tailwindcss / @tailwindcss/postcss | 4.3.5 | MIT | Styling and build |
| @tailwindcss/browser | 4.3.5 | MIT | Preview and exported-HTML Tailwind runtime |
| @huggingface/transformers | 4.3.2 | Apache-2.0 | Local VLM inference API |
| onnxruntime-web | 1.31.0-dev.20260914-8d85527a0 | MIT | WebGPU/WASM execution backend (via transformers.js) |
| onnxruntime-common | 1.30.0 | MIT | Shared ORT types (via transformers.js) |
| @radix-ui/react-dialog | 1.3.4 | MIT | Accessible dialog primitive |
| @radix-ui/react-switch | 1.4.4 | MIT | Accessible switch primitive |
| @radix-ui/react-tabs | 1.2.4 | MIT | Accessible tabs primitive |
| @radix-ui/react-tooltip | 1.4.4 | MIT | Accessible tooltip primitive |
| class-variance-authority | 0.7.1 | Apache-2.0 | Variant styling helper |
| clsx | 2.1.1 | MIT | Class name helper |
| tailwind-merge | 3.7.3 | MIT | Tailwind class merge helper |
| lucide-react | 1.92.0 | ISC | Interface icons |
| linkedom | ^0.18.15 | ISC | DOM parsing in Node scripts and tests |
| @fontsource-variable/geist | 5.3.1 | OFL-1.1 | UI sans font |
| @fontsource-variable/geist-mono | 5.3.1 | OFL-1.1 | UI mono font |
| @fontsource-variable/newsreader | 5.3.1 | OFL-1.1 | Editorial serif font |

### Build and test tooling

| Package | Version | License |
| --- | --- | --- |
| typescript | ^5.9.3 | Apache-2.0 |
| eslint / eslint-config-next | ^10.17.0 / 16.5.1 | MIT |
| vitest | 5.1.2 | MIT |
| jsdom | 31.3.0 | MIT |
| fake-indexeddb | 6.2.9 | Apache-2.0 |
| tsx | 4.23.16 | MIT |
| @types/node, @types/react, @types/react-dom | ^24.10.0, 19.3.4, 19.3.0 | MIT |

Apache-2.0 license text: https://www.apache.org/licenses/LICENSE-2.0. OFL-1.1 license text: https://openfontlicense.org. ISC and MIT texts are provided in the respective packages.

## Notices for exported user output

Exported HTML files load the Tailwind CSS browser runtime from jsDelivr (`@tailwindcss/browser@4.3.5`, MIT). The in-app preview serves the same runtime from this site's own `/vendor/tailwindcss-browser.js` copy.

## Trademarks

Liquid AI, Hugging Face, OpenAI, Next.js and other names are trademarks of their respective owners. This project is independent and not affiliated with or endorsed by them.
