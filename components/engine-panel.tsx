"use client";

import {
  AlertTriangle,
  Check,
  Cpu,
  Globe,
  Info,
  LoaderCircle,
  RotateCcw,
  Settings2,
  Square,
  Zap,
} from "lucide-react";
import type { UseInferenceResult } from "@/hooks/use-inference";
import type { RemoteSettings } from "@/lib/settings";
import type { AppError } from "@/lib/types";
import { formatBytes, formatEta, cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface EnginePanelProps {
  inference: UseInferenceResult;
  remoteSettings: RemoteSettings;
  remoteBusy: boolean;
  error: AppError | null;
  hasResult: boolean;
  hasSource: boolean;
  onGenerate: () => void;
  onStop: () => void;
  onRetry: () => void;
  onRetryFresh: () => void;
  onOpenAdvanced: () => void;
}

function fileName(path: string | null): string | null {
  if (!path) return null;
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

function ProgressBar({
  percent,
  indeterminate,
  label,
}: {
  percent: number;
  indeterminate?: boolean;
  label: string;
}) {
  if (indeterminate) {
    return (
      <div
        role="progressbar"
        aria-label={label}
        className="progress-indeterminate h-2 w-full rounded-full bg-flame/15"
      />
    );
  }
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      className="h-2 w-full overflow-hidden rounded-full bg-ink/10"
    >
      <div
        className="h-full rounded-full bg-flame transition-[width] duration-300 ease-out"
        style={{ width: `${Math.max(2, Math.min(100, percent))}%` }}
      />
    </div>
  );
}

const LOCAL_FEATURES = [
  "No API key or account",
  "WebGPU first, CPU/WASM fallback",
  "Runs in a background worker",
];

export function EnginePanel({
  inference,
  remoteSettings,
  remoteBusy,
  error,
  hasResult,
  hasSource,
  onGenerate,
  onStop,
  onRetry,
  onRetryFresh,
  onOpenAdvanced,
}: EnginePanelProps) {
  const isRemote = remoteSettings.enabled;
  const busy = inference.busy || remoteBusy;
  const progress = inference.progress;
  const phase = remoteBusy ? "remote" : progress?.phase ?? (inference.busy ? "reading" : null);
  const showClearCache =
    !isRemote &&
    !remoteBusy &&
    Boolean(error?.stage && ["download", "load", "detect"].includes(error.stage));

  let phaseTitle = "Working…";
  let phaseSubtitle = "";
  let percent: number | null = null;
  let indeterminate = true;

  if (phase === "remote") {
    phaseTitle = "Asking your endpoint";
    phaseSubtitle = `${remoteSettings.model || "Remote model"} · waiting for the full response. Streaming is not used on this path.`;
  } else if (phase === "detecting") {
    phaseTitle = "Starting the local engine";
    phaseSubtitle =
      "Checking for WebGPU and the model cache. The first run downloads about 770 MiB.";
  } else if (phase === "downloading") {
    percent = progress?.percent ?? 0;
    indeterminate = false;
    phaseTitle = "Downloading the model once";
    phaseSubtitle =
      "Quantized weights stream from Hugging Face. Your browser caches every file for next time.";
  } else if (phase === "loading") {
    phaseTitle = "Waking up the model";
    phaseSubtitle =
      inference.backend === "webgpu"
        ? "Uploading weights and compiling WebGPU shaders. This is the quiet part."
        : "Preparing single-threaded CPU inference. This can take a moment.";
  } else if (phase === "writing") {
    phaseTitle = "Writing the code";
    phaseSubtitle = `${inference.tokens} token${inference.tokens === 1 ? "" : "s"} streamed from the local model.`;
  } else {
    phaseTitle = "Reading your screenshot";
    phaseSubtitle = "The vision encoder is mapping layout, text, color and components.";
  }

  const etaSeconds =
    phase === "downloading" && progress && progress.bytesPerSecond > 0 && progress.totalBytes > progress.loadedBytes
      ? (progress.totalBytes - progress.loadedBytes) / progress.bytesPerSecond
      : null;

  return (
    <div className="rounded-2xl border border-line bg-paper-3/90 p-4 shadow-[0_12px_36px_-30px_rgba(25,24,20,0.5)] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft">
          02 / Engine
        </span>
        {isRemote ? (
          <Badge variant="flame">Advanced</Badge>
        ) : inference.ready ? (
          <Badge variant="moss">Ready</Badge>
        ) : (
          <Badge variant="paper">Local</Badge>
        )}
      </div>

      <div className="mt-3">
        {busy ? (
          <div aria-live="polite">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-flame" aria-hidden="true" />
                  {phaseTitle}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{phaseSubtitle}</p>
              </div>
              {percent !== null && (
                <span className="shrink-0 font-mono text-2xl font-medium leading-none tracking-[-0.04em] text-ink tabular-nums">
                  {percent}%
                </span>
              )}
            </div>

            <div className="mt-3.5">
              <ProgressBar percent={percent ?? 0} indeterminate={indeterminate} label={phaseTitle} />
            </div>

            {phase === "downloading" && progress && (
              <div className="mt-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-[10px] uppercase tracking-[0.05em] text-ink-soft">
                  <span>
                    {formatBytes(progress.loadedBytes)} / {formatBytes(progress.totalBytes)}
                  </span>
                  <span>
                    {progress.filesKnown > 0
                      ? `${progress.filesDone} / ${progress.filesKnown} files`
                      : "Finding files…"}
                  </span>
                  <span>{etaSeconds !== null ? formatEta(etaSeconds) : progress.bytesPerSecond > 0 ? `${formatBytes(progress.bytesPerSecond)}/s` : "Starting…"}</span>
                </div>
                {fileName(progress.currentFile) && (
                  <p
                    className="truncate font-mono text-[10px] text-ink/40"
                    title={progress.currentFile ?? undefined}
                  >
                    {fileName(progress.currentFile)}
                  </p>
                )}
              </div>
            )}

            {phase === "writing" && (
              <pre
                aria-hidden="true"
                className="mt-3.5 max-h-24 overflow-hidden whitespace-pre-wrap break-all rounded-lg bg-ink px-3 py-2.5 font-mono text-[10px] leading-relaxed text-paper/75"
              >
                {inference.streamText.slice(-420) || "…"}
              </pre>
            )}

            {inference.fallbackNotice && (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-gold/30 bg-gold/[0.08] px-2.5 py-2 text-[11px] leading-relaxed text-[#6d4b13]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {inference.fallbackNotice}
              </p>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={onStop}
              className="mt-3.5 w-full bg-white"
            >
              <Square className="h-3 w-3 fill-current" aria-hidden="true" />
              Stop
            </Button>
          </div>
        ) : isRemote ? (
          <div>
            <div className="flex items-center gap-2">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-flame/10 text-flame-dark">
                <Globe className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">
                  {remoteSettings.model || "No model configured"}
                </p>
                <p className="truncate font-mono text-[10px] text-ink-soft" title={remoteSettings.baseUrl}>
                  {remoteSettings.baseUrl}
                </p>
              </div>
            </div>
            <p className="mt-3 text-xs leading-relaxed text-ink-soft">
              Screenshot and prompt go straight from this tab to your endpoint. It must allow browser
              (CORS) requests. The local model stays off.
            </p>
            {error && (
              <div className="mt-3 rounded-xl border border-flame/25 bg-flame/[0.06] p-3">
                <p className="flex items-start gap-2 text-sm font-semibold text-flame-dark">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  {error.title}
                </p>
                <p className="mt-1.5 break-words text-xs leading-relaxed text-ink-soft">{error.detail}</p>
                {error.hint && <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">{error.hint}</p>}
                <Button variant="accent" size="sm" onClick={onRetry} className="mt-3">
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Try again
                </Button>
              </div>
            )}
            <Button variant="accent" onClick={onGenerate} disabled={!hasSource} className="mt-4 w-full">
              <Zap className="h-4 w-4" aria-hidden="true" />
              {hasResult ? "Generate a fresh draft" : "Generate code"}
            </Button>
          </div>
        ) : error ? (
          <div className="rounded-xl border border-flame/25 bg-flame/[0.06] p-3.5">
            <p className="flex items-start gap-2 text-sm font-semibold text-flame-dark">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {error.title}
            </p>
            <p className="mt-2 break-words text-xs leading-relaxed text-ink-soft">{error.detail}</p>
            {error.hint && <p className="mt-2 text-xs leading-relaxed text-ink-soft">{error.hint}</p>}
            <div className="mt-3.5 flex flex-wrap gap-2">
              <Button variant="accent" size="sm" onClick={onRetry}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Try again
              </Button>
              {showClearCache && (
                <Button variant="outline" size="sm" onClick={onRetryFresh} className="bg-white">
                  Clear cache &amp; retry
                </Button>
              )}
            </div>
          </div>
        ) : inference.ready ? (
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
                <span className="h-2 w-2 rounded-full bg-moss" aria-hidden="true" />
                Model ready
              </span>
              <Badge variant="outline">
                {inference.backend === "webgpu" ? "WebGPU" : "CPU / WASM"}
              </Badge>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-soft">
              {inference.backend === "webgpu"
                ? `${inference.gpuName || "WebGPU adapter"} · weights are cached in this browser.`
                : "Single-threaded WASM fallback · weights are cached in this browser."}
            </p>
            <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-moss/25 bg-moss/[0.06] px-3 py-2.5 text-xs leading-relaxed text-[#2d523b]">
              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              The model stays loaded in its worker. Next runs skip the download and start right away.
            </div>
            <Button
              variant={hasResult ? "outline" : "accent"}
              onClick={onGenerate}
              disabled={!hasSource}
              className={cn("mt-3.5 w-full bg-white", !hasResult && "bg-flame")}
            >
              <Zap className="h-4 w-4" aria-hidden="true" />
              {hasResult ? "Generate a fresh draft" : "Generate code"}
            </Button>
          </div>
        ) : (
          <div>
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line bg-white text-ink">
                <Cpu className="h-4 w-4" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">LFM2.5-VL-450M, in your browser</p>
                <p className="mt-1 text-xs leading-relaxed text-ink-soft">
                  The first run downloads about 770 MiB (~804 MB) and caches it. Nothing is uploaded.
                </p>
              </div>
            </div>

            <ul className="mt-3.5 space-y-1.5">
              {LOCAL_FEATURES.map((feature) => (
                <li key={feature} className="flex items-center gap-2 text-xs text-ink-soft">
                  <Check className="h-3.5 w-3.5 shrink-0 text-moss" aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>

            {inference.fallbackNotice && (
              <p className="mt-3 flex items-start gap-1.5 rounded-lg border border-gold/30 bg-gold/[0.08] px-2.5 py-2 text-[11px] leading-relaxed text-[#6d4b13]">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {inference.fallbackNotice}
              </p>
            )}

            <Button variant="accent" onClick={onGenerate} disabled={!hasSource} className="mt-4 w-full">
              <Zap className="h-4 w-4" aria-hidden="true" />
              Generate code
            </Button>
            <p className="mt-2 text-center text-[11px] text-ink/45">
              First run also waits for the model to load. Later runs are much faster.
            </p>
          </div>
        )}
      </div>

      <div className="mt-4 border-t border-line/80 pt-3">
        <button
          type="button"
          onClick={onOpenAdvanced}
          disabled={busy}
          className="flex w-full items-center justify-between gap-2 rounded-lg px-0.5 py-1 text-left text-xs text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span className="inline-flex min-w-0 items-center gap-1.5">
            <Settings2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {isRemote ? "Endpoint settings" : "Advanced: custom endpoint"}
            </span>
          </span>
          <span className="shrink-0 font-mono text-[9px] uppercase tracking-[0.1em] text-ink/35">
            {isRemote ? "On" : "Off by default"}
          </span>
        </button>
      </div>
    </div>
  );
}
