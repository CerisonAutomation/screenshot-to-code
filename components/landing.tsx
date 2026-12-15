"use client";

import { ArrowDown, ArrowRight, ArrowUpRight, History, Sparkles } from "lucide-react";
import { SAMPLES, type Sample } from "@/lib/samples";
import type { GenerationRecord } from "@/lib/types";
import { formatDuration, relativeTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Dropzone } from "@/components/dropzone";
import { SampleGallery } from "@/components/sample-gallery";
import { MethodSection } from "@/components/method-section";
import { SiteFooter } from "@/components/site-footer";

export interface LandingProps {
  onFile: (file: File) => void;
  onSample: (sample: Sample) => void;
  onPick: () => void;
  imageBusy: boolean;
  busySampleId: string | null;
  imageError: string | null;
  history: GenerationRecord[];
  onOpenRecord: (record: GenerationRecord) => void;
  onOpenHistory: () => void;
}

const META = [
  { label: "Model", value: "LFM2.5-VL · 450M" },
  { label: "Footprint", value: "~770 MiB, once" },
  { label: "Runtime", value: "WebGPU → WASM" },
];

export function Landing({
  onFile,
  onSample,
  onPick,
  imageBusy,
  busySampleId,
  imageError,
  history,
  onOpenRecord,
  onOpenHistory,
}: LandingProps) {
  const recent = history.slice(0, 4);

  return (
    <div>
      <section id="studio" className="relative scroll-mt-20 overflow-hidden border-b border-line/70">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(60%_65%_at_88%_18%,rgba(226,84,43,0.10),transparent_68%),radial-gradient(50%_55%_at_4%_96%,rgba(61,107,79,0.08),transparent_70%)]"
        />
        <div className="relative mx-auto grid max-w-[1400px] gap-12 px-4 pb-16 pt-12 sm:px-6 sm:pb-20 sm:pt-16 lg:grid-cols-12 lg:gap-10 lg:px-10 lg:pb-24 lg:pt-20">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft sm:text-[11px]">
              <span className="h-px w-8 bg-flame" aria-hidden="true" />
              Open source · Browser-native vision
            </p>

            <h1 className="mt-6 text-balance font-serif text-[3.3rem] font-medium leading-[0.93] tracking-[-0.035em] text-ink min-[420px]:text-[3.9rem] sm:text-7xl lg:text-[4.9rem] xl:text-[5.55rem]">
              A screenshot in.
              <br />
              <em className="font-normal italic text-flame">Working UI</em> out.
            </h1>

            <p className="mt-7 max-w-[36rem] text-pretty text-[17px] leading-relaxed text-ink-soft sm:text-lg">
              Drop any UI screenshot. Get React + Tailwind and HTML + Tailwind, with a live preview.
              The model runs inside your browser, so the image{" "}
              <span className="font-medium text-ink">never leaves this tab</span>. No API key. No
              sign-up. No server.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" variant="accent" onClick={onPick} disabled={imageBusy}>
                Upload a screenshot
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
              </Button>
              <a href="#samples" className={buttonVariants({ variant: "outline", size: "lg" })}>
                Browse samples
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>

            <dl className="mt-11 grid max-w-xl grid-cols-3 gap-4 border-t border-ink/15 pt-5 sm:gap-6">
              {META.map((item) => (
                <div key={item.label}>
                  <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-ink/45">
                    {item.label}
                  </dt>
                  <dd className="mt-1.5 text-[13px] font-medium leading-snug text-ink sm:text-sm">
                    {item.value}
                  </dd>
                </div>
              ))}
            </dl>
            <p className="mt-5 text-[13px] text-ink-soft">
              Works on desktop Chrome, Edge, Safari and Firefox. WebGPU is used when available;
              otherwise the model falls back to CPU/WASM.
            </p>
          </div>

          <div className="lg:col-span-5 lg:pt-3">
            <Dropzone
              samples={SAMPLES}
              onFile={onFile}
              onSample={onSample}
              onPick={onPick}
              imageBusy={imageBusy}
              busySampleId={busySampleId}
              error={imageError}
            />
          </div>
        </div>
      </section>

      <SampleGallery
        samples={SAMPLES}
        onSample={onSample}
        imageBusy={imageBusy}
        busySampleId={busySampleId}
      />

      <MethodSection />

      {recent.length > 0 && (
        <section id="recent" className="scroll-mt-20 border-b border-line/80">
          <div className="mx-auto max-w-[1400px] px-4 py-14 sm:px-6 sm:py-16 lg:px-10">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-ink-soft">
                  <History className="h-3.5 w-3.5 text-flame" aria-hidden="true" />
                  Recent captures / on this device
                </p>
                <h2 className="mt-3 font-serif text-3xl font-medium leading-tight tracking-[-0.02em] sm:text-4xl">
                  Pick up where you left off.
                </h2>
              </div>
              <Button variant="outline" size="sm" onClick={onOpenHistory}>
                View all {history.length}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {recent.map((record) => (
                <button
                  key={record.id}
                  type="button"
                  onClick={() => onOpenRecord(record)}
                  className="group overflow-hidden rounded-2xl border border-line bg-paper-3 text-left transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-ink/30 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame focus-visible:ring-offset-2 focus-visible:ring-offset-paper"
                >
                  <div className="relative h-36 overflow-hidden border-b border-line bg-paper-2">
                    <img
                      src={record.imageDataUrl}
                      alt=""
                      className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-[1.025]"
                    />
                  </div>
                  <div className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <Badge variant={record.kind === "edit" ? "flame" : "paper"}>
                        {record.kind === "edit" ? "Edit" : "First pass"}
                      </Badge>
                      <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink/40">
                        {relativeTime(record.createdAt)}
                      </span>
                    </div>
                    <h3 className="mt-2.5 truncate font-serif text-xl leading-tight tracking-[-0.01em] text-ink">
                      {record.title}
                    </h3>
                    <p className="mt-1 line-clamp-1 text-xs leading-relaxed text-ink-soft">
                      {record.kind === "edit" && record.instruction
                        ? `“${record.instruction}”`
                        : `${record.model} · ${formatDuration(record.durationMs)}`}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-ink/45">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Saved in this browser only. Up to 16 captures.
            </p>
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}
