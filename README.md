# Screenshot to Code

Turn a UI screenshot into working **React + Tailwind** and **HTML + Tailwind** code — by default with a quantized vision-language model that runs entirely in your browser. No API key, no account, and no server-side inference.

![Screenshot to Code landing page](docs/screenshots/landing.webp)

![Studio with a finished local generation](docs/screenshots/result.webp)

_The result screenshot shows a real generation from the local `LFM2.5-VL-450M` model in the CPU/WASM engine (1,484 tokens, 19m 27s). Its output is a usable rough draft, not pixel-perfect production UI._

## Features

- **Upload any way you like** — click, drag and drop, or paste from the clipboard. Bundled sample mockups let you try it without a file.
- **Fully local by default** — `@huggingface/transformers` 4.3.2 runs `LiquidAI/LFM2.5-VL-450M-ONNX` inside a Web Worker. WebGPU is tried first; if it fails at runtime, the app retries once in a fresh WASM-only worker and tells you why. No API key needed.
- **Honest progress and errors** — per-file download counts, bytes, percentage, GPU/WASM status, cache notices and clear failure messages. Inference runs off the main thread so the page stays responsive.
- **Two output tabs** — React + Tailwind (download as `.tsx`) and HTML + Tailwind, each with copy and download.
- **Live sandboxed preview** — `sandbox="allow-scripts allow-forms allow-modals"` iframe with a desktop/mobile toggle. The sandbox is not a network-isolation boundary; generated markup can still reference external assets or form destinations. Treat the output as untrusted until reviewed.
- **Iterative English edits** — after the first draft, ask for changes such as "make the button bigger" or "use a dark theme". Each successful edit becomes a new draft and history version.
- **Local history** — drafts and thumbnails live in IndexedDB/localStorage in your browser. The optional hosted generation mode sends the screenshot and prompt to your configured provider.
- **Optional advanced endpoint** — an off-by-default OpenAI-compatible endpoint for people who want a stronger hosted model. Never required, disabled until you configure it.
- **CLI** — `audit`, `models` and `generate` commands for the same workflow from a terminal.

## Quick start

Requires **Node.js 22.22.2+, 24.15+ or 26+** (the locked test tooling requires a newer runtime than Next.js itself). Node.js 26.15.1 is the pinned CI runtime.

```bash
npm ci
npm run dev
# open http://localhost:3000
```

Production build:

```bash
npm run build
npm run start
```

The first local generation downloads about **770 MiB** of quantized weights from Hugging Face plus the ONNX Runtime WASM runtime from jsDelivr. The browser caches files it can; large caches can be evicted under storage pressure and re-downloaded. Use a Chromium-based browser with WebGPU for the fastest path. The WASM fallback works without WebGPU but is slow (about 1–2 tokens per second on the test machine).

