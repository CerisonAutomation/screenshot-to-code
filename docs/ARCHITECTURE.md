# Architecture

Screenshot to Code is a static Next.js app. In the default path, the screenshot, the model and the generated code all stay in the browser tab. A visitor's device does the inference in a Web Worker; the site only serves static files and the Tailwind runtime.

## System diagram

```mermaid
flowchart TD
    U[User] -->|upload, drop, paste, or sample| L[Landing page / ScreenshotStudio]
    L -->|normalized JPEG/PNG data URL| H[useInference hook]
    H -->|generate / config / interrupt messages| W[Inference Web Worker<br/>workers/inference.worker.ts]
    W --> T[Transformers.js 4.3.2<br/>AutoProcessor + AutoModelForImageTextToText]
    T --> O{ONNX Runtime Web}
    O -->|WebGPU weights, preferred| G[WebGPU EP]
    O -->|WASM weights, fallback| C[WASM EP]
    W -->|progress, backend, token, complete, fallback, error| H
    H -->|raw HTML + meta| P[lib/pipeline.ts<br/>extract + sanitize + htmlToReactTsx]
    P --> R[ResultPanel]
    R --> V[Preview tab<br/>sandboxed iframe + local Tailwind + CSP]
    R --> RC[React + Tailwind tab<br/>copy / download .tsx]
    R --> HT[HTML + Tailwind tab<br/>copy / download .html]
    L --> D[History drawer<br/>IndexedDB with localStorage fallback]
    L -.->|optional, off by default| E[lib/remote.ts<br/>OpenAI-compatible endpoint]
    CLI[cli/s2c.ts] -->|audit / models| A[docs/repo-audit.json + constants]
    CLI -->|generate via user endpoint| E
```

## Stack

- **Next.js 16.5.1 App Router**, React 19.3.1, strict TypeScript, Tailwind CSS v4 through `@tailwindcss/postcss`, fonts via Fontsource.
- **UI primitives**: shadcn-style components on Radix Dialog/Switch/Tabs/Tooltip, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` icons. Custom editorial design (paper/ink/flame palette, Geist + Newsreader).
- **Inference**: `@huggingface/transformers` 4.3.2 and `onnxruntime-web` (installed transitively) inside a module Web Worker, with a build-time workaround script for helper-op device selection (see `docs/MODEL_CHOICE.md`).
- **No database, no server API routes, no analytics, no server-side inference.** The home route is statically prerendered.

## Request and generation flow

1. **Input**: `components/dropzone.tsx`, `landing.tsx`, and `screenshot-studio.tsx` accept drag/drop, file picker, paste, or a bundled sample. `lib/image.ts` downscales to a max edge of 1400 px and re-encodes to JPEG/PNG under 15 MB. Sample SVGs rasterize through a canvas.
2. **Hook**: `hooks/use-inference.ts` owns the worker lifecycle, the pending job, progress/error/token state, and the fallback protocol.
3. **Worker load**: `workers/inference.worker.ts` configures the Transformers.js environment, picks WebGPU when `navigator.gpu` and `shader-f16` exist, otherwise WASM, and loads `LiquidAI/LFM2.5-VL-450M-ONNX` at the pinned revision. Progress events are aggregated into bytes/files/percent using fixed expected totals, so the bar is monotonic even when individual file sizes are unknown.
4. **Prompt**: `lib/prompts.ts` asks for one raw HTML document using Tailwind utility classes, no scripts, no `<style>` blocks, compact output. Edits send the current HTML plus the English instruction. The same prompt builder feeds the optional remote path.
5. **Generation**: the worker converts the data URL to a `RawImage`, runs the processor, streams decoded tokens with `TextStreamer`, and posts a `complete` message with raw text, duration, token count, truncation flag and backend.
6. **Post-processing**: `lib/pipeline.ts` extracts the HTML (`lib/extract.ts`), sanitizes it, injects the Tailwind browser runtime, and converts the body into a self-contained React component (`lib/convert.ts`). No model-generated JavaScript is kept.
7. **Output**: `components/result-panel.tsx`, `code-pane.tsx` and `preview-pane.tsx` show Preview / React + Tailwind / HTML + Tailwind tabs with copy and download actions. The preview is an `iframe` with `sandbox="allow-scripts allow-forms allow-modals"`, a strict CSP meta tag, and Tailwind served from `/vendor/tailwindcss-browser.js` (copied from `@tailwindcss/browser` at build time by `scripts/copy-vendor.mjs`).
8. **Editing**: the Refine panel sends the current HTML and instruction through the same local model or the remote endpoint; each success creates a new history version.
9. **History**: `lib/history.ts` stores up to 16 records with screenshot thumbnails in IndexedDB, falling back to localStorage.

## WebGPU to WASM fallback protocol

```mermaid
sequenceDiagram
    participant UI as useInference hook
    participant W1 as Worker 1 (WebGPU)
    participant W2 as Worker 2 (WASM only)
    UI->>W1: generate(payload)
    W1->>W1: load model (fp16/q4), run WebGPU
    W1-->>UI: fallback {reason}
    UI->>UI: reject pending with private signal, set preferWasm, terminate W1
    UI->>W2: config {preferWasm: true, notice}
    UI->>W2: generate(payload)
    W2->>W2: load WASM model (q4/fp32/q4), run on CPU
    W2-->>UI: progress / token / complete
