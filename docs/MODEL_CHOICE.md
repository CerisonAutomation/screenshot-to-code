# Model choice

## Requirement

The default path must turn a screenshot into code **inside the browser**, without an API key or server inference. That means a vision-language model with:

1. An ONNX export that Transformers.js 4.x can load (`AutoProcessor` + `AutoModelForImageTextToText`) with image input.
2. Quantized per-component weights that fit in browser memory and download time (target: under about 1 GB of weights, since the Cache API storage is shared and can be evicted).
3. WebGPU support first, with a working WASM fallback.
4. A license that lets this MIT project fetch and use the weights at runtime without redistributing them.

## Chosen model

**`LiquidAI/LFM2.5-VL-450M-ONNX`**, pinned to revision `95c283d4497a56477a83177079fa6b7121abb1b1`.

- **Family**: LFM2.5-VL, 450M-parameter vision-language model (ONNX export by Liquid AI).
- **Transformers.js support**: architectures `Lfm2VlForConditionalGeneration`; the package includes a dedicated processor and fast image processor.
- **License**: LFM Open License v1.0 (https://www.liquid.ai/lfm-license). Free for commercial use below 10M USD annual revenue; not OSI-approved. Weights are fetched from Hugging Face at runtime, not bundled or redistributed in this repo or site. Link and disclosure appear in the UI footer, upload studio, and notices.
- **Submodels**: `vision_encoder`, `embed_tokens`, `decoder_model_merged`.

### Sizes and dtypes

| Backend | vision_encoder | embed_tokens | decoder_model_merged | Weight total |
| --- | --- | --- | --- | ---: |
| WebGPU | `fp16` — 188,593,311 B | `fp16` — 134,218,301 B | `q4` — 481,202,042 B | 804,013,654 B (≈767 MiB) |
| WASM | `q4` — 60,127,745 B | `fp32` — 268,435,815 B | `q4` — 481,202,042 B | 809,765,602 B (≈772 MiB) |

Tokenizer, config and tokenizer JSON add roughly 5 MB. The UI labels the first download as **~770 MiB** and uses 810 MB (WebGPU) / 816 MB (WASM) as the progress denominator.

## Why this model

- It is the smallest currently available Transformers.js-ready VLM with a real ONNX export, per-component 4-bit decoder quantization, and an image processor that runs in the browser.
- Total download stays under 1 GB, which is practical for a first-run browser download and leaves room in WASM memory for activations.
- Its document/UI reading ability at 450M parameters is enough for simple layouts and large text, and it keeps latency and memory realistic for a free browser tool.
- Larger browser-capable VLMs (2B–4B classes) would roughly quadruple weight size and memory and slow WASM fallback sharply. We did not find a stronger model at build time that was both Transformers.js-ready and comfortable in a browser tab. Smaller VLMs exist but were weaker on text-heavy screenshots.
- Hosted models (Claude, GPT-4o, Gemini, as used by `abi/screenshot-to-code`) are stronger but violate the no-key, no-server-round-trip default. They remain available through the optional OpenAI-compatible endpoint.

**Honest limit:** a 450M model is not a frontier VLM. It handles editorial and marketing layouts well, but dense dashboards or tiny text can lose fidelity. For harder screenshots, enable the optional remote endpoint in Advanced. We did not run a quantitative benchmark against other browser VLMs.

## Runtime behaviour and workarounds found during testing

1. **WebGPU first, clean WASM retry.** On this project's Cloud test browser the adapter advertised `shader-f16`, WebGPU loading worked, but the vision encoder run failed with an invalid `Cast` compute pipeline. ONNX Runtime kept its bad state inside that worker, so reloading WASM in the same worker still failed. The app now retries once in a **fresh worker** configured for WASM only; the hook remembers this for the rest of the session.
2. **WASM external-data mismatch.** The repo `config.json` marks `embed_tokens` as external-data, but the fp32 `embed_tokens.onnx` (268 MB) is a single self-contained file with no `.onnx_data`. The WASM load therefore passes `use_external_data_format.embed_tokens = false` while keeping `true` for the other two submodels.
3. **Auxiliary-op device bug (transformers.js #1806).** `TensorOpRegistry` creates tiny helper ONNX sessions (image `Resize`, `MatMul`, ...) with empty options, so ORT Web prefers WebGPU for them even for WASM models, and the registry is not exported. `scripts/patch-transformers.mjs` pins those helper ops to `['wasm']` in the installed 4.3.2 web bundle. Upstream issue #1806 was still open and PR #1807 unmerged on 2026-12-15.
4. **Unused 25.6 MiB ORT WASM bundle asset.** Transformers.js already loads ONNX Runtime's WASM and `.mjs` runtime from jsDelivr at runtime (`wasmPaths`). The `onnxruntime-web` WebGPU bundle still contained a static `new URL("ort-wasm-simd-threaded.asyncify.wasm", import.meta.url).href` reference, so Next/Turbopack emitted that file as a static asset (25.6 MiB) even though nothing requested it, and the build did not fit Cloudflare Workers' 25 MiB per-asset limit. The same build script replaces that reference with the pinned jsDelivr URL. The largest emitted runtime file is now the 116 KB `ort.webgpu.bundle.min.mjs`, and runtime behaviour is unchanged because the runtime already used the CDN.

## Verified in the test browser

- WebGPU weights downloaded with real file/byte progress and loaded.
- WebGPU inference failed on the test adapter as described above; the automatic fallback started a fresh WASM worker and loaded WASM weights.
- A full WASM generation completed in the test browser: 1,484 tokens in 19m 27s (about 1.3 tokens/s) on a build with the earlier 1,600-token cap. The shipped code lowers the cap to 1,024 tokens and tightens the prompt to prefer Tailwind utilities; that final configuration was build-tested but not re-run through a full browser generation.
- After that run, the result tabs (React + Tailwind, HTML + Tailwind), the sandboxed preview, the desktop/mobile toggle and the Copy/Download controls were exercised in the browser.
- WebGPU inference success on real GPU hardware is **not verified** here. Iterative editing in the browser (local or remote endpoint) was not run end-to-end.
- Browser caching of ~800 MB is subject to storage quota. In the test browser, some cached weight files were evicted and re-fetched; the UI keeps working and reports downloads.
- The output from the 450M model is a rough draft: the test run produced a usable but imperfect page (some custom-looking layout, placeholder links and mixed Tailwind usage). Dense screenshots will lose fidelity.
