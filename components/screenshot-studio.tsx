"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";
import { useInference } from "@/hooks/use-inference";
import {
  loadRemoteKey,
  loadRemoteSettings,
  normalizeBaseUrl,
  saveRemoteKey,
  saveRemoteSettings,
  type RemoteSettings,
} from "@/lib/settings";
import { RemoteGenerationError, generateWithOpenAICompatible } from "@/lib/remote";
import { OutputError, finalizeGeneratedOutput } from "@/lib/pipeline";
import { processImageFile, rasterizeSample } from "@/lib/image";
import {
  clearGenerations,
  deleteGeneration,
  listGenerations,
  saveGeneration,
} from "@/lib/history";
import { SAMPLES, type Sample } from "@/lib/samples";
import type {
  AppError,
  GeneratedOutput,
  GenerationKind,
  GenerationRecord,
  PreviewDevice,
  SourceImage,
} from "@/lib/types";
import { IMAGE_ACCEPT_ATTR } from "@/lib/constants";
import { cn, newId, titleFromFileName } from "@/lib/utils";
import { SiteHeader } from "@/components/site-header";
import { Landing } from "@/components/landing";
import { Studio } from "@/components/studio";
import { HistoryDrawer } from "@/components/history-drawer";
import { AdvancedDialog } from "@/components/advanced-dialog";
import { SiteFooter } from "@/components/site-footer";

type View = "home" | "studio";

interface GenerationAction {
  kind: GenerationKind;
  instruction?: string;
  previousHtml?: string;
}

interface ToastState {
  id: number;
  message: string;
  tone: "info" | "error";
}

function isAppError(error: unknown): error is AppError {
  return (
    typeof error === "object" &&
    error !== null &&
    "title" in error &&
    "detail" in error &&
    typeof (error as { title?: unknown }).title === "string" &&
    typeof (error as { detail?: unknown }).detail === "string"
  );
}

