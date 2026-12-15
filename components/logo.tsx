import { cn } from "@/lib/utils";

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 34"
      aria-hidden="true"
      className={cn("h-8 w-auto", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <rect x="1.5" y="2.5" width="23" height="19" rx="4" fill="var(--color-paper-3)" stroke="currentColor" strokeWidth="2" />
      <path d="M7 9.5h9M7 14h5.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="12" y="13" width="22.5" height="19" rx="4.5" fill="var(--color-flame)" />
      <path
        d="M20.5 18.5L17.5 22.5L20.5 26.5M26 18.5L29 22.5L26 26.5"
        stroke="#fff8f0"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Wordmark({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark className="h-7 w-auto shrink-0" />
      {!compact && (
        <span className="font-serif text-[1.35rem] leading-none tracking-[-0.02em] text-ink">
          Screenshot <span className="italic text-flame">to</span> Code
        </span>
      )}
    </span>
  );
}
