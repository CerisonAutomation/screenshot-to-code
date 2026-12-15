import Link from "next/link";
import { ArrowUpRight, History, Plus, Upload } from "lucide-react";
import { GITHUB_URL } from "@/lib/constants";
import { LogoMark } from "@/components/logo";
import { GithubIcon } from "@/components/github-icon";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SiteHeaderProps {
  view: "home" | "studio";
  historyCount: number;
  onHome: () => void;
  onOpenHistory: () => void;
  onNew: () => void;
  onUpload: () => void;
  uploadDisabled?: boolean;
}

export function SiteHeader({
  view,
  historyCount,
  onHome,
  onOpenHistory,
  onNew,
  onUpload,
  uploadDisabled = false,
}: SiteHeaderProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/90 backdrop-blur-md supports-[backdrop-filter]:bg-paper/75">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-3 px-4 sm:px-6 lg:px-10">
        <button
          type="button"
          onClick={onHome}
          className="group flex min-w-0 items-center gap-2.5 rounded-lg py-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame focus-visible:ring-offset-4 focus-visible:ring-offset-paper"
          aria-label="Screenshot to Code — back to overview"
        >
          <LogoMark className="h-7 w-auto shrink-0 transition-transform duration-200 group-hover:-rotate-2" />
          <span className="hidden font-serif text-[1.3rem] leading-none tracking-[-0.02em] text-ink min-[400px]:inline">
            Screenshot <span className="italic text-flame">to</span> Code
          </span>
        </button>

        {view === "home" ? (
          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm text-ink-soft lg:flex">
            <a href="#studio" className="transition-colors hover:text-ink">
              Studio
            </a>
            <a href="#samples" className="transition-colors hover:text-ink">
              Samples
            </a>
            <a href="#method" className="transition-colors hover:text-ink">
              Method
            </a>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 transition-colors hover:text-ink"
            >
              Source
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </nav>
        ) : (
          <div className="hidden items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-ink-soft md:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-moss" aria-hidden="true" />
            Studio
            <span className="text-ink/25">/</span>
            <span>Private in this tab</span>
          </div>
        )}

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {historyCount > 0 && (
            <Button variant="ghost" size="sm" onClick={onOpenHistory} aria-label={`Open history, ${historyCount} saved`}>
              <History className="h-4 w-4" aria-hidden="true" />
              <span className="hidden sm:inline">History</span>
              <span className="rounded-full bg-ink/10 px-1.5 py-0.5 font-mono text-[10px] leading-none">
                {historyCount}
              </span>
            </Button>
          )}
          {view === "studio" ? (
            <Button variant="outline" size="sm" onClick={onNew} className="bg-paper-3/60">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden min-[420px]:inline">New capture</span>
              <span className="min-[420px]:hidden">New</span>
            </Button>
          ) : (
            <Button variant="accent" size="sm" onClick={onUpload} disabled={uploadDisabled} className="h-9 px-3.5">
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Upload
            </Button>
          )}
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noreferrer"
            className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "hidden sm:inline-flex")}
            aria-label="View Screenshot to Code on GitHub"
            title="View source on GitHub"
          >
            <GithubIcon className="h-4 w-4" />
          </a>
        </div>
      </div>
    </header>
  );
}

export function BackLink({ onClick }: { onClick: () => void }) {
  return (
    <Link
      href="#studio"
      onClick={(event) => {
        event.preventDefault();
        onClick();
      }}
      className="inline-flex items-center gap-1.5 text-sm text-ink-soft transition-colors hover:text-ink"
    >
      <span aria-hidden="true">←</span> All captures
    </Link>
  );
}
