/// <reference lib="webworker" />

import {
  AutoModelForImageTextToText,
  AutoProcessor,
  InterruptableStoppingCriteria,
  RawImage,
  TextStreamer,
  env,
  type Tensor,
} from "@huggingface/transformers";
import {
  MAX_NEW_TOKENS,
  MODEL_EXPECTED_BYTES,
  MODEL_ID,
  MODEL_REVISION,
} from "../lib/constants";
import { buildLocalPrompt } from "../lib/prompts";
import type {
  Backend,
  LoadProgress,
  WorkerErrorMessage,
  WorkerGenerateMessage,
  WorkerRequest,
  WorkerResponse,
} from "../lib/types";

const ctx = self as unknown as DedicatedWorkerGlobalScope;

type ProcessorInstance = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>;
type ModelInstance = Awaited<ReturnType<typeof AutoModelForImageTextToText.from_pretrained>>;

type Stage = WorkerErrorMessage["stage"];

class StageError extends Error {
  stage: Stage;
  hint?: string;
  constructor(stage: Stage, message: string, hint?: string) {
    super(message);
    this.name = "StageError";
    this.stage = stage;
    this.hint = hint;
  }
}

let processor: ProcessorInstance | null = null;
let model: ModelInstance | null = null;
let activeBackend: Backend | null = null;
let gpuName: string | null = null;
let fallbackNotice: string | null = null;
/** Sticky for this worker: set after a WebGPU runtime failure so retries stay on WASM. */
let forceWasm = false;
let loadingPromise: Promise<void> | null = null;
let currentJobId: string | null = null;
let stoppingCriteria: InterruptableStoppingCriteria | null = null;

// ---------------------------------------------------------------------------
// Progress aggregation
// ---------------------------------------------------------------------------

interface FileState {
  loaded: number;
  total: number;
  done: boolean;
}

interface RawProgressEvent {
  status?: string;
  file?: string;
  name?: string;
  loaded?: number;
  total?: number;
  progress?: number;
}

let progressFiles = new Map<string, FileState>();
let progressBackend: Backend = "webgpu";
let lastProgressPost = 0;
let lastProgressBytes = 0;
let lastProgressTime = 0;
let smoothedSpeed = 0;

function emitProgress(partial: Partial<LoadProgress> & Pick<LoadProgress, "phase">): void {
  const progress: LoadProgress = {
    phase: partial.phase,
    backend: partial.backend !== undefined ? partial.backend : progressBackend,
    percent: partial.percent ?? 0,
    loadedBytes: partial.loadedBytes ?? 0,
    totalBytes: partial.totalBytes ?? MODEL_EXPECTED_BYTES[progressBackend],
    filesKnown: partial.filesKnown ?? progressFiles.size,
    filesDone: partial.filesDone ?? 0,
    currentFile: partial.currentFile ?? null,
    bytesPerSecond: partial.bytesPerSecond ?? smoothedSpeed,
    fromCacheHint: partial.fromCacheHint ?? false,
    notice: partial.notice !== undefined ? partial.notice : fallbackNotice,
  };
  post({ type: "progress", progress });
}

function post(message: WorkerResponse): void {
  ctx.postMessage(message);
}

function resetProgress(backend: Backend, notice: string | null): void {
  progressBackend = backend;
  progressFiles = new Map();
  lastProgressPost = 0;
  lastProgressBytes = 0;
  lastProgressTime = 0;
  smoothedSpeed = 0;
  emitProgress({
    phase: "detecting",
    backend,
    percent: 0,
    loadedBytes: 0,
    totalBytes: MODEL_EXPECTED_BYTES[backend],
    filesKnown: 0,
    filesDone: 0,
    currentFile: null,
    notice,
  });
}

