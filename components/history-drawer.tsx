"use client";

import { useState } from "react";
import { History, Trash2 } from "lucide-react";
import type { GenerationRecord } from "@/lib/types";
import { formatDuration, relativeTime } from "@/lib/utils";
import {
  Dialog,
  DialogDescription,
  DialogTitle,
  SheetContent,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

export interface HistoryDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  records: GenerationRecord[];
  onOpenRecord: (record: GenerationRecord) => void;
  onDeleteRecord: (id: string) => void;
  onClearHistory: () => void;
  busy?: boolean;
}

export function HistoryDrawer({
  open,
  onOpenChange,
  records,
  onOpenRecord,
  onDeleteRecord,
  onClearHistory,
  busy = false,
}: HistoryDrawerProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <SheetContent>
        <div className="border-b border-line px-5 py-5 pr-16 sm:px-6 sm:pr-16">
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-flame-dark">
            Local archive / {records.length} saved
          </p>
          <DialogTitle className="mt-2 font-serif text-3xl font-medium tracking-[-0.02em] text-ink">
            History
          </DialogTitle>
          <DialogDescription className="mt-1.5 text-sm leading-relaxed text-ink-soft">
            Every first pass and edit is stored in this browser. Nothing is synced anywhere.
          </DialogDescription>
        </div>

        <div className="thin-scrollbar min-h-0 flex-1 overflow-y-auto p-4 sm:p-5">
          {records.length === 0 ? (
            <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15 bg-white/40 px-6 text-center">
              <span className="grid h-12 w-12 place-items-center rounded-full border border-line bg-paper-3 text-ink-soft">
                <History className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="mt-4 font-serif text-2xl text-ink">No captures yet.</p>
              <p className="mt-2 max-w-xs text-sm leading-relaxed text-ink-soft">
                Generate code from a screenshot and it will show up here. Edits are saved as new
                versions.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {records.map((record) => (
                <li
                  key={record.id}
                  className="rounded-xl border border-line bg-white/65 p-2.5 transition-colors hover:border-ink/25"
                >
                  <div className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenRecord(record)}
                      className="flex min-w-0 flex-1 items-start gap-3 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame"
                    >
                      <img
                        src={record.imageDataUrl}
                        alt=""
                        className="h-[60px] w-[80px] shrink-0 rounded-lg border border-line object-cover object-top"
                      />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                          <Badge variant={record.kind === "edit" ? "flame" : "paper"}>
                            {record.kind === "edit" ? "Edit" : "First pass"}
                          </Badge>
                          <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink/40">
                            {relativeTime(record.createdAt)}
                          </span>
                        </span>
                        <span className="mt-1.5 block truncate font-serif text-lg leading-tight tracking-[-0.01em] text-ink">
                          {record.title}
                        </span>
                        <span className="mt-1 block text-xs leading-relaxed text-ink-soft">
                          {record.kind === "edit" && record.instruction ? (
                            <span className="line-clamp-2">“{record.instruction}”</span>
                          ) : (
                            <span>
                              {record.model} · {formatDuration(record.durationMs)}
                            </span>
                          )}
                        </span>
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(record.id)}
                      disabled={busy}
                      aria-label={`Delete ${record.title} from history`}
                      className="mt-0.5 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink/40 transition-colors hover:bg-flame/10 hover:text-flame-dark focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-flame disabled:opacity-40"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="border-t border-line px-5 py-4 sm:px-6">
          {records.length === 0 ? (
            <p className="text-xs text-ink/45">
              Tip: press <kbd className="rounded border border-ink/15 bg-white px-1 font-mono text-[10px]">⌘V</kbd>{" "}
              or <kbd className="rounded border border-ink/15 bg-white px-1 font-mono text-[10px]">Ctrl V</kbd>{" "}
              anywhere to paste a screenshot.
            </p>
          ) : confirmClear && records.length > 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-ink">Delete all {records.length} captures?</p>
              <div className="flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setConfirmClear(false)}>
                  Keep
                </Button>
                <Button
                  variant="accent"
                  size="sm"
                  disabled={busy}
                  onClick={() => {
                    setConfirmClear(false);
                    onClearHistory();
                  }}
                >
                  Delete all
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between gap-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink/40">
                This browser only · max 16
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmClear(true)}
                disabled={busy}
                className="text-ink-soft hover:text-flame-dark"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Clear all
              </Button>
            </div>
          )}
        </div>
      </SheetContent>
    </Dialog>
  );
}
