import { REMOTE_SYSTEM_PROMPT, buildRemoteUserPrompt, type PromptInput } from "./prompts";
import { chatCompletionsUrl, normalizeBaseUrl, validateRemoteSettings } from "./settings";
import type { RemoteConfig } from "./types";

export interface RemoteGenerateInput extends PromptInput {
  imageDataUrl: string;
  signal?: AbortSignal;
}

interface ChatContentPart {
  type: "text" | "image_url";
  text?: string;
  image_url?: { url: string };
}

interface ChatMessage {
  role: "system" | "user";
  content: string | ChatContentPart[];
}

export class RemoteGenerationError extends Error {
  hint?: string;
  constructor(message: string, hint?: string) {
    super(message);
    this.name = "RemoteGenerationError";
    this.hint = hint;
  }
}

export function buildRemoteMessages(input: RemoteGenerateInput): ChatMessage[] {
  return [
    { role: "system", content: REMOTE_SYSTEM_PROMPT },
    {
      role: "user",
      content: [
        { type: "text", text: buildRemoteUserPrompt(input) },
        { type: "image_url", image_url: { url: input.imageDataUrl } },
      ],
    },
  ];
}

export function extractCompletionText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const data = payload as {
    choices?: Array<{
      message?: { content?: string | Array<{ type?: string; text?: string }> };
      text?: string;
    }>;
    error?: { message?: string };
    message?: string;
  };

  const choice = data.choices?.[0];
  const content = choice?.message?.content;
  if (typeof content === "string" && content.trim()) return content;
  if (Array.isArray(content)) {
    const joined = content
      .map((part) => (typeof part?.text === "string" ? part.text : ""))
      .join("")
      .trim();
    if (joined) return joined;
  }
  if (typeof choice?.text === "string" && choice.text.trim()) return choice.text;
  return null;
}

function extractErrorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object") {
    const data = payload as { error?: { message?: string } | string; message?: string };
    if (typeof data.error === "string") return data.error;
    if (data.error && typeof data.error.message === "string") return data.error.message;
    if (typeof data.message === "string") return data.message;
  }
  return fallback;
}

export async function generateWithOpenAICompatible(
  config: RemoteConfig,
  input: RemoteGenerateInput,
): Promise<{ raw: string; durationMs: number }> {
  const validation = validateRemoteSettings({
    enabled: true,
    baseUrl: config.baseUrl,
    model: config.model,
  });
  if (validation) throw new RemoteGenerationError(validation);

  const url = chatCompletionsUrl(config.baseUrl);
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new RemoteGenerationError("The endpoint URL is not valid.");
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.apiKey?.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

  const started = performance.now();
  let response: Response;
  try {
    response = await fetch(parsed.toString(), {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: config.model.trim(),
        messages: buildRemoteMessages(input),
        temperature: 0.2,
        stream: false,
      }),
      signal: input.signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new RemoteGenerationError(
      "Could not reach the endpoint.",
      "Check the URL, that the server is running, and that it allows browser (CORS) requests.",
    );
  }

  const rawBody = await response.text();
  let payload: unknown = null;
  try {
    payload = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    // Keep payload null; the status and text below explain the failure.
  }

  if (!response.ok) {
    const detail = extractErrorMessage(payload, rawBody.slice(0, 240) || response.statusText);
    throw new RemoteGenerationError(
      `Endpoint returned ${response.status}: ${detail}`,
      response.status === 401 || response.status === 403
        ? "Check the API key and whether it can access this model."
        : response.status === 404
          ? "Check the base URL and model name."
          : undefined,
    );
  }

  const text = extractCompletionText(payload);
  if (!text) {
    throw new RemoteGenerationError(
      "The endpoint answered without any text.",
      "Make sure the model supports image input and the OpenAI chat completions format.",
    );
  }

  return { raw: text, durationMs: performance.now() - started };
}

export { normalizeBaseUrl };
