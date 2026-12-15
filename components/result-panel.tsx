"use client";

import * as Tabs from "@radix-ui/react-tabs";
import { Braces, Eye, FileCode2, LoaderCircle, Square, Zap } from "lucide-react";
import type { UseInferenceResult } from "@/hooks/use-inference";
import type { RemoteSettings } from "@/lib/settings";
import type { GeneratedOutput, GenerationBackend, PreviewDevice } from "@/lib/types";
import { formatBytes, formatDuration, formatEta } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CodePane } from "@/components/code-pane";
import { PreviewPane } from "@/components/preview-pane";

export interface ResultPanelProps {
  result: GeneratedOutput | null;
  busy: boolean;
  remoteBusy: boolean;
  inference: UseInferenceResult;
  remoteSettings: RemoteSettings;
  activeTab: string;
  onTabChange: (tab: string) => void;
  previewDevice: PreviewDevice;
  onPreviewDeviceChange: (device: PreviewDevice) => void;
  onStop: () => void;
  onGenerate: () => void;
  onPick: () => void;
  hasSource: boolean;
  onNotify: (message: string, tone: "info" | "error") => void;
}

function backendLabel(backend: GenerationBackend): string {
  if (backend === "webgpu") return "WebGPU";
  if (backend === "wasm") return "CPU / WASM";
  return "Remote";
}

function backendBadge(backend: GenerationBackend): "moss" | "paper" | "flame" {
  if (backend === "webgpu") return "moss";
  if (backend === "wasm") return "paper";
  return "flame";
}

