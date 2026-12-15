import { REMOTE_KEY_SESSION_KEY, REMOTE_STORAGE_KEY } from "./constants";

export interface RemoteSettings {
  enabled: boolean;
  baseUrl: string;
  model: string;
}

export const DEFAULT_REMOTE_SETTINGS: RemoteSettings = {
  enabled: false,
  baseUrl: "https://api.openai.com/v1",
  model: "",
};

function storageGet(storage: Storage | undefined, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function storageSet(storage: Storage | undefined, key: string, value: string): void {
  try {
    storage?.setItem(key, value);
  } catch {
    // Private mode or full storage: settings are best-effort.
  }
}

export function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function validateRemoteSettings(settings: RemoteSettings): string | null {
  if (!settings.enabled) return null;
  const base = normalizeBaseUrl(settings.baseUrl);
  if (!base) return "Enter the endpoint base URL (for example https://api.openai.com/v1).";
  let parsed: URL;
  try {
    parsed = new URL(base);
  } catch {
    return "The endpoint URL is not valid.";
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return "The endpoint URL must start with http:// or https://.";
  }
  if (!settings.model.trim()) return "Enter the model name for your endpoint.";
  return null;
}

export function chatCompletionsUrl(baseUrl: string): string {
  const base = normalizeBaseUrl(baseUrl);
  if (/\/chat\/completions$/i.test(base)) return base;
  return `${base}/chat/completions`;
}

export function loadRemoteSettings(): RemoteSettings {
  if (typeof window === "undefined") return { ...DEFAULT_REMOTE_SETTINGS };
  const raw = storageGet(window.localStorage, REMOTE_STORAGE_KEY);
  if (!raw) return { ...DEFAULT_REMOTE_SETTINGS };
  try {
    const parsed = JSON.parse(raw) as Partial<RemoteSettings>;
    return {
      enabled: parsed.enabled === true,
      baseUrl: typeof parsed.baseUrl === "string" && parsed.baseUrl ? parsed.baseUrl : DEFAULT_REMOTE_SETTINGS.baseUrl,
      model: typeof parsed.model === "string" ? parsed.model : "",
    };
  } catch {
    return { ...DEFAULT_REMOTE_SETTINGS };
  }
}

export function saveRemoteSettings(settings: RemoteSettings): void {
  if (typeof window === "undefined") return;
  storageSet(
    window.localStorage,
    REMOTE_STORAGE_KEY,
    JSON.stringify({
      enabled: settings.enabled,
      baseUrl: normalizeBaseUrl(settings.baseUrl),
      model: settings.model.trim(),
    }),
  );
}

/** API keys are kept only for this browser tab, never in localStorage. */
export function loadRemoteKey(): string {
  if (typeof window === "undefined") return "";
  return storageGet(window.sessionStorage, REMOTE_KEY_SESSION_KEY) ?? "";
}

export function saveRemoteKey(key: string): void {
  if (typeof window === "undefined") return;
  if (key) storageSet(window.sessionStorage, REMOTE_KEY_SESSION_KEY, key);
  else {
    try {
      window.sessionStorage.removeItem(REMOTE_KEY_SESSION_KEY);
    } catch {
      // ignore
    }
  }
}