function handleProgressEvent(raw: unknown): void {
  if (!raw || typeof raw !== "object") return;
  const event = raw as RawProgressEvent;
  if (!event.status) return;

  const fileKey = event.file || event.name;
  if (!fileKey) return;

  if (event.status === "initiate") {
    if (!progressFiles.has(fileKey)) {
      progressFiles.set(fileKey, { loaded: 0, total: 0, done: false });
    }
  } else if (event.status === "progress") {
    const state = progressFiles.get(fileKey) ?? { loaded: 0, total: 0, done: false };
    const total = typeof event.total === "number" && event.total > 0 ? event.total : state.total;
    let loaded = typeof event.loaded === "number" ? event.loaded : state.loaded;
    if (!loaded && typeof event.progress === "number" && total > 0) {
      loaded = Math.round((event.progress / 100) * total);
    }
    state.total = Math.max(state.total, total);
    state.loaded = Math.max(state.loaded, loaded);
    progressFiles.set(fileKey, state);
  } else if (event.status === "done") {
    const state = progressFiles.get(fileKey) ?? { loaded: 0, total: 0, done: false };
    state.done = true;
    if (state.total > 0) state.loaded = state.total;
    progressFiles.set(fileKey, state);
  } else {
    return;
  }

  const now = performance.now();
  if (now - lastProgressPost < 80) return;
  lastProgressPost = now;

  let loadedBytes = 0;
  let totalKnownBytes = 0;
  let filesDone = 0;
  let currentFile: string | null = null;
  for (const [file, state] of progressFiles) {
    loadedBytes += state.loaded;
    totalKnownBytes += state.total;
    if (state.done) filesDone += 1;
    else if (!currentFile) currentFile = file;
  }

  const totalBytes = Math.max(MODEL_EXPECTED_BYTES[progressBackend], totalKnownBytes);
  const percent = Math.max(0, Math.min(99, Math.round((loadedBytes / totalBytes) * 100)));

  if (lastProgressTime > 0 && now > lastProgressTime) {
    const deltaBytes = loadedBytes - lastProgressBytes;
    const deltaSeconds = (now - lastProgressTime) / 1000;
    if (deltaBytes > 0 && deltaSeconds > 0.1) {
      const instant = deltaBytes / deltaSeconds;
      // Ignore cache-hit bursts that would produce an absurd ETA.
      smoothedSpeed = smoothedSpeed > 0 ? smoothedSpeed * 0.6 + instant * 0.4 : instant;
      if (smoothedSpeed > 250_000_000) smoothedSpeed = 0;
    }
  }
  lastProgressBytes = loadedBytes;
  lastProgressTime = now;

  emitProgress({
    phase: "downloading",
    backend: progressBackend,
    percent,
    loadedBytes,
    totalBytes,
    filesKnown: progressFiles.size,
    filesDone,
    currentFile,
    bytesPerSecond: smoothedSpeed,
    fromCacheHint: loadedBytes >= totalBytes * 0.9 && (now - (lastProgressTime || now) < 50),
  });
}

// ---------------------------------------------------------------------------
// Backend selection and loading
// ---------------------------------------------------------------------------

interface GpuAdapterLike {
  features?: { has?: (name: string) => boolean };
  info?: { vendor?: string; architecture?: string; device?: string; description?: string };
}

interface GpuLike {
  requestAdapter: (options?: { powerPreference?: string }) => Promise<GpuAdapterLike | null>;
}

async function detectBackend(): Promise<{
  backend: Backend;
  gpuName: string | null;
  notice: string | null;
}> {
  const gpu = (navigator as Navigator & { gpu?: GpuLike }).gpu;
  if (!gpu) {
    return {
      backend: "wasm",
      gpuName: null,
      notice: "WebGPU is not available in this browser. Using the CPU/WASM fallback.",
    };
  }
  try {
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) {
      return {
        backend: "wasm",
        gpuName: null,
        notice: "No WebGPU adapter was found. Using the CPU/WASM fallback.",
      };
    }
    const info = adapter.info || {};
    const label = [info.vendor, info.architecture, info.description]
      .filter((part): part is string => Boolean(part && part.trim()))
      .slice(0, 2)
      .join(" ");
    const hasF16 = adapter.features?.has?.("shader-f16") ?? false;
    if (!hasF16) {
      return {
        backend: "wasm",
        gpuName: label || "WebGPU adapter",
        notice: "This GPU does not support fp16 shaders. Using the CPU/WASM fallback.",
      };
    }
    return {
      backend: "webgpu",
      gpuName: label || "WebGPU adapter",
      notice: null,
    };
  } catch (error) {
    return {
      backend: "wasm",
      gpuName: null,
      notice: `WebGPU setup failed (${shortMessage(error)}). Using the CPU/WASM fallback.`,
    };
  }
}

