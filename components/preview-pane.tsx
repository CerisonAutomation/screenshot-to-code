"use client";

import { useMemo } from "react";
import { Monitor, Smartphone } from "lucide-react";
import type { GeneratedOutput, PreviewDevice } from "@/lib/types";
import { buildPreviewDocument } from "@/lib/extract";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export interface PreviewPaneProps {
  result: GeneratedOutput;
  device: PreviewDevice;
  onDeviceChange: (device: PreviewDevice) => void;
}

export function PreviewPane({ result, device, onDeviceChange }: PreviewPaneProps) {
  const previewDoc = useMemo(() => {
    if (typeof window === "undefined") return "";
    return buildPreviewDocument(result.html, `${window.location.origin}/`);
  }, [result.html]);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-white/70 px-4 py-2.5 sm:px-5">
        <div className="flex items-center gap-2 text-xs text-ink-soft">
          <span className="h-1.5 w-1.5 rounded-full bg-moss" aria-hidden="true" />
          <span className="font-medium text-ink">Live preview</span>
          <span className="hidden text-ink/25 sm:inline">/</span>
          <span className="hidden sm:inline">sandboxed iframe</span>
        </div>

        <div className="flex items-center gap-2">
          {result.truncated && (
            <Badge variant="amber" title="The model reached its output token limit. Some parts of the design may be missing.">
              Output limit reached
            </Badge>
          )}
          <div
            role="group"
            aria-label="Preview viewport"
            className="inline-flex rounded-lg border border-line bg-paper p-0.5"
          >
            <button
              type="button"
              aria-pressed={device === "desktop"}
              onClick={() => onDeviceChange("desktop")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame",
                device === "desktop" ? "bg-ink text-paper shadow-sm" : "text-ink-soft hover:text-ink",
              )}
            >
              <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
              Desktop
            </button>
            <button
              type="button"
              aria-pressed={device === "mobile"}
              onClick={() => onDeviceChange("mobile")}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame",
                device === "mobile" ? "bg-ink text-paper shadow-sm" : "text-ink-soft hover:text-ink",
              )}
            >
              <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
              Mobile
            </button>
          </div>
        </div>
      </div>

      <div className="stage-checker thin-scrollbar min-h-0 flex-1 overflow-auto p-4 sm:p-6">
        <div className="mx-auto flex h-full min-h-[440px] w-full max-w-[1180px] justify-center">
          {device === "desktop" ? (
            <div className="h-full w-full overflow-hidden rounded-xl border border-ink/15 bg-white shadow-lift">
              <iframe
                title="Live preview of generated UI — desktop"
                srcDoc={previewDoc}
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
                className="h-full min-h-[440px] w-full border-0 bg-white"
              />
            </div>
          ) : (
            <div className="relative h-full w-[390px] max-w-full overflow-hidden rounded-[2rem] border-[6px] border-ink bg-white shadow-paper">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-1/2 top-2.5 z-10 h-1.5 w-16 -translate-x-1/2 rounded-full bg-ink/15"
              />
              <iframe
                title="Live preview of generated UI — mobile"
                srcDoc={previewDoc}
                sandbox="allow-scripts allow-forms allow-modals"
                referrerPolicy="no-referrer"
                className="h-full min-h-[560px] w-full border-0 bg-white"
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
