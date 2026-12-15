"use client";

import { useRef, useState, type DragEvent } from "react";
import { AlertCircle, ArrowUpRight, LockKeyhole } from "lucide-react";
import type { Sample } from "@/lib/samples";
import { cn } from "@/lib/utils";

export interface DropzoneProps {
  samples: Sample[];
  onFile: (file: File) => void;
  onSample: (sample: Sample) => void;
  onPick: () => void;
  imageBusy: boolean;
  busySampleId: string | null;
  error: string | null;
}

export function Dropzone({
  samples,
  onFile,
  onSample,
  onPick,
  imageBusy,
  busySampleId,
  error,
}: DropzoneProps) {
  const [dragActive, setDragActive] = useState(false);
  const dragDepth = useRef(0);

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current += 1;
    setDragActive(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragActive(false);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragDepth.current = 0;
    setDragActive(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) onFile(file);
  };

  return (
    <div className="relative">
      <div className="absolute -top-3 right-5 z-10 hidden rotate-2 rounded-full border border-ink/15 bg-paper-3 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft shadow-sm sm:block">
        Runs in your browser
      </div>

      <div className="rounded-[26px] border border-line bg-paper-3/95 p-4 shadow-paper backdrop-blur sm:p-5">
        <div className="mb-4 flex items-center justify-between px-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-soft">
            Drop zone / 01
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-moss">
            <span className="h-1.5 w-1.5 rounded-full bg-moss" aria-hidden="true" />
            Local
          </span>
        </div>

        <div
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
          className={cn(
            "rounded-2xl border border-dashed p-1.5 transition-colors duration-200",
            dragActive ? "border-flame bg-flame/[0.07]" : "border-ink/20 bg-white/55",
          )}
        >
          <button
            type="button"
            onClick={onPick}
            disabled={imageBusy}
            className="group flex w-full flex-col items-center rounded-xl px-3 py-7 text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame focus-visible:ring-offset-2 focus-visible:ring-offset-paper-3 disabled:cursor-wait sm:px-5 sm:py-8"
          >
            <svg
              viewBox="0 0 232 122"
              aria-hidden="true"
              className="h-[104px] w-auto transition-transform duration-300 group-hover:-translate-y-0.5 sm:h-[116px]"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <rect x="7" y="20" width="106" height="80" rx="11" fill="#F4F0E6" stroke="#191814" strokeWidth="2" />
              <rect x="7" y="20" width="106" height="20" rx="10" fill="#E7DFD0" />
              <circle cx="18" cy="30" r="2.2" fill="#E2542B" />
              <circle cx="25" cy="30" r="2.2" fill="#191814" opacity=".3" />
              <circle cx="32" cy="30" r="2.2" fill="#191814" opacity=".3" />
              <rect x="18" y="50" width="38" height="7" rx="3.5" fill="#191814" />
              <rect x="18" y="63" width="58" height="4" rx="2" fill="#191814" opacity=".24" />
              <rect x="18" y="71" width="44" height="4" rx="2" fill="#191814" opacity=".24" />
              <rect x="18" y="83" width="30" height="9" rx="4.5" fill="#E2542B" />
              <path d="M80 62l9-8 9 8v15H80V62Z" fill="#D9CFBE" opacity=".7" />
              <circle cx="89" cy="49" r="5" fill="#E2A25B" opacity=".7" />

              <path d="M118 58c14-16 26-16 38 0" stroke="#E2542B" strokeWidth="2" strokeDasharray="3 5" strokeLinecap="round" />
              <path d="M152 52l5 6-7 3" stroke="#E2542B" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />

              <rect x="164" y="26" width="60" height="76" rx="11" fill="#191814" />
              <path d="M176 45l-6 8 6 8M189 45l6 8-6 8" stroke="#F4F0E6" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <rect x="175" y="70" width="30" height="4" rx="2" fill="#F4F0E6" opacity=".35" />
              <rect x="175" y="79" width="38" height="4" rx="2" fill="#F4F0E6" opacity=".2" />
              <rect x="175" y="88" width="22" height="4" rx="2" fill="#E2542B" />
            </svg>

            <span className="mt-4 font-serif text-[1.65rem] leading-tight tracking-[-0.02em] text-ink sm:text-[1.8rem]">
              {imageBusy ? "Preparing your image…" : dragActive ? "Drop it right here" : "Drop a screenshot here"}
            </span>
            <span className="mt-1.5 text-sm text-ink-soft">
              or click to browse · paste with <kbd className="rounded border border-ink/15 bg-white px-1 py-0.5 font-mono text-[10px]">⌘V</kbd>{" "}
              / <kbd className="rounded border border-ink/15 bg-white px-1 py-0.5 font-mono text-[10px]">Ctrl V</kbd>
            </span>
            <span className="mt-5 inline-flex h-10 items-center gap-2 rounded-full bg-ink px-4 text-xs font-semibold text-paper transition-colors group-hover:bg-flame">
              Choose image
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <span className="mt-3 font-mono text-[10px] uppercase tracking-[0.1em] text-ink/45">
              PNG, JPG or WebP · up to 15 MB
            </span>
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="mt-3 flex items-start gap-2 rounded-xl border border-flame/25 bg-flame/[0.07] px-3 py-2.5 text-sm text-flame-dark"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-3 px-1">
          <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-ink-soft">
            Or try a sample
          </span>
          <span className="h-px flex-1 bg-line" aria-hidden="true" />
        </div>
        <div className="mt-3 grid grid-cols-4 gap-2 px-1">
          {samples.map((sample) => (
            <button
              key={sample.id}
              type="button"
              onClick={() => onSample(sample)}
              disabled={imageBusy}
              title={`Try ${sample.title}`}
              aria-label={`Try the ${sample.title} sample`}
              className="group/sample relative aspect-[16/10] overflow-hidden rounded-lg border border-line bg-paper-2 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-flame focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame disabled:cursor-wait disabled:opacity-60"
            >
              <img
                src={sample.src}
                alt=""
                className="h-full w-full object-cover object-top transition-transform duration-300 group-hover/sample:scale-[1.04]"
              />
              <span className="absolute inset-x-0 bottom-0 truncate bg-ink/80 px-1.5 py-1 text-left font-mono text-[9px] uppercase tracking-[0.08em] text-paper opacity-0 transition-opacity group-hover/sample:opacity-100">
                {sample.title}
              </span>
              {busySampleId === sample.id && (
                <span className="absolute inset-0 grid place-items-center bg-paper-3/80">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-ink/20 border-t-flame" />
                </span>
              )}
            </button>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line/80 px-1 pt-4 text-[11px] text-ink-soft">
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole className="h-3.5 w-3.5 text-moss" aria-hidden="true" />
            Image stays on this device
          </span>
          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45">
            ~770 MiB model · cached once
          </span>
        </div>
      </div>
    </div>
  );
}
