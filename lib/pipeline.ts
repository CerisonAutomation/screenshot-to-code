import { htmlToReactTsx } from "./convert";
import { extractHtml, normalizeGeneratedHtml } from "./extract";
import { MODEL_LABEL } from "./constants";
import type { GeneratedOutput, GenerationBackend } from "./types";

export class OutputError extends Error {
  hint: string;
  constructor(message: string, hint: string) {
    super(message);
    this.name = "OutputError";
    this.hint = hint;
  }
}

export interface FinalizeMeta {
  backend: GenerationBackend;
  model?: string;
  durationMs: number;
  tokens: number;
  truncated: boolean;
}

/**
 * Turns raw model text into sanitized HTML and a React + Tailwind component.
 * Throws OutputError when the model did not return usable markup.
 */
export function finalizeGeneratedOutput(raw: string, meta: FinalizeMeta): GeneratedOutput {
  const extracted = extractHtml(raw);
  if (!extracted) {
    throw new OutputError(
      "The model finished, but it did not return usable HTML.",
      "Try again, start from a simpler screenshot, or enable the optional OpenAI-compatible endpoint in Advanced.",
    );
  }

  const html = normalizeGeneratedHtml(extracted);
  const reactCode = htmlToReactTsx(html);

  return {
    raw,
    html,
    reactCode,
    backend: meta.backend,
    model: meta.model ?? (meta.backend === "remote" ? "Remote model" : MODEL_LABEL),
    durationMs: meta.durationMs,
    tokens: meta.tokens,
    truncated: meta.truncated,
  };
}