function baseName(path: string): string {
  const parts = path.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

const TAB_TRIGGER_CLASS =
  "relative inline-flex h-12 shrink-0 items-center gap-1.5 rounded-none px-3 text-[13px] font-medium text-ink-soft transition-colors after:absolute after:inset-x-3 after:bottom-0 after:h-[2px] after:rounded-full after:bg-transparent hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-flame data-[state=active]:text-ink data-[state=active]:after:bg-flame";

function Bar({
  percent,
  label,
}: {
  percent: number | null;
  label: string;
}) {
  if (percent === null) {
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

function BusyCanvas({
  inference,
  remoteBusy,
  remoteSettings,
  onStop,
}: {
  inference: UseInferenceResult;
  remoteBusy: boolean;
  remoteSettings: RemoteSettings;
  onStop: () => void;
}) {
  const progress = inference.progress;
  const phase = remoteBusy ? "remote" : progress?.phase ?? "reading";

  let kicker = "Local inference";
  let title = "Reading your screenshot";
  let subtitle = "The vision encoder is mapping layout, text, color and components.";
  let percent: number | null = null;

  if (phase === "remote") {
    kicker = "Remote endpoint";
    title = "Asking your endpoint";
    subtitle = "Waiting for the full response. The local browser model is not used on this path.";
  } else if (phase === "detecting") {
    kicker = "Local engine";
    title = "Starting the engine";
    subtitle = "Checking for WebGPU and the browser cache. The first run downloads about 770 MiB once.";
  } else if (phase === "downloading") {
    kicker = "One-time download";
    title = "Downloading the model";
    subtitle = "Quantized weights stream from Hugging Face and are cached by your browser.";
    percent = progress?.percent ?? 0;
  } else if (phase === "loading") {
    kicker = "Local engine";
    title = "Waking up the model";
    subtitle =
      inference.backend === "webgpu"
        ? "Uploading weights and compiling WebGPU shaders. This is the quiet part."
        : "Preparing single-threaded CPU inference. This can take a moment.";
  } else if (phase === "writing") {
    kicker = "Local inference";
    title = "Writing the code";
    subtitle = `The model is drafting HTML + Tailwind. ${inference.tokens} token${inference.tokens === 1 ? "" : "s"} so far.`;
  }

  const etaSeconds =
    phase === "downloading" && progress && progress.bytesPerSecond > 0 && progress.totalBytes > progress.loadedBytes
      ? (progress.totalBytes - progress.loadedBytes) / progress.bytesPerSecond
      : null;

  return (
    <div className="blueprint-grid thin-scrollbar flex h-full items-center justify-center overflow-y-auto p-5 sm:p-8">
      <div className="fade-in w-full max-w-xl rounded-2xl border border-line bg-paper-3/95 p-5 shadow-paper sm:p-7" aria-live="polite">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-flame-dark">
            <LoaderCircle className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
            {kicker}
          </span>
          {phase === "downloading" && (
            <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink/40">
              First run only
            </span>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
          <div className="min-w-0 flex-1">
            <h2 className="font-serif text-3xl leading-[1.05] tracking-[-0.02em] text-ink sm:text-4xl">
              {title}
            </h2>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-ink-soft">{subtitle}</p>
          </div>
          {percent !== null && (
            <span className="shrink-0 font-mono text-5xl font-medium leading-none tracking-[-0.06em] text-ink tabular-nums sm:text-6xl">
              {Math.round(percent)}
              <span className="text-2xl text-ink/40">%</span>
            </span>
          )}
        </div>

        <div className="mt-5">
          <Bar percent={percent} label={title} />
        </div>

        {phase === "downloading" && progress && (
          <div className="mt-4">
            <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-white/65 p-3">
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/40">Downloaded</p>
                <p className="mt-1 font-mono text-[11px] text-ink">
                  {formatBytes(progress.loadedBytes)}{" "}
                  <span className="text-ink/35">/ {formatBytes(progress.totalBytes)}</span>
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/40">Files</p>
                <p className="mt-1 font-mono text-[11px] text-ink">
                  {progress.filesKnown > 0 ? `${progress.filesDone} / ${progress.filesKnown}` : "Finding…"}
                </p>
              </div>
              <div>
                <p className="font-mono text-[9px] uppercase tracking-[0.12em] text-ink/40">Speed</p>
                <p className="mt-1 font-mono text-[11px] text-ink">
                  {etaSeconds !== null
                    ? formatEta(etaSeconds)
                    : progress.bytesPerSecond > 0
                      ? `${formatBytes(progress.bytesPerSecond)}/s`
                      : "Starting…"}
                </p>
              </div>
            </div>
            {progress.currentFile && (
              <p className="mt-2.5 truncate font-mono text-[10px] text-ink/40" title={progress.currentFile}>
                Fetching {baseName(progress.currentFile)}
              </p>
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-ink/45">
              Keep this tab open while the weights download. After this, the browser serves them from
              its cache.
            </p>
          </div>
        )}

        {phase === "writing" && (
          <div className="mt-4 overflow-hidden rounded-xl border border-paper/10 bg-ink">
            <div className="flex items-center justify-between border-b border-paper/10 px-3.5 py-2 font-mono text-[10px] uppercase tracking-[0.1em] text-paper/40">
              <span>html + tailwind</span>
              <span>{inference.tokens} tokens</span>
            </div>
            <pre
              aria-hidden="true"
              className="h-36 overflow-hidden whitespace-pre-wrap break-all px-3.5 py-3 font-mono text-[10.5px] leading-relaxed text-paper/80 sm:h-44"
            >
              {inference.streamText.slice(-1100) || "…"}
            </pre>
          </div>
        )}

        {phase === "reading" && (
          <p className="mt-4 rounded-xl border border-line bg-white/60 px-3.5 py-3 font-mono text-[10.5px] leading-relaxed text-ink-soft">
            A 450M vision-language model reads the screenshot in one pass. Dense layouts can take a
            minute or more on CPU.
          </p>
        )}

        {phase === "remote" && (
          <div className="mt-4 rounded-xl border border-line bg-white/60 px-3.5 py-3">
            <p className="truncate text-sm font-medium text-ink">
              {remoteSettings.model || "Remote model"}
            </p>
            <p className="mt-0.5 truncate font-mono text-[10px] text-ink-soft">{remoteSettings.baseUrl}</p>
            <p className="mt-2 text-[11px] leading-relaxed text-ink/45">
              Your screenshot and prompt go from this tab to the endpoint above.
            </p>
          </div>
        )}

        <Button variant="outline" onClick={onStop} className="mt-5 w-full bg-white">
          <Square className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
          Stop
        </Button>
        <p className="mt-3 text-center text-[11px] leading-relaxed text-ink/45">
          {phase === "remote"
            ? "The request runs in this tab. Stop aborts the fetch."
            : "Inference runs in a Web Worker. Scrolling and typing stay responsive."}
        </p>
      </div>
    </div>
  );
}

function EmptyCanvas({
  hasSource,
  onGenerate,
  onPick,
}: {
  hasSource: boolean;
  onGenerate: () => void;
  onPick: () => void;
}) {
  return (
    <div className="blueprint-grid flex h-full items-center justify-center overflow-y-auto p-6 sm:p-10">
      <div className="w-full max-w-md text-center">
        <div className="mx-auto grid h-20 w-20 place-items-center rounded-2xl border border-ink/15 bg-paper-3 shadow-lift">
          <Braces className="h-8 w-8 text-flame" aria-hidden="true" />
        </div>
        <p className="mt-5 font-mono text-[10px] uppercase tracking-[0.18em] text-ink-soft">
          Canvas / 04
        </p>
        <h2 className="mt-2 font-serif text-3xl font-medium leading-tight tracking-[-0.02em] text-ink sm:text-[2.1rem]">
          Your code will land here.
        </h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-ink-soft">
          {hasSource
            ? "Press Generate code. The local model reads your screenshot, then returns a preview, an HTML + Tailwind document and a React + Tailwind component. The first run downloads the model once."
            : "Add a screenshot first, or pick one from the sample gallery on the home page."}
        </p>

        <div className="mt-6">
          {hasSource ? (
            <Button variant="accent" size="lg" onClick={onGenerate} className="w-full sm:w-auto">
              <Zap className="h-4 w-4" aria-hidden="true" />
              Generate code
            </Button>
          ) : (
            <Button variant="accent" size="lg" onClick={onPick} className="w-full sm:w-auto">
              Choose a screenshot
            </Button>
          )}
        </div>

        <ol className="mx-auto mt-7 grid max-w-sm grid-cols-3 gap-2 text-left">
          {[
            ["01", "Read", "Vision model"],
            ["02", "Draft", "HTML + Tailwind"],
            ["03", "Ship", "Copy or download"],
          ].map(([number, label, note]) => (
            <li key={number} className="rounded-xl border border-line bg-paper-3/80 px-3 py-2.5">
              <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-flame-dark">{number}</span>
              <p className="mt-0.5 text-xs font-medium text-ink">{label}</p>
              <p className="mt-0.5 text-[10px] leading-snug text-ink-soft">{note}</p>
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

export function ResultPanel({
  result,
  busy,
  remoteBusy,
  inference,
  remoteSettings,
  activeTab,
  onTabChange,
  previewDevice,
  onPreviewDeviceChange,
  onStop,
  onGenerate,
  onPick,
  hasSource,
  onNotify,
}: ResultPanelProps) {
  const showResult = Boolean(result) && !busy;

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-paper-3 shadow-paper">
      <div className="flex items-center justify-between gap-3 border-b border-line bg-paper-3 px-4 py-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-flame" aria-hidden="true" />
          Output / 04
        </div>
        {showResult && result ? (
          <div className="flex min-w-0 items-center gap-2">
            <span className="hidden truncate font-mono text-[10px] text-ink/40 lg:inline">
              {result.model} · {formatDuration(result.durationMs)} · {result.tokens} tok
            </span>
            <Badge variant={backendBadge(result.backend)}>{backendLabel(result.backend)}</Badge>
          </div>
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-ink/40">
            {busy ? "Working" : hasSource ? "Waiting for Generate" : "Waiting for input"}
          </span>
        )}
      </div>

      <Tabs.Root value={activeTab} onValueChange={onTabChange} className="flex flex-col">
        <div className="no-scrollbar flex items-center overflow-x-auto border-b border-line bg-paper-3 px-2 sm:px-3">
          <Tabs.List className="flex h-12 items-center gap-0.5" aria-label="Output views">
            <Tabs.Trigger value="preview" className={TAB_TRIGGER_CLASS}>
              <Eye className="h-4 w-4" aria-hidden="true" />
              Preview
            </Tabs.Trigger>
            <Tabs.Trigger value="react" className={TAB_TRIGGER_CLASS} aria-label="React + Tailwind">
              <Braces className="h-4 w-4" aria-hidden="true" />
              React <span className="hidden sm:inline">+ Tailwind</span>
            </Tabs.Trigger>
            <Tabs.Trigger value="html" className={TAB_TRIGGER_CLASS} aria-label="HTML + Tailwind">
              <FileCode2 className="h-4 w-4" aria-hidden="true" />
              HTML <span className="hidden sm:inline">+ Tailwind</span>
            </Tabs.Trigger>
          </Tabs.List>
        </div>

        <div className="h-[620px] bg-paper-3 sm:h-[680px] xl:h-[740px]">
          {busy ? (
            <BusyCanvas
              inference={inference}
              remoteBusy={remoteBusy}
              remoteSettings={remoteSettings}
              onStop={onStop}
            />
          ) : result ? (
            <>
              <Tabs.Content value="preview" className="h-full focus-visible:outline-none">
                <PreviewPane
                  result={result}
                  device={previewDevice}
                  onDeviceChange={onPreviewDeviceChange}
                />
              </Tabs.Content>
              <Tabs.Content value="react" className="h-full focus-visible:outline-none">
                <CodePane
                  code={result.reactCode}
                  filename="GeneratedUI.tsx"
                  mime="text/tsx"
                  footNote="React 19 component derived locally from the sanitized HTML. Tailwind classes are kept; inline CSS becomes style objects."
                  onNotify={onNotify}
                />
              </Tabs.Content>
              <Tabs.Content value="html" className="h-full focus-visible:outline-none">
                <CodePane
                  code={result.html}
                  filename="index.html"
                  mime="text/html"
                  footNote="Complete HTML document. The export loads the Tailwind browser runtime from jsDelivr; the live preview uses a bundled local copy."
                  onNotify={onNotify}
                />
              </Tabs.Content>
            </>
          ) : (
            <EmptyCanvas hasSource={hasSource} onGenerate={onGenerate} onPick={onPick} />
          )}
        </div>
      </Tabs.Root>
    </div>
  );
}