The normal `npm ci`/`npm install` runs `scripts/patch-transformers.mjs`. See [Upstream workarounds](#upstream-workarounds) for what it changes locally.

## Model

Default: **[`LiquidAI/LFM2.5-VL-450M-ONNX`](https://huggingface.co/LiquidAI/LFM2.5-VL-450M-ONNX)**, pinned to revision `95c283d4497a56477a83177079fa6b7121abb1b1`.

| Backend | vision_encoder | embed_tokens | decoder_model_merged | Weight total |
| --- | --- | --- | --- | ---: |
| WebGPU | `fp16` | `fp16` | `q4` | 804,013,654 B (≈ 767 MiB) |
| WASM | `q4` | `fp32` | `q4` | 809,765,602 B (≈ 772 MiB) |

Tokenizer, config and image processor add about 5 MB. The UI shows **~770 MiB** for the first download.

- **Licence**: LFM Open License v1.0 — free commercial use below 10M USD annual revenue, plus other terms; **not OSI-approved**. The weights are downloaded from Hugging Face at runtime and are **not** redistributed in this repo or site. Link and disclosure appear in the UI footer, upload studio and [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
- **Why this model**: it is the strongest Transformers.js-ready vision-language model we found at build time that fits a browser tab: under 1 GB of weights, per-component 4-bit decoder quantization, browser image processor and a working WASM path. Larger 2B–4B models roughly quadruple download and memory; hosted models such as Claude or GPT-4o are stronger but need keys and a server round trip. The optional advanced endpoint covers that case.
- **Honest limit**: 450M parameters is not a frontier VLM. It handles simple editorial and marketing layouts; dense dashboards, small text and precise spacing will lose fidelity. No quantitative benchmark against other browser VLMs was run.

Full rationale, sizes and runtime findings: [docs/MODEL_CHOICE.md](docs/MODEL_CHOICE.md).

## Architecture

```mermaid
flowchart LR
  UI[React UI<br/>studio, tabs, preview, history] --> Hook[useInference hook]
  Hook --> Worker[Web Worker<br/>workers/inference.worker.ts]
  Worker --> TJ[Transformers.js 4.3.2<br/>AutoProcessor + AutoModelForImageTextToText]
  TJ --> GPU[WebGPU<br/>fp16 / q4]
  TJ --> WASM[WASM<br/>q4 / fp32]
  GPU -. runtime failure .-> Worker
  Worker -- fallback signal --> Hook
  Hook -- fresh WASM worker --> Worker
  HF[(Hugging Face<br/>weights)] --> TJ
  CDN[(jsDelivr<br/>ORT WASM + .mjs)] --> TJ
  Worker -- HTML tokens --> Hook
  Hook --> Pipeline[extract → convert → pipeline<br/>sanitise, Tailwind, TSX]
  Pipeline --> Tabs[React + Tailwind / HTML + Tailwind]
  Pipeline --> Preview[Sandboxed iframe preview]
  Pipeline --> History[(IndexedDB / localStorage)]
  UI -. optional, off by default .-> Remote[OpenAI-compatible endpoint]
```

- **Inference** happens only in the worker. The Next.js app is statically prerendered and has no inference route.
- **Fallback**: a WebGPU failure posts a fallback message; the hook rejects the pending job with a private reason, terminates the poisoned worker and starts a fresh worker forced to WASM. It retries once.
- **Code pipeline**: generated HTML is parsed with `DOMParser`, sanitised (no scripts, event handlers or remote styles), and converted into both HTML + Tailwind and a TSX component. The preview injects the Tailwind browser runtime from `/vendor/` and renders in a sandboxed iframe.

More detail and request sequence diagrams: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

### Upstream workarounds

`scripts/patch-transformers.mjs` runs on `postinstall`, `dev` and `build`. It patches installed packages locally (nothing modified is redistributed):

1. **transformers.js #1806** — `TensorOpRegistry` helper ops (image resize, etc.) are pinned to `['wasm']`, because they otherwise ignore the selected device. The issue was open and PR #1807 unmerged when this was built.
2. **Bundled ORT WASM asset** — Transformers.js already fetches ONNX Runtime's WASM and `.mjs` files from jsDelivr at runtime via `wasmPaths`, but the ORT WebGPU bundle contained a static `new URL("...asyncify.wasm", import.meta.url)` reference. Bundlers emitted an unused 25.6 MiB asset (over Cloudflare's 25 MiB per-asset limit). The script replaces that reference with the pinned jsDelivr URL. The largest emitted runtime asset is now the 116 KB `ort.webgpu.bundle.min.mjs`.

Details in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md#upstream-workarounds).

## CLI

The CLI reuses the same extraction/conversion pipeline and audit data. Local in-browser inference is not part of the CLI; `generate` talks to an OpenAI-compatible vision endpoint that you provide.

```bash
# Audit table summary from docs/repo-audit.json
npm run s2c -- audit
npm run s2c -- audit --json

# Model choice and sizes
npm run s2c -- models

# Generate from an image through an OpenAI-compatible endpoint
npm run s2c -- generate ./shot.png \
  --endpoint https://api.example.com/v1 \
  --model your-vision-model \
  --api-key "$API_KEY" \
  --out ./generated

# Edit an existing HTML draft
npm run s2c -- generate ./shot.png --endpoint ... --model ... \
  --edit "use a dark theme" --html ./generated/index.html --out ./generated-v2
```

`generate` writes `index.html` (standalone HTML + Tailwind) and `generated.tsx` (React + Tailwind) unless `--out` names a specific file. `--json` prints machine-readable output. `--api-key` defaults to `OPENAI_API_KEY`.

## Research and provenance

This implementation was informed by a dated review of screenshot-to-code and multimodal UI-generation projects. The [repository audit](docs/REPO_AUDIT.md) records the approach, licence decisions, source references and exclusions; [machine-readable data](docs/repo-audit.json) contains the original historical snapshot, including star counts as of 15 December 2026. Those counts are not current rankings.

According to the recorded project provenance, no code, prompts, assets or datasets were copied from the audited projects other than the MIT-licensed Feather Icons GitHub mark path, documented in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md). Model weights and external runtimes have their own licensing terms; this repository's MIT licence does not relicense them.

## Verification

### Reproducible checks

The [quality workflow](.github/workflows/quality.yml) runs on pushes and pull requests to `main` and on manual dispatch, using a standard Linux runner with read-only repository permissions. Reproduce its synthetic checks locally:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run lint
npm test -- --maxWorkers=1
```

These checks deliberately skip dependency lifecycle scripts, model loading, real provider requests, deployment and production builds. They cover HTML extraction/sanitization, TSX conversion, prompts, local history, utility functions and remote-request construction with mock `fetch` responses. A clean locked install on macOS ARM64 with Node 26.15.1/npm 11.21.3 passed lint, strict type checking, and all 53 tests across seven files on 29 December 2026. A hosted run remains to be verified; this is not browser-inference or production security certification. Use the normal install and build commands above for application execution.

### Historical development results

Run on 2026-12-15 in the development environment:

| Check | Result |
| --- | --- |
| `npm run typecheck` (strict TypeScript) | passes |
| `npm run lint` (ESLint) | passes |
| `npm test` (7 files) | 53 tests pass |
| `npm run build` (Next.js 16.5.1 production build + local package patch) | passes |
| `NEXT_STATIC_EXPORT=1 npm run build` | passes; writes a 2.5 MB static `out/` |
| CLI `audit`, `models`, and `generate` against a local mock OpenAI endpoint | passes; wrote valid `index.html` and `.tsx` |

Browser checks in the Cloud test browser (Chromium, WebGPU adapter present):

- WebGPU model download showed real file/byte progress and loaded.
- WebGPU inference failed on that adapter with an invalid `Cast` compute pipeline. The app showed the failure, switched to a fresh WASM worker and loaded WASM weights.
- A full WASM generation completed end-to-end: **1,484 tokens in 19m 27s** (~1.3 tokens/s) using a build with the earlier 1,600-token cap. It streamed HTML, produced both output tabs and rendered the sandboxed preview. After that run, tab switching, the desktop/mobile preview toggle (iframe titles and widths change), and the Copy/Download buttons were exercised.
- The shipped build lowers the token cap to 1,024 and tightens the prompt toward Tailwind utilities; the final build was checked, but a full browser generation was not re-run on it.

Not verified:

- WebGPU inference **success** on real GPU hardware (only the adapter failure and fallback path were observed).
- Iterative edits in the browser end-to-end (local or remote endpoint).
- A remote endpoint through the UI (the shared request path was tested via the CLI against a mock).
- Output quality across many screenshots; the single completed run produced a rough but readable page.

## Deployment

### Status: not deployed

No public live instance is linked yet. A Freebuff Sites preview was built and uploaded, but it returns **502**. Its OpenNext 1.20.12 worker for Next 16.5.1 crashes at runtime with `ReferenceError: e is not defined` in the bundled `load-manifest.external.js`; the same error was reproduced locally with `wrangler dev`. A static-export manifest was rejected by that host's deploy tool because the project is detected as Next.js and must use the OpenNext manifest. The preview deployment should be treated as unavailable.

### Vercel or Netlify (recommended)

No environment variables, secrets or server configuration are needed.

- **Vercel**: import `CerisonAutomation/screenshot-to-code`, framework preset Next.js, build command `npm run build`, output default. Deploy. The first request downloads the static page; model weights come from Hugging Face in the user's browser.
- **Netlify**: import the repo, build command `npm run build`, publish directory `.next` using the Next.js runtime, or use the static export below.

### Any static host

Every route is static, so the app can be exported to plain files:

```bash
NEXT_STATIC_EXPORT=1 npm run build   # writes out/
# serve out/ from any HTTPS static host
npx serve out
```

This was built and inspected (`out/index.html`, `out/_next/...`, `out/vendor/tailwindcss-browser.js`, no large WASM asset). In static export mode the `headers()` block is skipped. `public/vendor/tailwindcss-browser.js` must be served with the site (the build copies it). For Cloudflare Pages, `npx wrangler pages deploy out` works after `wrangler login`; for GitHub Pages, publish `out/` with your normal action.

### Self-hosting

```bash
npm ci
npm run build
npm run start          # behind any HTTPS reverse proxy
```

HTTPS is required for WebGPU (and clipboard access). The application server only serves static pages and assets; in default local mode it does not receive screenshots or prompts. If remote generation is enabled, the configured provider receives the input. The browser needs network access to `huggingface.co` (weights) and `cdn.jsdelivr.net` (ONNX Runtime runtime) on first run.

### Cloudflare Workers with OpenNext

`freebuff-sites-build/` (when generated by the host tooling) now passes the asset-size check because the 25.6 MiB ORT WASM is no longer emitted, but the preview Worker still hits the runtime `ReferenceError` above. Until the adapter/Next combination is fixed upstream, use static hosting or a Next.js host.

## Project structure

```
app/                  Next.js App Router layout, page, global styles, icon
components/           Landing, studio, engine/result panes, dialogs, sample gallery, history
hooks/use-inference.ts Worker lifecycle, progress, fallback retry, generation
workers/              inference.worker.ts (Transformers.js + ORT, WebGPU/WASM)
lib/                  constants, prompts, HTML extraction, TSX conversion, history, settings, remote API
cli/s2c.ts            audit / models / generate CLI
scripts/              patch-transformers.mjs, copy-vendor.mjs, sample generator
public/samples/       original SVG sample mockups
docs/                 audit, model choice, architecture, screenshots
```

## Licence

App code: [MIT](LICENSE) © 2026 CerisonAutomation.

Default model weights are **not** part of this repository and are governed by the [LFM Open License v1.0](https://www.liquid.ai/lfm-license). Third-party software and assets are listed in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).
