#!/usr/bin/env tsx
/**
 * Screenshot to Code CLI.
 *
 * The default model is browser-only: it runs in the app at `/` with no API key.
 * This CLI exposes the same audit/model metadata and can run the same prompt
 * through an OpenAI-compatible vision endpoint when you supply one.
 *
 *   npm run s2c -- audit [--json]
 *   npm run s2c -- models [--json]
 *   npm run s2c -- generate <image> [options]
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DOMParser as LinkeDOMParser } from "linkedom";
import {
  MAX_IMAGE_EDGE,
  MAX_NEW_TOKENS,
  MAX_UPLOAD_BYTES,
  MODEL_EXPECTED_BYTES,
  MODEL_ID,
  MODEL_LABEL,
  MODEL_LICENSE,
  MODEL_LICENSE_URL,
  MODEL_PARAMS_LABEL,
  MODEL_REVISION,
  MODEL_SIZE_LABEL,
  MODEL_WEIGHT_BYTES,
} from "../lib/constants";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AUDIT_PATH = path.join(ROOT, "docs", "repo-audit.json");

// lib/extract.ts and lib/convert.ts use the browser DOMParser at call time.
(globalThis as unknown as { DOMParser: unknown }).DOMParser = LinkeDOMParser;

interface AuditRepo {
  name: string;
  url: string;
  stars: number;
  license: string;
  architecture: string;
  modelApproach: string;
  strengths: string[];
  weaknesses: string[];
  safeToReuse: string;
  reuseDecision: string;
}

interface AuditExcluded {
  name: string;
  url: string;
  stars: number;
  license: string;
  reason: string;
}

interface AuditFile {
  generatedAt: string;
  starCountsAsOf: string;
  method: string;
  repos: AuditRepo[];
  excluded: AuditExcluded[];
  searchNotes: string[];
}

function pad(value: string, width: number): string {
  return value.length > width ? `${value.slice(0, width - 1)}…` : value.padEnd(width);
}

function printHelp(): void {
  console.log(`Screenshot to Code CLI

Usage:
  npm run s2c -- audit [--json]
      Print the repository audit table (docs/repo-audit.json).

  npm run s2c -- models [--json]
      Print the default browser model, license and weight sizes.

  npm run s2c -- generate <image> [options]
      Generate HTML + Tailwind and React + Tailwind through an
      OpenAI-compatible vision endpoint. The default local model is
      browser-only and is not run by this CLI.

      Options:
        --edit <text>       Instruction to edit an existing HTML document
        --html <file>       Existing HTML file for --edit
        --endpoint <url>    OpenAI-compatible base URL (or S2C_ENDPOINT / OPENAI_BASE_URL)
        --model <name>      Vision model name (or S2C_MODEL / OPENAI_MODEL)
        --api-key <key>     API key (or S2C_API_KEY / OPENAI_API_KEY); prefer the env var
        --out <base>        Output base path without extension (default: s2c-output)
        --json              Print a JSON summary instead of prose

Environment:
  S2C_ENDPOINT, S2C_MODEL, S2C_API_KEY
  OPENAI_BASE_URL, OPENAI_MODEL, OPENAI_API_KEY (fallbacks)

Examples:
  npm run s2c -- audit
  npm run s2c -- models
  npm run s2c -- generate screenshot.png --endpoint https://api.openai.com/v1 --model gpt-4o --out out/aster
`);
}

function parseFlags(argv: string[]): { positionals: string[]; flags: Record<string, string | boolean> } {
  const positionals: string[] = [];
  const flags: Record<string, string | boolean> = {};
  const valueFlags = new Set(["--edit", "--html", "--endpoint", "--model", "--api-key", "--out"]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--")) {
      positionals.push(arg);
      continue;
    }
    if (valueFlags.has(arg)) {
      const next = argv[i + 1];
      if (next === undefined || next.startsWith("--")) {
        throw new Error(`Missing value for ${arg}`);
      }
      flags[arg.slice(2)] = next;
      i += 1;
    } else {
      flags[arg.slice(2)] = true;
    }
  }
  return { positionals, flags };
}

async function loadAudit(): Promise<AuditFile> {
  const raw = await readFile(AUDIT_PATH, "utf8");
  return JSON.parse(raw) as AuditFile;
}

async function runAudit(flags: Record<string, string | boolean>): Promise<void> {
  const audit = await loadAudit();
  if (flags.json) {
    console.log(JSON.stringify(audit, null, 2));
    return;
  }

  console.log(`Repository audit (stars and licenses as of ${audit.starCountsAsOf})`);
  console.log(audit.method);
  console.log("");

  const columns: Array<[string, number]> = [
    ["Repository", 36],
    ["License", 28],
    ["Stars", 8],
    ["Reuse", 15],
    ["Model approach", 64],
  ];
  console.log(columns.map(([label, width]) => pad(label, width)).join("  "));
  console.log(columns.map(([, width]) => "-".repeat(width)).join("  "));
  for (const repo of audit.repos) {
    console.log(
      [
        pad(repo.name, 36),
        pad(repo.license, 28),
        pad(String(repo.stars), 8),
        pad(repo.safeToReuse, 15),
        pad(repo.modelApproach, 64),
      ].join("  "),
    );
  }

  console.log("\nExcluded from reuse:");
  for (const repo of audit.excluded) {
    console.log(`- ${repo.name} (${repo.license}, ${repo.stars} stars): ${repo.reason}`);
  }

  console.log("\nSearch notes:");
  for (const note of audit.searchNotes) console.log(`- ${note}`);

  console.log("\nNo code was copied from any audited repository. See docs/REPO_AUDIT.md.");
}

async function runModels(flags: Record<string, string | boolean>): Promise<void> {
  const info = {
    model: MODEL_ID,
    label: MODEL_LABEL,
    params: MODEL_PARAMS_LABEL,
    revision: MODEL_REVISION,
    license: MODEL_LICENSE,
    licenseUrl: MODEL_LICENSE_URL,
    runtime: "Transformers.js 4.3.2 in a browser Web Worker (WebGPU first, WASM fallback)",
    weights: {
      webgpu: { dtypes: { vision_encoder: "fp16", embed_tokens: "fp16", decoder_model_merged: "q4" }, bytes: MODEL_WEIGHT_BYTES.webgpu },
      wasm: { dtypes: { vision_encoder: "q4", embed_tokens: "fp32", decoder_model_merged: "q4" }, bytes: MODEL_WEIGHT_BYTES.wasm },
    },
    downloadDenominatorBytes: MODEL_EXPECTED_BYTES,
    sizeLabel: MODEL_SIZE_LABEL,
    limits: { maxNewTokens: MAX_NEW_TOKENS, maxImageEdge: MAX_IMAGE_EDGE, maxUploadBytes: MAX_UPLOAD_BYTES },
  };

  if (flags.json) {
    console.log(JSON.stringify(info, null, 2));
    return;
  }

  console.log(`Default local model: ${info.model} @ ${info.revision}`);
  console.log(`Family/label: ${info.label} (${info.params} parameters)`);
  console.log(`Runtime: ${info.runtime}`);
  console.log(`License: ${info.license} (${info.licenseUrl}) - weights are fetched at runtime, not redistributed`);
  console.log(`WebGPU weights: ${MODEL_WEIGHT_BYTES.webgpu.toLocaleString("en-US")} bytes (${MODEL_SIZE_LABEL})`);
  console.log(`WASM weights:   ${MODEL_WEIGHT_BYTES.wasm.toLocaleString("en-US")} bytes (${MODEL_SIZE_LABEL})`);
  console.log(`Progress denominator: WebGPU ${MODEL_EXPECTED_BYTES.webgpu.toLocaleString("en-US")} bytes, WASM ${MODEL_EXPECTED_BYTES.wasm.toLocaleString("en-US")} bytes`);
  console.log(`Limits: ${MAX_NEW_TOKENS} new tokens, ${MAX_IMAGE_EDGE}px max edge, ${Math.round(MAX_UPLOAD_BYTES / 1024 / 1024)} MB upload`);
}

function mimeFor(file: string): string {
  const ext = path.extname(file).toLowerCase();
  if (ext === ".png") return "image/png";
  if (ext === ".webp") return "image/webp";
  if (ext === ".jpg" || ext === ".jpeg") return "image/jpeg";
  throw new Error(`Unsupported image type "${ext || "(none)"}". Use PNG, JPEG or WebP.`);
}

async function runGenerate(positionals: string[], flags: Record<string, string | boolean>): Promise<void> {
  const imagePath = positionals[0];
  if (!imagePath) throw new Error("Missing image path. Run `npm run s2c -- --help` for usage.");

  const endpoint = String(flags.endpoint ?? process.env.S2C_ENDPOINT ?? process.env.OPENAI_BASE_URL ?? "").trim();
  const model = String(flags.model ?? process.env.S2C_MODEL ?? process.env.OPENAI_MODEL ?? "").trim();
  const apiKey = String(flags["api-key"] ?? process.env.S2C_API_KEY ?? process.env.OPENAI_API_KEY ?? "").trim();

  if (!endpoint || !model) {
    console.error(
      [
        "The default LFM2.5-VL-450M model runs only in the browser app (no API key, no server).",
        "To generate from this CLI, pass an OpenAI-compatible vision endpoint:",
        "  npm run s2c -- generate <image> --endpoint <base-url> --model <vision-model>",
        "Or open the app and press Generate code.",
      ].join("\n"),
    );
    process.exitCode = 2;
    return;
  }

  const image = await readFile(path.resolve(process.cwd(), imagePath));
  if (image.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error(`Image is ${image.byteLength} bytes; the limit is ${MAX_UPLOAD_BYTES} bytes.`);
  }
  const mime = mimeFor(imagePath);
  const imageDataUrl = `data:${mime};base64,${image.toString("base64")}`;

  let instruction: string | undefined;
  let previousHtml: string | undefined;
  if (flags.edit !== undefined) {
    instruction = String(flags.edit).trim();
    if (!instruction) throw new Error("--edit needs a non-empty instruction.");
    const htmlFlag = flags.html;
    if (typeof htmlFlag !== "string") throw new Error("--edit requires --html <file> with the current HTML.");
    previousHtml = await readFile(path.resolve(process.cwd(), htmlFlag), "utf8");
  } else if (flags.html !== undefined) {
    throw new Error("--html is only used together with --edit.");
  }

  // Import lazily so `audit` and `models` do not load browser-oriented modules.
  const { generateWithOpenAICompatible } = await import("../lib/remote");
  const { finalizeGeneratedOutput } = await import("../lib/pipeline");

  console.error(`Asking ${model} at ${endpoint} ...`);
  const { raw, durationMs } = await generateWithOpenAICompatible(
    { baseUrl: endpoint, model, apiKey },
    { imageDataUrl, instruction, previousHtml },
  );
  const output = finalizeGeneratedOutput(raw, {
    backend: "remote",
    model,
    durationMs,
    tokens: 0,
    truncated: false,
  });

  const baseFlag = typeof flags.out === "string" ? flags.out : "s2c-output";
  const basePath = path.resolve(process.cwd(), baseFlag.replace(/\.(html|tsx)$/i, ""));
  await mkdir(path.dirname(basePath), { recursive: true });
  const htmlPath = `${basePath}.html`;
  const tsxPath = `${basePath}.tsx`;
  await writeFile(htmlPath, output.html, "utf8");
  await writeFile(tsxPath, output.reactCode, "utf8");

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          backend: output.backend,
          model: output.model,
          durationMs: Math.round(output.durationMs),
          htmlPath,
          tsxPath,
          htmlBytes: Buffer.byteLength(output.html),
          reactBytes: Buffer.byteLength(output.reactCode),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`Wrote ${path.relative(process.cwd(), htmlPath)} (${output.html.length} chars)`);
    console.log(`Wrote ${path.relative(process.cwd(), tsxPath)} (${output.reactCode.length} chars)`);
    console.log(`Model: ${output.model} · ${Math.round(output.durationMs)} ms`);
  }
}

async function main(): Promise<void> {
  const { positionals, flags } = parseFlags(process.argv.slice(2));
  const command = positionals.shift();

  if (!command || command === "help" || flags.help) {
    printHelp();
    return;
  }

  switch (command) {
    case "audit":
      await runAudit(flags);
      break;
    case "models":
      await runModels(flags);
      break;
    case "generate":
      await runGenerate(positionals, flags);
      break;
    default:
      throw new Error(`Unknown command "${command}". Run with --help for usage.`);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`s2c: ${message}`);
  process.exitCode = 1;
});
