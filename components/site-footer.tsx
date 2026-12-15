import { ArrowUpRight } from "lucide-react";
import {
  GITHUB_URL,
  MODEL_CHOICE_URL,
  MODEL_LICENSE_URL,
  MODEL_PAGE_URL,
  REPO_AUDIT_URL,
} from "@/lib/constants";
import { Wordmark } from "@/components/logo";
import { GithubIcon } from "@/components/github-icon";

const LINKS = [
  { label: "GitHub repository", href: GITHUB_URL },
  { label: "Architecture", href: `${GITHUB_URL}/blob/main/docs/ARCHITECTURE.md` },
  { label: "Model choice", href: MODEL_CHOICE_URL },
  { label: "Repository audit", href: REPO_AUDIT_URL },
  { label: "Default model card", href: MODEL_PAGE_URL },
  { label: "Model license", href: MODEL_LICENSE_URL },
  { label: "CLI usage", href: `${GITHUB_URL}#cli` },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-line/80 bg-paper">
      <div className="mx-auto max-w-[1400px] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Wordmark />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-soft">
              A screenshot in. Working UI out. Built in the open with Next.js, Transformers.js and
              ONNX Runtime Web.
            </p>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-ink underline decoration-ink/25 underline-offset-4 transition-colors hover:decoration-flame"
            >
              <GithubIcon className="h-4 w-4" />
              CerisonAutomation/screenshot-to-code
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>

          <nav aria-label="Project links" className="lg:col-span-4">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-soft">
              Read the fine print
            </p>
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {LINKS.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noreferrer"
                    className="text-sm text-ink-soft underline-offset-4 transition-colors hover:text-ink hover:underline"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-ink-soft">
              Licenses
            </p>
            <p className="mt-4 text-sm leading-relaxed text-ink-soft">
              App code: <strong className="font-medium text-ink">MIT</strong>. Default model weights:{" "}
              <a
                href={MODEL_LICENSE_URL}
                target="_blank"
                rel="noreferrer"
                className="underline decoration-ink/20 underline-offset-2 hover:text-ink"
              >
                LFM Open License v1.0
              </a>
              , free for commercial use under $10M annual revenue. Weights are downloaded from
              Hugging Face at runtime and are not bundled here.
            </p>
          </div>
        </div>

        <div className="mt-12 flex flex-col gap-2 border-t border-line/80 pt-5 text-[11px] text-ink/45 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CerisonAutomation. Screenshot to Code is an independent open-source project.</p>
          <p className="font-mono text-[10px] uppercase tracking-[0.1em]">
            Not affiliated with Liquid AI, Hugging Face or OpenAI.
          </p>
        </div>
      </div>
    </footer>
  );
}
