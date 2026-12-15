import { ArrowRight, Cpu, DownloadCloud, LockKeyhole, Sparkles } from "lucide-react";
import { GITHUB_URL, MODEL_CHOICE_URL, MODEL_LABEL, MODEL_LICENSE, REPO_AUDIT_URL } from "@/lib/constants";

const PIPELINE = [
  { label: "Screenshot", note: "stays local" },
  { label: "Web Worker", note: "off the main thread" },
  { label: "LFM2.5-VL-450M", note: "WebGPU → WASM" },
  { label: "HTML + Tailwind", note: "sanitized" },
  { label: "React + Tailwind", note: "converted locally" },
];

const STEPS = [
  {
    number: "01",
    icon: LockKeyhole,
    title: "The image stays local",
    body: "Your screenshot is decoded on a canvas, scaled down and passed straight to a Web Worker. It never touches a server, and there is no account to create.",
  },
  {
    number: "02",
    icon: DownloadCloud,
    title: "The weights arrive once",
    body: "On first run the browser downloads a quantized 450M vision-language model from Hugging Face. WebGPU is used when available; CPU/WASM is the fallback. Later runs reuse the cache.",
  },
  {
    number: "03",
    icon: Sparkles,
    title: "The draft stays editable",
    body: "You get a sanitized HTML + Tailwind document and a React + Tailwind component, plus a sandboxed live preview. Ask for changes in plain English and apply them to the same design.",
  },
];

export function MethodSection() {
  return (
    <section id="method" className="scroll-mt-20 bg-ink text-paper">
      <div className="dot-grid">
        <div className="mx-auto max-w-[1400px] px-4 py-16 sm:px-6 sm:py-20 lg:px-10 lg:py-24">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-end">
            <div className="lg:col-span-8">
              <p className="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-[#f0a483]">
                <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
                The method / no API key, no upload
              </p>
              <h2 className="mt-5 max-w-3xl text-balance font-serif text-4xl font-medium leading-[1.02] tracking-[-0.025em] sm:text-5xl lg:text-[3.7rem]">
                Your browser does the heavy lifting.
              </h2>
            </div>
            <p className="max-w-md text-[15px] leading-relaxed text-paper/65 lg:col-span-4 lg:justify-self-end">
              Screenshot to Code runs a small quantized vision-language model inside a Web Worker.
              No inference server. No API key. No image upload.
            </p>
          </div>

          <div className="mt-12 rounded-2xl border border-paper/12 bg-paper/[0.045] p-4 sm:p-5">
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
              {PIPELINE.map((step, index) => (
                <div key={step.label} className="flex flex-1 items-center gap-2">
                  <div className="flex-1 rounded-xl border border-paper/12 bg-ink/60 px-4 py-3.5">
                    <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-paper sm:text-xs">
                      {step.label}
                    </p>
                    <p className="mt-1 text-[11px] text-paper/45">{step.note}</p>
                  </div>
                  {index < PIPELINE.length - 1 && (
                    <ArrowRight className="mx-auto h-4 w-4 shrink-0 rotate-90 text-[#f0a483] lg:rotate-0" aria-hidden="true" />
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="mt-12 grid gap-10 border-t border-paper/12 pt-10 md:grid-cols-3 md:gap-8">
            {STEPS.map((step) => (
              <div key={step.number}>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#f0a483]">
                    {step.number}
                  </span>
                  <span className="h-px w-8 bg-paper/20" aria-hidden="true" />
                  <step.icon className="h-4 w-4 text-paper/60" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-serif text-[1.65rem] leading-tight tracking-[-0.01em]">
                  {step.title}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-paper/60">{step.body}</p>
              </div>
            ))}
          </div>

          <div className="mt-12 grid gap-6 rounded-2xl border border-paper/12 bg-paper/[0.04] p-5 sm:p-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-paper/45">
                Straight talk
              </p>
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-paper/75">
                A 450M-parameter model is not a frontier model. Simple landing pages and app screens
                come out best; dense layouts need a few follow-up edits. The output is a first draft
                to check and refine, not a pixel-perfect guarantee.
              </p>
            </div>
            <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-paper/55 lg:col-span-5 lg:justify-end">
              <a href={MODEL_CHOICE_URL} target="_blank" rel="noreferrer" className="underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper">
                Model choice
              </a>
              <a href={REPO_AUDIT_URL} target="_blank" rel="noreferrer" className="underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper">
                Repo audit
              </a>
              <a href={`${GITHUB_URL}/blob/main/docs/ARCHITECTURE.md`} target="_blank" rel="noreferrer" className="underline decoration-paper/25 underline-offset-4 transition-colors hover:text-paper">
                Architecture
              </a>
            </div>
          </div>

          <p className="mt-8 font-mono text-[10px] uppercase leading-relaxed tracking-[0.1em] text-paper/35">
            {MODEL_LABEL} · ~770 MiB quantized · {MODEL_LICENSE} (free commercial use under $10M
            annual revenue) · App code MIT
          </p>
        </div>
      </div>
    </section>
  );
}
