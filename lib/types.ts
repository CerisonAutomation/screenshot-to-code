import {
  MAX_NEW_TOKENS,
  MAX_IMAGE_EDGE,
  MIN_IMAGE_EDGE,
  MAX_UPLOAD_BYTES,
  ACCEPTED_IMAGE_TYPES,
  MAX_HISTORY_ITEMS,
} from "./constants";

export type Backend = "webgpu" | "wasm";
export type GenerationBackend = Backend | "remote";
export type GenerationKind = "create" | "edit";
export type PreviewDevice = "desktop" | "mobile";

export interface LoadProgress {
  phase: "detecting" | "downloading" | "loading" | "reading" | "writing";
  backend: Backend | null;
  percent: number;
  loadedBytes: number;
  totalBytes: number;
  filesKnown: number;
  filesDone: number;
  currentFile: string | null;
  bytesPerSecond: number;
  fromCacheHint: boolean;
  notice: string | null;
}

export interface GeneratedOutput {
  raw: string;
  html: string;
  reactCode: string;
  backend: GenerationBackend;
  model: string;
  durationMs: number;
  tokens: number;
  truncated: boolean;
}

export interface GenerationRecord {
  id: string;
  createdAt: number;
  title: string;
  kind: GenerationKind;
  instruction: string | null;
  imageDataUrl: string;
  imageWidth: number;
  imageHeight: number;
  html: string;
  reactCode: string;
  backend: GenerationBackend;
  model: string;
  durationMs: number;
  tokens: number;
  truncated: boolean;
}

export interface SourceImage {
  dataUrl: string;
  width: number;
  height: number;
  name: string;
  sampleId?: string;
}

export interface WorkerGeneratePayload {
  imageDataUrl: string;
  instruction?: string;
  previousHtml?: string;
  maxNewTokens?: number;
}

export interface WorkerProgressMessage {
  type: "progress";
  progress: LoadProgress;
}

export interface WorkerBackendMessage {
  type: "backend";
  backend: Backend;
  gpuName: string | null;
  fallbackNotice: string | null;
}

export interface WorkerTokenMessage {
  type: "token";
  id: string;
  text: string;
  tokens: number;
}

export interface WorkerCompleteMessage {
  type: "complete";
  id: string;
  raw: string;
  durationMs: number;
  tokens: number;
  truncated: boolean;
  backend: Backend;
}

export interface WorkerErrorMessage {
  type: "error";
  id: string | null;
  stage: "detect" | "download" | "load" | "generate";
  message: string;
  hint?: string;
}

export interface WorkerFallbackMessage {
  type: "fallback";
  id: string;
  reason: string;
}

export type WorkerResponse =
  | WorkerProgressMessage
  | WorkerBackendMessage
  | WorkerTokenMessage
  | WorkerCompleteMessage
  | WorkerFallbackMessage
  | WorkerErrorMessage;

export interface WorkerGenerateMessage extends WorkerGeneratePayload {
  type: "generate";
  id: string;
}

export interface WorkerInterruptMessage {
  type: "interrupt";
}

export interface WorkerConfigMessage {
  type: "config";
  preferWasm: boolean;
  notice?: string | null;
}

export type WorkerRequest =
  | WorkerGenerateMessage
  | WorkerInterruptMessage
  | WorkerConfigMessage;

export interface AppError {
  title: string;
  detail: string;
  hint?: string;
  stage?: string;
  cancelled?: boolean;
}

export interface RemoteConfig {
  baseUrl: string;
  model: string;
  apiKey?: string;
}

export const LIMITS = {
  maxNewTokens: MAX_NEW_TOKENS,
  maxImageEdge: MAX_IMAGE_EDGE,
  minImageEdge: MIN_IMAGE_EDGE,
  maxUploadBytes: MAX_UPLOAD_BYTES,
  acceptedImageTypes: ACCEPTED_IMAGE_TYPES,
  maxHistoryItems: MAX_HISTORY_ITEMS,
} as const;