```

- A clean worker is used because ONNX Runtime can stay in a bad state after a WebGPU execution failure.
- A stage-level `StageError` (bad image data, missing tokenizer, download error) is never treated as a fallback trigger.
- The preference is sticky for the page session. A reload tries WebGPU again.
- Loading WebGPU can also fail before execution (no adapter, missing fp16 support). That path is handled in the worker with the same WASM load fallback.
- Errors carry a stage (`detect`, `download`, `load`, `generate`) and a hint. Download/load/detect errors also show "Clear cache & retry", which removes `transformers-cache` entries and terminates the worker.

## Security and privacy

- Default inference is local: no screenshot bytes or generated code leave the tab.
- Generated markup is untrusted. `normalizeGeneratedHtml` removes `script`, `iframe`, `object`, `embed`, `base`, `noscript`, all `link` tags, `meta[http-equiv=refresh]`, `on*` attributes, `srcdoc`, `javascript:` URLs, and dangerous CSS (`javascript:`, `expression()`). It adds a viewport meta and the Tailwind runtime.
- The preview iframe cannot navigate the top page, open popups, or run plugins. A CSP meta tag sets `default-src 'none'`, `connect-src 'none'`, `form-action 'none'`, `frame-src 'none'`, and only allows scripts from the site origin (for Tailwind), inline styles, and data/blob images.
- Exported HTML loads Tailwind from jsDelivr; the exported file is otherwise static and script-free.
- Remote endpoint mode is off by default. The base URL and model name live in localStorage; the API key is kept in sessionStorage only. When enabled, screenshots and prompts go directly from the browser to that endpoint.
- Security headers (`nosniff`, referrer policy, permissions policy) are set in `next.config.ts`.

## Repository map

| Path | Purpose |
| --- | --- |
| `app/` | App Router entry, global CSS, icon |
| `components/` | Landing, studio, panels, dialogs, history, UI primitives |
| `hooks/use-inference.ts` | Worker lifecycle, streaming state, WASM fallback |
| `workers/inference.worker.ts` | Model loading, progress, generation |
| `lib/` | Image, prompts, extraction, sanitization, React conversion, remote client, history, samples |
| `lib/__tests__/` | Vitest unit tests |
| `cli/s2c.ts` | Audit, model-info, and remote generation CLI |
| `scripts/` | Vendor copy, Transformers.js patch, sample generation |
| `public/samples/` | Bundled sample mockups |
| `docs/` | Audit, model choice, architecture, audit JSON |
| `next.config.ts` | Build config, security headers, dev-origin override |

## Limits and trade-offs

- `MAX_NEW_TOKENS = 1024`, image edge ≤ 1400 px, upload ≤ 15 MB, history ≤ 16 items. Output that hits the token cap is trimmed at the last complete tag by `lib/extract.ts` and marked truncated.
- WASM runs single-threaded (threads need cross-origin isolation, which a static site does not set). Expect slow generation on CPU fallback; WebGPU is much faster on supported hardware.
- Browser cache storage for ~800 MB of weights can be evicted under quota pressure; files are then downloaded again.
- The model's output is plain static HTML. Interactive JavaScript is intentionally stripped. React output is a presentational TSX component derived from the sanitized HTML.
- There is no `.env`, server secret or build-time API key. Dev HMR through a tunnel needs `ALLOWED_DEV_ORIGINS=host1,host2`.
