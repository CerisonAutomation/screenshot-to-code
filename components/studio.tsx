"use client";

import { useRef, useState, type DragEvent, type FormEvent } from "react";
import { ArrowLeft, LoaderCircle, RefreshCw, Trash2, WandSparkles } from "lucide-react";
import type { UseInferenceResult } from "@/hooks/use-inference";
import type { RemoteSettings } from "@/lib/settings";
import type {
  AppError,
  GeneratedOutput,
  PreviewDevice,
  SourceImage,
} from "@/lib/types";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EnginePanel } from "@/components/engine-panel";
import { ResultPanel } from "@/components/result-panel";

export interface StudioProps {
  source: SourceImage;
  title: string;
  result: GeneratedOutput | null;
  inference: UseInferenceResult;
  remoteSettings: RemoteSettings;
  remoteBusy: boolean;
  error: AppError | null;
  activeTab: string;
  previewDevice: PreviewDevice;
  onTabChange: (tab: string) => void;
  onPreviewDeviceChange: (device: PreviewDevice) => void;
  onBack: () => void;
  onPick: () => void;
  onRemove: () => void;
  onFileDrop: (file: File) => void;
  onGenerate: () => void;
  onEdit: (instruction: string) => Promise<boolean>;
  onStop: () => void;
  onRetry: () => void;
  onRetryFresh: () => void;
  onOpenAdvanced: () => void;
  onNotify: (message: string, tone: "info" | "error") => void;
}

const SUGGESTIONS = [
  "Make the button bigger",
  "Use a dark theme",
  "Make it mobile-friendly",
];

