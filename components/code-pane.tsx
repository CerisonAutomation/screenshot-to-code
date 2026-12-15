"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, FileCode2, Info } from "lucide-react";
import { copyText, downloadText, formatBytes } from "@/lib/utils";
import { summarizeHtml } from "@/lib/extract";
import { Button } from "@/components/ui/button";

export interface CodePaneProps {
  code: string;
  filename: string;
  mime: string;
  footNote: string;
  onNotify: (message: string, tone: "info" | "error") => void;
}

export function CodePane({ code, filename, mime, footNote, onNotify }: CodePaneProps) {
  const [copyState, setCopyState] = useState<{ code: string; status: "copied" | "failed" } | null>(null);
  const timerRef = useRef<number | null>(null);
  const shownCopyState = copyState && copyState.code === code ? copyState.status : "idle";

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
    };
  }, []);

  const lines = useMemo(() => code.split("\n"), [code]);
  const summary = useMemo(() => summarizeHtml(code), [code]);

  const handleCopy = async () => {
    const ok = await copyText(code);
    setCopyState({ code, status: ok ? "copied" : "failed" });
    onNotify(
      ok ? `${filename} copied to clipboard` : "Copy failed. Select the code and copy it manually.",
      ok ? "info" : "error",
    );
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => setCopyState(null), 1800);
  };

  const handleDownload = () => {
    downloadText(filename, code, `${mime};charset=utf-8`);
    onNotify(`Downloaded ${filename}`, "info");
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#191814] text-paper">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-paper/10 px-4 py-2.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2.5">
          <FileCode2 className="h-4 w-4 shrink-0 text-[#f0a483]" aria-hidden="true" />
          <span className="truncate font-mono text-xs text-paper/90">{filename}</span>
          <span className="hidden shrink-0 font-mono text-[10px] text-paper/35 sm:inline">
            {summary.lines} lines · {formatBytes(summary.bytes)}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleCopy}
            className="h-8 border border-paper/15 px-2.5 text-paper hover:bg-paper/10 hover:text-paper"
          >
            {shownCopyState === "copied" ? (
              <Check className="h-3.5 w-3.5 text-[#9ee6be]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {shownCopyState === "copied" ? "Copied" : shownCopyState === "failed" ? "Copy failed" : "Copy"}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDownload}
            className="h-8 border border-paper/15 px-2.5 text-paper hover:bg-paper/10 hover:text-paper"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download
          </Button>
        </div>
      </div>

      <div className="dark-scrollbar min-h-0 flex-1 overflow-auto">
        <pre className="w-max min-w-full py-4 pr-5 font-mono text-[12px] leading-[1.7] text-[#ebe6d9] sm:text-[12.5px]">
          <code>
            <ol className="code-lines" aria-label={`${filename} source code`}>
              {lines.map((line, index) => (
                <li key={index}>
                  <span>{line.length > 0 ? line : " "}</span>
                </li>
              ))}
            </ol>
          </code>
        </pre>
      </div>

      <div className="flex items-start gap-2 border-t border-paper/10 px-4 py-2.5 text-[11px] leading-relaxed text-paper/45 sm:px-5">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>{footNote}</span>
      </div>
    </div>
  );
}