function shortMessage(error: unknown, max = 260): string {
  const message = error instanceof Error ? error.message : String(error ?? "Unknown error");
  const clean = message.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function classifyLoadError(error: unknown): StageError {
  if (error instanceof StageError) return error;
  const message = shortMessage(error);
  if (
    /fetch|network|failed to load|load failed|could not locate|404|403|401|unauthorized|access denied|content-length|enotfound|econn|timed? ?out|cors/i.test(
      message,
    )
  ) {
    return new StageError(
      "download",
      message,
      "Check your internet connection and that huggingface.co and cdn.jsdelivr.net are reachable. A content blocker or firewall can stop model files.",
    );
  }
  if (/out of memory|oom|allocation|aborted|memory access|rangeerror|array buffer allocation/i.test(message)) {
    return new StageError(
      "load",
      message,
      "The browser ran out of memory. Close heavy tabs, or use a desktop browser with WebGPU and at least 3 GB of free memory.",
    );
  }
  return new StageError(
    "load",
    message,
    "Reload the page and try again. If it keeps failing, update your browser or try Chrome or Edge on desktop.",
  );
}

async function disposeModel(): Promise<void> {
  const stale = model as unknown as { dispose?: () => Promise<void> | void } | null;
  model = null;
  activeBackend = null;
  if (stale?.dispose) {
    try {
      await stale.dispose();
    } catch {
      // The old device may already be gone.
    }
  }
}

async function loadForBackend(backend: Backend, gpu: string | null): Promise<void> {
  resetProgress(backend, fallbackNotice);
  emitProgress({
    phase: "detecting",
    backend,
    percent: 0,
    notice: fallbackNotice,
  });

  try {
    if (!processor) {
      processor = await AutoProcessor.from_pretrained(MODEL_ID, {
        revision: MODEL_REVISION,
        progress_callback: handleProgressEvent,
      });
    }

    if (backend === "webgpu") {
      model = await AutoModelForImageTextToText.from_pretrained(MODEL_ID, {
        revision: MODEL_REVISION,
        device: "webgpu",
        dtype: {
          vision_encoder: "fp16",
          embed_tokens: "fp16",
          decoder_model_merged: "q4",
        },
        use_external_data_format: {
          vision_encoder: true,
          embed_tokens: true,
          decoder_model_merged: true,
        },
        progress_callback: handleProgressEvent,
      });
    } else {
      model = await AutoModelForImageTextToText.from_pretrained(MODEL_ID, {
        revision: MODEL_REVISION,
        device: "wasm",
        dtype: {
          vision_encoder: "q4",
          embed_tokens: "fp32",
          decoder_model_merged: "q4",
        },
        // The repo's config marks every submodel as external-data, but the fp32
        // embed_tokens.onnx is a single self-contained file (no .onnx_data).
        use_external_data_format: {
          vision_encoder: true,
          embed_tokens: false,
          decoder_model_merged: true,
        },
        progress_callback: handleProgressEvent,
      });
    }

    activeBackend = backend;
    gpuName = gpu;
  } catch (error) {
    throw classifyLoadError(error);
  }

  emitProgress({
    phase: "loading",
    backend,
    percent: 99,
    loadedBytes: MODEL_EXPECTED_BYTES[backend],
    totalBytes: MODEL_EXPECTED_BYTES[backend],
    filesKnown: progressFiles.size,
    filesDone: progressFiles.size,
    currentFile: null,
    bytesPerSecond: 0,
    notice: fallbackNotice,
  });
}

async function ensureLoaded(): Promise<void> {
  if (model && processor && activeBackend) return;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    env.allowLocalModels = false;
    env.allowRemoteModels = true;
    env.useBrowserCache = true;

    const onnx = env.backends?.onnx as { wasm?: { numThreads?: number; proxy?: boolean } } | undefined;
    if (onnx?.wasm) {
      onnx.wasm.numThreads = 1;
      onnx.wasm.proxy = false;
    }

    if (forceWasm) {
      emitProgress({
        phase: "detecting",
        backend: "wasm",
        percent: 0,
        notice: fallbackNotice,
      });
      post({
        type: "backend",
        backend: "wasm",
        gpuName,
        fallbackNotice,
      });
      await loadForBackend("wasm", gpuName);
      post({
        type: "backend",
        backend: "wasm",
        gpuName,
        fallbackNotice,
      });
      return;
    }

    emitProgress({ phase: "detecting", backend: null, percent: 0, filesKnown: 0, filesDone: 0 });
    const detected = await detectBackend();
    gpuName = detected.gpuName;
    fallbackNotice = detected.notice;

    if (detected.backend === "webgpu") {
      try {
        emitProgress({
          phase: "detecting",
          backend: "webgpu",
          percent: 0,
          notice: fallbackNotice,
        });
        post({
          type: "backend",
          backend: "webgpu",
          gpuName: detected.gpuName,
          fallbackNotice: null,
        });
        await loadForBackend("webgpu", detected.gpuName);
        post({
          type: "backend",
          backend: "webgpu",
          gpuName: detected.gpuName,
          fallbackNotice: null,
        });
        return;
      } catch (webgpuError) {
        await disposeModel();
        const reason = shortMessage(webgpuError);
        fallbackNotice = `WebGPU could not run the model (${reason}). Switched to the CPU/WASM fallback.`;
        post({
          type: "backend",
          backend: "wasm",
          gpuName: detected.gpuName,
          fallbackNotice,
        });
      }
    }

    post({
      type: "backend",
      backend: "wasm",
      gpuName: detected.gpuName,
      fallbackNotice,
    });
    await loadForBackend("wasm", detected.gpuName);
    post({
      type: "backend",
      backend: "wasm",
      gpuName: detected.gpuName,
      fallbackNotice,
    });
  })();

  try {
    await loadingPromise;
  } finally {
    loadingPromise = null;
  }
}