export function Studio({
  source,
  title,
  result,
  inference,
  remoteSettings,
  remoteBusy,
  error,
  activeTab,
  previewDevice,
  onTabChange,
  onPreviewDeviceChange,
  onBack,
  onPick,
  onRemove,
  onFileDrop,
  onGenerate,
  onEdit,
  onStop,
  onRetry,
  onRetryFresh,
  onOpenAdvanced,
  onNotify,
}: StudioProps) {
  const busy = inference.busy || remoteBusy;
  const isRemote = remoteSettings.enabled;

  const [editInstruction, setEditInstruction] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const dragDepth = useRef(0);
  const editRef = useRef<HTMLTextAreaElement>(null);

  const statusLabel = busy
    ? isRemote
      ? "Working via remote endpoint"
      : "Working locally"
    : result
      ? "Draft ready"
      : "Ready when you are";

  const canEdit = Boolean(result) && !busy && !submitting && editInstruction.trim().length > 0;

  const handleEditSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const instruction = editInstruction.trim();
    if (!instruction || !result || busy || submitting) return;
    setSubmitting(true);
    try {
      const ok = await onEdit(instruction);
      if (ok) setEditInstruction("");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSourceDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current += 1;
    setDragOver(true);
  };

  const handleSourceDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragOver(false);
  };

  const handleSourceDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  };

  const handleSourceDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setDragOver(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) onFileDrop(file);
  };

  const cardClass =
    "rounded-2xl border border-line bg-paper-3/90 p-4 shadow-[0_12px_36px_-30px_rgba(25,24,20,0.5)] sm:p-5";

  return (
    <div className="mx-auto max-w-[1500px] px-4 pb-14 pt-5 sm:px-6 lg:px-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-md text-sm text-ink-soft transition-colors hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All captures
        </button>
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
          <span
            className={cn(
              "h-1.5 w-1.5 rounded-full",
              busy ? "animate-pulse bg-flame" : result ? "bg-moss" : "bg-ink/25",
            )}
            aria-hidden="true"
          />
          {statusLabel}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(300px,352px)_minmax(0,1fr)] lg:items-start xl:gap-7">
        <aside className="thin-scrollbar space-y-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:pr-1.5">
          {/* 01 — Source */}
          <section className={cardClass} aria-label="Source screenshot">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft">
                01 / Source
              </span>
              <Badge variant="paper">Local</Badge>
            </div>

            <div
              onDragEnter={handleSourceDragEnter}
              onDragLeave={handleSourceDragLeave}
              onDragOver={handleSourceDragOver}
              onDrop={handleSourceDrop}
              className={cn(
                "relative mt-3 overflow-hidden rounded-xl border bg-paper-2 transition-[border-color,box-shadow]",
                dragOver ? "border-flame ring-2 ring-flame/20" : "border-line",
              )}
            >
              <img
                src={source.dataUrl}
                alt={`Source screenshot: ${title}`}
                className="h-44 w-full object-contain"
              />
              {dragOver && (
                <div className="absolute inset-0 grid place-items-center bg-flame/10 text-xs font-semibold text-flame-dark">
                  Drop to replace
                </div>
              )}
            </div>

            <div className="mt-3 flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-ink" title={title}>
                  {title}
                </p>
                <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45">
                  {source.width} × {source.height} · JPEG
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={onPick}
                  disabled={busy}
                  className="h-8 bg-white px-2.5"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Replace
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onRemove}
                  disabled={busy}
                  aria-label="Remove screenshot and return home"
                  title="Remove screenshot"
                  className="h-8 w-8 px-0 text-ink-soft hover:text-flame-dark"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                </Button>
              </div>
            </div>

            <p className="mt-2.5 text-[11px] leading-relaxed text-ink/45">
              Drop or paste a new image to replace it. On the default path, the screenshot never
              leaves this device.
            </p>
          </section>

          {/* 02 — Engine */}
          <EnginePanel
            inference={inference}
            remoteSettings={remoteSettings}
            remoteBusy={remoteBusy}
            error={error}
            hasResult={Boolean(result)}
            hasSource={Boolean(source)}
            onGenerate={onGenerate}
            onStop={onStop}
            onRetry={onRetry}
            onRetryFresh={onRetryFresh}
            onOpenAdvanced={onOpenAdvanced}
          />

          {/* 03 — Refine */}
          <section className={cardClass} aria-label="Refine with an English edit">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft">
                03 / Refine with words
              </span>
              {result && !busy && <Badge variant="moss">Ready</Badge>}
            </div>
            <h2 className="mt-2.5 font-serif text-[1.55rem] leading-tight tracking-[-0.015em] text-ink">
              Ask for a change.
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-soft">
              Describe the edit in plain English. The model gets this screenshot plus the current
              HTML, then returns a full revision.
            </p>

            <form onSubmit={handleEditSubmit} className="mt-3.5">
              <label htmlFor="edit-instruction" className="sr-only">
                Describe the change in English
              </label>
              <textarea
                ref={editRef}
                id="edit-instruction"
                name="edit-instruction"
                value={editInstruction}
                onChange={(event) => setEditInstruction(event.target.value)}
                disabled={!result || busy || submitting}
                rows={3}
                maxLength={600}
                placeholder={
                  result
                    ? "Make the button bigger, use a dark theme…"
                    : "Generate a draft first, then edit it here."
                }
                className="block min-h-[84px] w-full resize-none rounded-xl border border-line bg-white px-3 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink/35 transition-[border-color,box-shadow] focus:border-ink/35 focus:outline-none focus:ring-2 focus:ring-flame/20 disabled:cursor-not-allowed disabled:bg-paper/50 disabled:text-ink/35"
              />

              {result && !busy && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => {
                        setEditInstruction(suggestion);
                        editRef.current?.focus();
                      }}
                      className="rounded-full border border-line bg-white px-2.5 py-1 text-[11px] text-ink-soft transition-colors hover:border-ink/30 hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame"
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              )}

              <Button
                type="submit"
                variant="default"
                disabled={!canEdit}
                className="mt-3 w-full"
              >
                {submitting ? (
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <WandSparkles className="h-4 w-4" aria-hidden="true" />
                )}
                {submitting ? "Applying edit…" : "Apply edit"}
              </Button>
            </form>
            <p className="mt-2.5 text-[11px] leading-relaxed text-ink/45">
              Each successful edit becomes a new draft and a new history version. The previous
              version stays in history.
            </p>
          </section>

          <p className="px-1 pb-1 text-[11px] leading-relaxed text-ink/40">
            Local session. Screenshots, drafts and history stay in this browser unless you turn on
            the optional remote endpoint.
          </p>
        </aside>

        {/* 04 — Output */}
        <section aria-label="Generated output">
          <ResultPanel
            result={result}
            busy={busy || submitting}
            remoteBusy={remoteBusy}
            inference={inference}
            remoteSettings={remoteSettings}
            activeTab={activeTab}
            onTabChange={onTabChange}
            previewDevice={previewDevice}
            onPreviewDeviceChange={onPreviewDeviceChange}
            onStop={onStop}
            onGenerate={onGenerate}
            onPick={onPick}
            hasSource={Boolean(source)}
            onNotify={onNotify}
          />
        </section>
      </div>
    </div>
  );
}