export default function ScreenshotStudio() {
  const inference = useInference();
  const { clearError, generate, stop, resetEngine } = inference;
  const inferenceBusy = inference.busy;

  const [view, setView] = useState<View>("home");
  const [source, setSource] = useState<SourceImage | null>(null);
  const [result, setResult] = useState<GeneratedOutput | null>(null);
  const [title, setTitle] = useState("Untitled capture");
  const [history, setHistory] = useState<GenerationRecord[]>([]);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  // Lazy initializers read localStorage/sessionStorage on the client. On the landing
  // view nothing rendered depends on these values, so hydration stays stable.
  const [remoteSettings, setRemoteSettings] = useState<RemoteSettings>(() => loadRemoteSettings());
  const [remoteKey, setRemoteKey] = useState<string>(() => loadRemoteKey());
  const [remoteBusy, setRemoteBusy] = useState(false);
  const [imageBusy, setImageBusy] = useState(false);
  const [busySampleId, setBusySampleId] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [localError, setLocalError] = useState<AppError | null>(null);
  const [activeTab, setActiveTab] = useState("preview");
  const [previewDevice, setPreviewDevice] = useState<PreviewDevice>("desktop");
  const [toast, setToast] = useState<ToastState | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);
  const toastTimer = useRef<number | null>(null);
  const lastActionRef = useRef<GenerationAction | null>(null);
  const handleFileRef = useRef<(file: File) => void>(() => {});

  const notify = useCallback((message: string, tone: "info" | "error" = "info") => {
    setToast({ id: Date.now(), message, tone });
    if (toastTimer.current) window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  useEffect(() => {
    let cancelled = false;
    listGenerations()
      .then((records) => {
        if (!cancelled) setHistory(records);
      })
      .catch(() => {
        // History is best-effort; the studio still works without storage.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (toastTimer.current) window.clearTimeout(toastTimer.current);
    };
  }, []);

  const engineBusy = inferenceBusy || remoteBusy;
  const anyBusy = engineBusy || imageBusy;

  const openSource = useCallback(
    (image: SourceImage) => {
      setSource(image);
      setResult(null);
      lastActionRef.current = null;
      const sample = image.sampleId ? SAMPLES.find((item) => item.id === image.sampleId) : undefined;
      setTitle(sample?.title ?? titleFromFileName(image.name));
      setLocalError(null);
      setImageError(null);
      setPreviewDevice(image.width >= 600 ? "desktop" : "mobile");
      setActiveTab("preview");
      clearError();
      setView("studio");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [clearError],
  );

  const pickFile = useCallback(() => {
    if (inferenceBusy || remoteBusy) {
      notify("Wait for the current run to finish before choosing a new screenshot.", "error");
      return;
    }
    if (imageBusy) return;
    fileInputRef.current?.click();
  }, [inferenceBusy, remoteBusy, imageBusy, notify]);

  const handleFile = useCallback(
    async (file: File) => {
      if (inferenceBusy || remoteBusy) {
        notify("Wait for the current run to finish before loading a new screenshot.", "error");
        return;
      }
      if (imageBusy) return;
      setImageError(null);
      setImageBusy(true);
      try {
        const image = await processImageFile(file);
        openSource(image);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not read that image.";
        if (view === "home") setImageError(message);
        else notify(message, "error");
      } finally {
        setImageBusy(false);
      }
    },
    [inferenceBusy, remoteBusy, imageBusy, notify, openSource, view],
  );

  const handleSample = useCallback(
    async (sample: Sample) => {
      if (inferenceBusy || remoteBusy) {
        notify("Wait for the current run to finish before loading a sample.", "error");
        return;
      }
      if (imageBusy) return;
      setImageError(null);
      setBusySampleId(sample.id);
      setImageBusy(true);
      try {
        const image = await rasterizeSample(sample.src, sample.title, sample.id);
        openSource(image);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Could not prepare that sample.";
        if (view === "home") setImageError(message);
        else notify(message, "error");
      } finally {
        setBusySampleId(null);
        setImageBusy(false);
      }
    },
    [inferenceBusy, remoteBusy, imageBusy, notify, openSource, view],
  );

  useEffect(() => {
    handleFileRef.current = (file: File) => {
      void handleFile(file);
    };
  }, [handleFile]);

  useEffect(() => {
    const onPaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (target) {
        const tag = target.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable) {
          return;
        }
      }
      if (document.querySelector('[role="dialog"]')) return;

      const items = event.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.kind === "file" && item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            handleFileRef.current(file);
          }
          return;
        }
      }
    };

    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const execute = useCallback(
    async (action: GenerationAction): Promise<boolean> => {
      if (!source) return false;
      if (inferenceBusy || remoteBusy || imageBusy) return false;

      setLocalError(null);
      clearError();
      lastActionRef.current = action;
      setActiveTab("preview");

      const currentSource = source;
      const currentTitle = title;

      try {
        let output: GeneratedOutput;

        if (remoteSettings.enabled) {
          const controller = new AbortController();
          abortRef.current = controller;
          setRemoteBusy(true);
          try {
            const { raw, durationMs } = await generateWithOpenAICompatible(
              {
                baseUrl: remoteSettings.baseUrl,
                model: remoteSettings.model,
                apiKey: remoteKey,
              },
              {
                imageDataUrl: currentSource.dataUrl,
                instruction: action.instruction,
                previousHtml: action.previousHtml,
                signal: controller.signal,
              },
            );
            output = finalizeGeneratedOutput(raw, {
              backend: "remote",
              model: remoteSettings.model.trim() || "Remote vision model",
              durationMs,
              tokens: Math.max(1, Math.ceil(raw.length / 4)),
              truncated: !/<\/html>\s*$/i.test(raw.trim()),
            });
          } finally {
            abortRef.current = null;
            setRemoteBusy(false);
          }
        } else {
          const generated = await generate({
            imageDataUrl: currentSource.dataUrl,
            instruction: action.instruction,
            previousHtml: action.previousHtml,
          });
          output = finalizeGeneratedOutput(generated.raw, {
            backend: generated.backend,
            durationMs: generated.durationMs,
            tokens: generated.tokens,
            truncated: generated.truncated,
          });
        }

        setResult(output);
        setActiveTab("preview");

        const record: GenerationRecord = {
          id: newId(),
          createdAt: Date.now(),
          title: currentTitle,
          kind: action.kind,
          instruction: action.kind === "edit" ? action.instruction ?? null : null,
          imageDataUrl: currentSource.dataUrl,
          imageWidth: currentSource.width,
          imageHeight: currentSource.height,
          html: output.html,
          reactCode: output.reactCode,
          backend: output.backend,
          model: output.model,
          durationMs: output.durationMs,
          tokens: output.tokens,
          truncated: output.truncated,
        };

        try {
          const next = await saveGeneration(record);
          setHistory(next);
        } catch (storageError) {
          notify(
            storageError instanceof Error
              ? storageError.message
              : "Could not save this draft to local history.",
            "error",
          );
        }

        return true;
      } catch (error) {
        if (error instanceof OutputError) {
          setLocalError({
            title: "The model did not return usable HTML",
            detail: error.message,
            hint: error.hint,
            stage: "output",
          });
        } else if (error instanceof RemoteGenerationError) {
          setLocalError({
            title: "Remote generation failed",
            detail: error.message,
            hint: error.hint,
            stage: "remote",
          });
        } else if (error instanceof DOMException && error.name === "AbortError") {
          // Stopped by the user.
        } else if (isAppError(error)) {
          // Worker errors are already stored by useInference().error.
        } else {
          setLocalError({
            title: "Generation failed",
            detail: error instanceof Error ? error.message : "An unexpected error occurred.",
            hint: "Try again. If it keeps failing, reload the page and start a fresh run.",
            stage: "output",
          });
        }
        return false;
      }
    },
    [
      source,
      title,
      inferenceBusy,
      remoteBusy,
      imageBusy,
      clearError,
      generate,
      remoteSettings,
      remoteKey,
      notify,
    ],
  );

  const handleGenerate = useCallback(() => {
    void execute({ kind: "create" });
  }, [execute]);

  const handleEdit = useCallback(
    async (instruction: string): Promise<boolean> => {
      if (!result || !source) return false;
      return execute({ kind: "edit", instruction, previousHtml: result.html });
    },
    [execute, result, source],
  );

  const handleRetry = useCallback(() => {
    const action = lastActionRef.current;
    if (action) void execute(action);
  }, [execute]);

  const handleRetryFresh = useCallback(async () => {
    if (imageBusy || remoteBusy) return;
    await resetEngine({ clearCache: true });
    const action = lastActionRef.current;
    if (action) void execute(action);
  }, [imageBusy, remoteBusy, resetEngine, execute]);

  const handleStop = useCallback(() => {
    if (remoteBusy) {
      abortRef.current?.abort();
      setRemoteBusy(false);
      return;
    }
    if (inferenceBusy) stop();
  }, [remoteBusy, inferenceBusy, stop]);

  const handleBack = useCallback(() => {
    if (inferenceBusy || remoteBusy) {
      notify("Wait for the current run to finish before leaving the studio.", "error");
      return;
    }
    setView("home");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [inferenceBusy, remoteBusy, notify]);

  const handleNew = useCallback(() => {
    if (inferenceBusy || remoteBusy) {
      notify("Wait for the current run to finish before starting a new capture.", "error");
      return;
    }
    if (imageBusy) return;
    fileInputRef.current?.click();
    setSource(null);
    setResult(null);
    setTitle("Untitled capture");
    lastActionRef.current = null;
    setLocalError(null);
    setImageError(null);
    setHistoryOpen(false);
    setActiveTab("preview");
    clearError();
    setView("home");
    window.scrollTo({ top: 0 });
  }, [inferenceBusy, remoteBusy, imageBusy, notify, clearError]);

  const handleRemove = useCallback(() => {
    if (inferenceBusy || remoteBusy) {
      notify("Wait for the current run to finish before removing the screenshot.", "error");
      return;
    }
    if (imageBusy) return;
    setSource(null);
    setResult(null);
    setTitle("Untitled capture");
    lastActionRef.current = null;
    setLocalError(null);
    clearError();
    setView("home");
    window.scrollTo({ top: 0 });
  }, [inferenceBusy, remoteBusy, imageBusy, notify, clearError]);

  const handleOpenRecord = useCallback(
    (record: GenerationRecord) => {
      if (inferenceBusy || remoteBusy || imageBusy) {
        notify("Wait for the current run to finish before opening a saved capture.", "error");
        return;
      }
      setSource({
        dataUrl: record.imageDataUrl,
        width: record.imageWidth,
        height: record.imageHeight,
        name: record.title,
      });
      setResult({
        raw: "",
        html: record.html,
        reactCode: record.reactCode,
        backend: record.backend,
        model: record.model,
        durationMs: record.durationMs,
        tokens: record.tokens,
        truncated: record.truncated,
      });
      setTitle(record.title);
      setLocalError(null);
      clearError();
      lastActionRef.current =
        record.kind === "edit" && record.instruction
          ? { kind: "edit", instruction: record.instruction, previousHtml: record.html }
          : { kind: "create" };
      setActiveTab("preview");
      setPreviewDevice(record.imageWidth >= 600 ? "desktop" : "mobile");
      setHistoryOpen(false);
      setView("studio");
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [inferenceBusy, remoteBusy, imageBusy, notify, clearError],
  );

  const handleDeleteRecord = useCallback(
    async (id: string) => {
      try {
        const next = await deleteGeneration(id);
        setHistory(next);
        notify("Capture deleted.");
      } catch (error) {
        notify(error instanceof Error ? error.message : "Could not delete that capture.", "error");
      }
    },
    [notify],
  );

  const handleClearHistory = useCallback(async () => {
    try {
      await clearGenerations();
      setHistory([]);
      setHistoryOpen(false);
      notify("History cleared.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Could not clear history.", "error");
    }
  }, [notify]);

  const handleSaveRemote = useCallback(
    (nextSettings: RemoteSettings, nextKey: string) => {
      const normalized: RemoteSettings = {
        enabled: nextSettings.enabled,
        baseUrl: normalizeBaseUrl(nextSettings.baseUrl),
        model: nextSettings.model.trim(),
      };
      saveRemoteSettings(normalized);
      saveRemoteKey(nextKey);
      setRemoteSettings(normalized);
      setRemoteKey(nextKey);
      setLocalError(null);
      clearError();
      notify(
        normalized.enabled
          ? "Remote endpoint enabled. Screenshots will be sent to this endpoint."
          : "Using the local browser model. Nothing leaves this tab.",
      );
    },
    [clearError, notify],
  );

  const handleOpenAdvanced = useCallback(() => {
    if (inferenceBusy || remoteBusy) {
      notify("Wait for the current run to finish before changing the engine.", "error");
      return;
    }
    setAdvancedOpen(true);
  }, [inferenceBusy, remoteBusy, notify]);

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) void handleFile(file);
  };

  const activeError = localError ?? inference.error;
  const showStudio = view === "studio" && source !== null;

  return (
    <div className="min-h-screen">
      <SiteHeader
        view={showStudio ? "studio" : "home"}
        historyCount={history.length}
        onHome={handleBack}
        onOpenHistory={() => setHistoryOpen(true)}
        onNew={handleNew}
        onUpload={pickFile}
        uploadDisabled={anyBusy}
      />

      <main>
        {showStudio && source ? (
          <Studio
            source={source}
            title={title}
            result={result}
            inference={inference}
            remoteSettings={remoteSettings}
            remoteBusy={remoteBusy}
            error={activeError}
            activeTab={activeTab}
            previewDevice={previewDevice}
            onTabChange={setActiveTab}
            onPreviewDeviceChange={setPreviewDevice}
            onBack={handleBack}
            onPick={pickFile}
            onRemove={handleRemove}
            onFileDrop={(file) => void handleFile(file)}
            onGenerate={handleGenerate}
            onEdit={handleEdit}
            onStop={handleStop}
            onRetry={handleRetry}
            onRetryFresh={() => void handleRetryFresh()}
            onOpenAdvanced={handleOpenAdvanced}
            onNotify={notify}
          />
        ) : (
          <Landing
            onFile={(file) => void handleFile(file)}
            onSample={(sample) => void handleSample(sample)}
            onPick={pickFile}
            imageBusy={imageBusy}
            busySampleId={busySampleId}
            imageError={imageError}
            history={history}
            onOpenRecord={handleOpenRecord}
            onOpenHistory={() => setHistoryOpen(true)}
          />
        )}
      </main>

      {showStudio && (
        <SiteFooter />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={handleInputChange}
      />

      <HistoryDrawer
        key={historyOpen ? "open" : "closed"}
        open={historyOpen}
        onOpenChange={setHistoryOpen}
        records={history}
        onOpenRecord={handleOpenRecord}
        onDeleteRecord={(id) => void handleDeleteRecord(id)}
        onClearHistory={() => void handleClearHistory()}
        busy={anyBusy}
      />

      <AdvancedDialog
        open={advancedOpen}
        onOpenChange={setAdvancedOpen}
        settings={remoteSettings}
        apiKey={remoteKey}
        onSave={handleSaveRemote}
      />

      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-5 z-[80] flex justify-center px-4"
      >
        {toast && (
          <div
            key={toast.id}
            role={toast.tone === "error" ? "alert" : "status"}
            className={cn(
              "rise-in flex max-w-md items-start gap-2 rounded-xl border px-4 py-3 text-sm shadow-paper",
              toast.tone === "error"
                ? "border-flame/30 bg-[#fdf3ef] text-flame-dark"
                : "border-ink/15 bg-ink text-paper",
            )}
          >
            {toast.tone === "error" ? (
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#9ee6be]" aria-hidden="true" />
            )}
            <span>{toast.message}</span>
          </div>
        )}
      </div>
    </div>
  );
}
