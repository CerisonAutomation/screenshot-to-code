"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_NEW_TOKENS } from "@/lib/constants";
import type {
  AppError,
  Backend,
  LoadProgress,
  WorkerGeneratePayload,
  WorkerRequest,
  WorkerResponse,
} from "@/lib/types";

export type InferenceStatus = "idle" | "loading" | "generating";

export interface WorkerGeneration {
  raw: string;
  durationMs: number;
  tokens: number;
  truncated: boolean;
  backend: Backend;
}

interface PendingJob {
  id: string;
  resolve: (value: WorkerGeneration) => void;
  reject: (reason: AppError) => void;
}

export interface UseInferenceResult {
  status: InferenceStatus;
  busy: boolean;
  ready: boolean;
  progress: LoadProgress | null;
  backend: Backend | null;
  gpuName: string | null;
  fallbackNotice: string | null;
  error: AppError | null;
  tokens: number;
  streamText: string;
  generate: (payload: WorkerGeneratePayload) => Promise<WorkerGeneration>;
  stop: () => void;
  resetEngine: (options?: { clearCache?: boolean }) => Promise<void>;
  clearError: () => void;
}

function errorTitleFor(stage: string): string {
  switch (stage) {
    case "detect":
      return "Could not choose an inference backend";
    case "download":
      return "Model download failed";
    case "load":
      return "The model could not start";
    case "generate":
      return "Generation failed";
    default:
      return "Something went wrong";
  }
}

function makeId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

async function clearTransformersCaches(): Promise<void> {
  if (typeof caches === "undefined") return;
  try {
    const keys = await caches.keys();
    await Promise.all(
      keys.filter((key) => key.includes("transformers")).map((key) => caches.delete(key)),
    );
  } catch {
    // Cache API can be unavailable in private windows.
  }
}