// ---------------------------------------------------------------------------
// Generation
// ---------------------------------------------------------------------------

function dataUrlToBlob(dataUrl: string): Blob {
  const comma = dataUrl.indexOf(",");
  if (!dataUrl.startsWith("data:") || comma === -1) {
    throw new StageError("generate", "The image data is not a valid data URL.");
  }
  const meta = dataUrl.slice(5, comma);
  const mime = meta.split(";")[0] || "image/jpeg";
  const body = dataUrl.slice(comma + 1);
  if (!/;base64/i.test(meta)) {
    return new Blob([decodeURIComponent(body)], { type: mime });
  }
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}

async function runGenerate(message: WorkerGenerateMessage): Promise<void> {
  const id = message.id;
  currentJobId = id;

  try {
    await ensureLoaded();

    if (!model || !processor || !activeBackend) {
      throw new StageError("load", "The model did not finish loading.");
    }
    if (currentJobId !== id) return;

    post({
      type: "backend",
      backend: activeBackend,
      gpuName,
      fallbackNotice,
    });
    emitProgress({
      phase: "reading",
      backend: activeBackend,
      percent: 99,
      loadedBytes: MODEL_EXPECTED_BYTES[activeBackend],
      totalBytes: MODEL_EXPECTED_BYTES[activeBackend],
      bytesPerSecond: 0,
      currentFile: null,
      notice: fallbackNotice,
    });

    const imageBlob = dataUrlToBlob(message.imageDataUrl);
    const image = await RawImage.fromBlob(imageBlob);
    const prompt = buildLocalPrompt({
      instruction: message.instruction,
      previousHtml: message.previousHtml,
    });
    const messages = [
      {
        role: "user",
        content: [
          { type: "image" },
          { type: "text", text: prompt },
        ],
      },
    ];
    const chatPrompt = processor.apply_chat_template(messages, {
      add_generation_prompt: true,
    });
    const inputs = await processor(image, chatPrompt, {
      add_special_tokens: false,
    });

    const maxNewTokens = Math.min(
      Math.max(message.maxNewTokens ?? MAX_NEW_TOKENS, 16),
      4096,
    );

    if (currentJobId !== id) return;

    stoppingCriteria = new InterruptableStoppingCriteria();
    let tokenCount = 0;
    let streamedText = "";

    const tokenizer = processor.tokenizer;
    if (!tokenizer) {
      throw new StageError(
        "load",
        "The model tokenizer is missing from the downloaded files.",
        "Clear the cache and retry. If it still fails, check that your network can reach huggingface.co.",
      );
    }

    const streamer = new TextStreamer(tokenizer, {
      skip_prompt: true,
      skip_special_tokens: true,
      token_callback_function: () => {
        tokenCount += 1;
      },
      callback_function: (text: string) => {
        streamedText += text;
        post({ type: "token", id, text, tokens: tokenCount });
      },
    });

    emitProgress({
      phase: "writing",
      backend: activeBackend,
      percent: 99,
      loadedBytes: MODEL_EXPECTED_BYTES[activeBackend],
      totalBytes: MODEL_EXPECTED_BYTES[activeBackend],
      bytesPerSecond: 0,
      currentFile: null,
      notice: fallbackNotice,
    });

    const started = performance.now();
    const outputs = await model.generate({
      ...inputs,
      do_sample: false,
      max_new_tokens: maxNewTokens,
      repetition_penalty: 1.05,
      streamer,
      stopping_criteria: stoppingCriteria,
    });
    const durationMs = performance.now() - started;

    if (currentJobId !== id) return;

    let raw = streamedText;
    try {
      const inputLength = inputs.input_ids?.dims?.at(-1) ?? 0;
      const generated = (outputs as unknown as Tensor).slice(
        null,
        [inputLength, null] as unknown as number[],
      );
      const decoded = processor.batch_decode(generated, { skip_special_tokens: true })?.[0];
      if (typeof decoded === "string" && decoded.trim()) raw = decoded;
    } catch {
      // Streamed text is a complete-enough fallback.
    }

    const truncated =
      tokenCount >= maxNewTokens && !/<\/html>\s*$/i.test(raw.trim());

    post({
      type: "complete",
      id,
      raw,
      durationMs,
      tokens: tokenCount,
      truncated,
      backend: activeBackend,
    });
  } catch (error) {
    if (currentJobId !== id) return;

    // A WebGPU run can load fine and still fail later (shader compilation, lost
    // device, driver limits). ONNX Runtime can stay in a bad state after that,
    // so ask the hook for a clean worker on CPU/WASM instead of reloading here.
    if (activeBackend === "webgpu" && !(error instanceof StageError)) {
      post({ type: "fallback", id, reason: shortMessage(error, 200) });
      return;
    }

    if (error instanceof StageError) {
      post({
        type: "error",
        id,
        stage: error.stage,
        message: error.message,
        hint: error.hint,
      });
      return;
    }
    const classified = classifyLoadError(error);
    post({
      type: "error",
      id,
      stage: "generate",
      message: classified.message,
      hint: /out of memory|oom|allocation|aborted|memory/i.test(classified.message)
        ? "The browser ran out of memory while writing code. Close heavy tabs, or switch to a browser with WebGPU."
        : "Try again. If the model returned broken output, simplify the screenshot or lower the complexity.",
    });
  } finally {
    if (currentJobId === id) {
      currentJobId = null;
      stoppingCriteria = null;
    }
  }
}

ctx.addEventListener("message", (event: MessageEvent<WorkerRequest>) => {
  const message = event.data;
  if (!message || typeof message !== "object") return;

  if (message.type === "config") {
    // Sent by the hook when a fresh worker must skip WebGPU (for example after
    // a WebGPU runtime failure). Sticky for the life of this worker.
    forceWasm = Boolean(message.preferWasm);
    if (message.notice !== undefined) fallbackNotice = message.notice;
    return;
  }

  if (message.type === "interrupt") {
    currentJobId = null;
    stoppingCriteria?.interrupt();
    return;
  }

  if (message.type === "generate") {
    if (currentJobId) {
      stoppingCriteria?.interrupt();
      currentJobId = null;
    }
    void runGenerate(message);
  }
});

ctx.addEventListener("error", (event) => {
  post({
    type: "error",
    id: currentJobId,
    stage: "generate",
    message: shortMessage(event.message || "The inference worker hit an unexpected error."),
    hint: "Reload the page and try again with fewer open tabs.",
  });
});
