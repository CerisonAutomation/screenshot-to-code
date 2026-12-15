"use client";

import { ArrowRight, Monitor, Smartphone } from "lucide-react";
import type { Sample } from "@/lib/samples";
import { cn } from "@/lib/utils";

export interface SampleGalleryProps {
  samples: Sample[];
  onSample: (sample: Sample) => void;
  imageBusy: boolean;
  busySampleId: string | null;
}

export function SampleGallery({ samples, onSample, imageBusy, busySampleId }: SampleGalleryProps) {
  return (
    <section id="samples" className="scroll-mt-20 border-b border-line/80">
      <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20 lg:px-10 lg:py-24">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-end">
          <div className="lg:col-span-7">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-flame-dark">
              Specimen drawer / 04
            </p>
            <h2 className="mt-4 font-serif text-4xl font-medium leading-[1.02] tracking-[-0.025em] text-ink sm:text-5xl lg:text-[3.6rem]">
              Start with a specimen.
            </h2>
          </div>
          <p className="max-w-lg text-[15px] leading-relaxed text-ink-soft lg:col-span-5 lg:justify-self-end">
            Four bundled mockups. Each one is rasterized on your device, then loaded into the studio.
            Pick a quiet landing page, a dense dashboard or a mobile app screen.
          </p>
        </div>

        <div className="mt-10 grid gap-x-5 gap-y-10 sm:grid-cols-2 xl:grid-cols-4">
          {samples.map((sample, index) => {
            const busy = busySampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => onSample(sample)}
                disabled={imageBusy}
                aria-label={`Open ${sample.title} sample in the studio`}
                className="group block text-left focus-visible:outline-none disabled:cursor-wait disabled:opacity-70"
              >
                <div
                  className={cn(
                    "relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-paper-2 transition-[border-color,transform,box-shadow] duration-300 group-hover:-translate-y-1 group-hover:border-ink/35 group-hover:shadow-lift group-focus-visible:ring-2 group-focus-visible:ring-flame group-focus-visible:ring-offset-4 group-focus-visible:ring-offset-paper",
                  )}
                >
                  <img
                    src={sample.src}
                    alt={`${sample.title} UI mockup`}
                    width={sample.width}
                    height={sample.height}
                    loading={index < 2 ? "eager" : "lazy"}
                    className="h-full w-full object-cover object-top transition-transform duration-500 ease-out group-hover:scale-[1.025]"
                  />
                  <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full border border-ink/10 bg-paper-3/95 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.12em] text-ink shadow-sm backdrop-blur">
                    {sample.device === "Mobile" ? (
                      <Smartphone className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Monitor className="h-3 w-3" aria-hidden="true" />
                    )}
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <span className="absolute bottom-3 right-3 translate-y-1 rounded-full bg-ink px-3 py-1.5 text-[11px] font-medium text-paper opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100">
                    Open in studio
                  </span>
                  {busy && (
                    <span className="absolute inset-0 grid place-items-center bg-paper-3/80 backdrop-blur-[1px]">
                      <span className="inline-flex items-center gap-2 rounded-full border border-ink/10 bg-white px-3 py-1.5 text-xs font-medium text-ink shadow-sm">
                        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink/20 border-t-flame" />
                        Preparing…
                      </span>
                    </span>
                  )}
                </div>

                <div className="mt-4 flex items-baseline justify-between gap-3">
                  <h3 className="font-serif text-[1.55rem] leading-tight tracking-[-0.015em] text-ink">
                    {sample.title}
                  </h3>
                  <span className="shrink-0 font-mono text-[10px] uppercase tracking-[0.08em] text-ink/45">
                    {sample.width} × {sample.height}
                  </span>
                </div>
                <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-flame-dark">
                  {sample.category}
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{sample.blurb}</p>
                <span className="mt-3 inline-flex items-center gap-1.5 text-[13px] font-medium text-ink">
                  Use this design
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