export function useInference(): UseInferenceResult {
  const workerRef = useRef<Worker | null>(null);
  const pendingRef = useRef<PendingJob | null>(null);
  const readyRef = useRef(false);
  // Set after a WebGPU runtime failure: new workers skip WebGPU and load WASM.
  const preferWasmRef = useRef(false);
  const wasmNoticeRef = useRef<string | null>(null);

  const [status, setStatus] = useState<InferenceStatus>("idle");
  const [ready, setReady] = useState(false);
  const [progress, setProgress] = useState<LoadProgress | null>(null);
  const [backend, setBackend] = useState<Backend | null>(null);
  const [gpuName, setGpuName] = useState<string | null>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [error, setError] = useState<AppError | null>(null);
  const [tokens, setTokens] = useState(0);
  const [streamText, setStreamText] = useState("");

  const setReadyBoth = useCallback((value: boolean) => {
    readyRef.current = value;
    setReady(value);
  }, []);

  const terminateWorker = useCallback(() => {
    const worker = workerRef.current;
    workerRef.current = null;
    if (worker) {
      worker.onmessage = null;
      worker.onerror = null;
      worker.terminate();
    }
  }, []);

  const ensureWorker = useCallback((): Worker => {
    if (workerRef.current) return workerRef.current;

    const worker = new Worker(new URL("../workers/inference.worker.ts", import.meta.url), {
      type: "module",
      name: "screenshot-to-code-inference",
    });
    workerRef.current = worker;

    if (preferWasmRef.current) {
      const config: WorkerRequest = {
        type: "config",
        preferWasm: true,
        notice: wasmNoticeRef.current,
      };
      worker.postMessage(config);
    }

    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data;
      if (!message || typeof message !== "object") return;

      switch (message.type) {
        case "progress": {
          setProgress(message.progress);
          if (message.progress.backend) setBackend(message.progress.backend);
          if (message.progress.notice) setFallbackNotice(message.progress.notice);
          if (message.progress.phase === "reading" || message.progress.phase === "writing") {
            setStatus("generating");
          } else {
            setStatus("loading");
          }
          break;
        }
        case "backend": {
          setBackend(message.backend);
          setGpuName(message.gpuName);
          if (message.fallbackNotice) setFallbackNotice(message.fallbackNotice);
          // A backend switch (for example WebGPU to WASM) starts a fresh attempt.
          setTokens(0);
          setStreamText("");
          break;
        }
        case "token": {
          setTokens(message.tokens);
          setStreamText((previous) => {
            const next = previous + message.text;
            return next.length > 8000 ? next.slice(-8000) : next;
          });
          break;
        }
        case "complete": {
          const pending = pendingRef.current;
          pendingRef.current = null;
          setReadyBoth(true);
          setStatus("idle");
          setProgress(null);
          setTokens(message.tokens);
          pending?.resolve({
            raw: message.raw,
            durationMs: message.durationMs,
            tokens: message.tokens,
            truncated: message.truncated,
            backend: message.backend,
          });
          break;
        }
        case "fallback": {
          // ONNX Runtime can stay in a bad state after a WebGPU failure. Reject
          // with a private signal; generate() retries in a clean WASM worker.
          const pending = pendingRef.current;
          pendingRef.current = null;
          setProgress(null);
          setStreamText("");
          setTokens(0);
          pending?.reject({
            title: "Switching to CPU",
            detail: "WebGPU stopped while running the model. Retrying on the CPU/WASM engine.",
            fallbackReason: message.reason,
          } as AppError & { fallbackReason: string });
          break;
        }
        case "error": {
          const pending = pendingRef.current;
          pendingRef.current = null;
          const appError: AppError = {
            title: errorTitleFor(message.stage),
            detail: message.message,
            hint: message.hint,
            stage: message.stage,
          };
          setError(appError);
          setStatus("idle");
          setProgress(null);
          if (message.stage !== "generate") {
            setReadyBoth(false);
            terminateWorker();
          }
          pending?.reject(appError);
          break;
        }
        default:
          break;
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      const appError: AppError = {
        title: "The model process crashed",
        detail: event.message || "The browser stopped the inference worker.",
        hint: "This is usually memory pressure. Close heavy tabs, then retry. A desktop browser with WebGPU needs at least 3 GB of free memory.",
      };
      setError(appError);
      setStatus("idle");
      setProgress(null);
      setReadyBoth(false);
      terminateWorker();
      pending?.reject(appError);
      event.preventDefault();
    };

    return worker;
  }, [setReadyBoth, terminateWorker]);

  const startJob = useCallback(
    (payload: WorkerGeneratePayload): Promise<WorkerGeneration> => {
      const worker = ensureWorker();
      setError(null);
      setStatus("loading");
      setStreamText("");
      setTokens(0);

      if (readyRef.current) {
        setProgress((previous) =>
          previous
            ? { ...previous, phase: "reading", currentFile: null, notice: fallbackNotice }
            : previous,
        );
      } else {
        setProgress(null);
      }

      const id = makeId();
      return new Promise<WorkerGeneration>((resolve, reject) => {
        pendingRef.current = { id, resolve, reject };
        const request: WorkerRequest = {
          type: "generate",
          id,
          ...payload,
          maxNewTokens: payload.maxNewTokens ?? MAX_NEW_TOKENS,
        };
        worker.postMessage(request);
      });
    },
    [ensureWorker, fallbackNotice],
  );

  const generate = useCallback(
    async (payload: WorkerGeneratePayload): Promise<WorkerGeneration> => {
      try {
        return await startJob(payload);
      } catch (error) {
        const reason = (error as Partial<AppError & { fallbackReason?: string }> | null)
          ?.fallbackReason;
        if (!reason) throw error;

        // Retry once in a fresh worker that loads the WASM weights only.
        preferWasmRef.current = true;
        const notice = `WebGPU stopped while running the model (${reason}). Switched to the CPU/WASM engine.`;
        wasmNoticeRef.current = notice;
        setFallbackNotice(notice);
        setBackend("wasm");
        setError(null);
        terminateWorker();
        setReadyBoth(false);
        return await startJob(payload);
      }
    },
    [startJob, terminateWorker, setReadyBoth],
  );

  const stop = useCallback(() => {
    const pending = pendingRef.current;
    pendingRef.current = null;
    terminateWorker();
    setReadyBoth(false);
    setStatus("idle");
    setProgress(null);
    setStreamText("");
    setTokens(0);
    if (pending) {
      pending.reject({
        title: "Stopped",
        detail: "Generation stopped before the model finished.",
        cancelled: true,
      });
    }
  }, [setReadyBoth, terminateWorker]);

  const resetEngine = useCallback(
    async (options?: { clearCache?: boolean }) => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      terminateWorker();
      setReadyBoth(false);
      setStatus("idle");
      setProgress(null);
      setError(null);
      setStreamText("");
      setTokens(0);
      if (pending) {
        pending.reject({
          title: "Stopped",
          detail: "Engine reset.",
          cancelled: true,
        });
      }
      if (options?.clearCache) await clearTransformersCaches();
    },
    [setReadyBoth, terminateWorker],
  );

  const clearError = useCallback(() => setError(null), []);

  useEffect(() => {
    return () => {
      const pending = pendingRef.current;
      pendingRef.current = null;
      terminateWorker();
      if (pending) {
        pending.reject({ title: "Stopped", detail: "Page closed.", cancelled: true });
      }
    };
  }, [terminateWorker]);

  return {
    status,
    busy: status !== "idle",
    ready,
    progress,
    backend,
    gpuName,
    fallbackNotice,
    error,
    tokens,
    streamText,
    generate,
    stop,
    resetEngine,
    clearError,
  };
}
