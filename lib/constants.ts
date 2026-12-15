export const APP_NAME = "Screenshot to Code";
export const APP_DESCRIPTION =
  "Turn a screenshot into React + Tailwind and HTML + Tailwind code, fully in your browser.";

export const GITHUB_URL = "https://github.com/CerisonAutomation/screenshot-to-code";
export const REPO_AUDIT_URL = `${GITHUB_URL}/blob/main/docs/REPO_AUDIT.md`;
export const MODEL_CHOICE_URL = `${GITHUB_URL}/blob/main/docs/MODEL_CHOICE.md`;

/** Pinned ONNX export of LiquidAI/LFM2.5-VL-450M. */
export const MODEL_ID = "LiquidAI/LFM2.5-VL-450M-ONNX";
export const MODEL_REVISION = "95c283d4497a56477a83177079fa6b7121abb1b1";
export const MODEL_LABEL = "LFM2.5-VL-450M";
export const MODEL_PARAMS_LABEL = "450M";
export const MODEL_LICENSE = "LFM Open License v1.0";
export const MODEL_LICENSE_URL = "https://www.liquid.ai/lfm-license";
export const MODEL_PAGE_URL = `https://huggingface.co/${MODEL_ID}`;

/** Approximate download size for the quantized weights (decimal MB). */
export const MODEL_WEIGHT_BYTES = {
  webgpu: 804_013_654,
  wasm: 809_765_602,
} as const;

/**
 * Expected total bytes including tokenizer and config files. Used as the
 * denominator for the progress bar before every file size is known.
 */
export const MODEL_EXPECTED_BYTES = {
  webgpu: 810_000_000,
  wasm: 816_000_000,
} as const;

export const MODEL_SIZE_LABEL = "~770 MiB";

export const MAX_NEW_TOKENS = 1024;
export const MAX_IMAGE_EDGE = 1400;
export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
export const MIN_IMAGE_EDGE = 32;
export const MAX_HISTORY_ITEMS = 16;

export const ACCEPTED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const IMAGE_ACCEPT_ATTR = ACCEPTED_IMAGE_TYPES.join(",");

export const TAILWIND_BROWSER_VERSION = "4.3.5";
export const TAILWIND_BROWSER_CDN = `https://cdn.jsdelivr.net/npm/@tailwindcss/browser@${TAILWIND_BROWSER_VERSION}`;
export const TAILWIND_BROWSER_LOCAL_PATH = "/vendor/tailwindcss-browser.js";

export const REMOTE_STORAGE_KEY = "s2c:remote:v1";
export const REMOTE_KEY_SESSION_KEY = "s2c:remote-key:v1";
export const HISTORY_KEY = "s2c:history:v1";
