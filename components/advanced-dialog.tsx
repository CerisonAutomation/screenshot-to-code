"use client";

import { useState, type FormEvent } from "react";
import { AlertTriangle, Info, KeyRound, Server } from "lucide-react";
import {
  DEFAULT_REMOTE_SETTINGS,
  type RemoteSettings,
  validateRemoteSettings,
} from "@/lib/settings";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";

export interface AdvancedDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: RemoteSettings;
  apiKey: string;
  onSave: (settings: RemoteSettings, apiKey: string) => void;
}

const inputClass =
  "h-10 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink placeholder:text-ink/30 transition-[border-color,box-shadow] focus:border-ink/40 focus:outline-none focus:ring-2 focus:ring-flame/25 disabled:cursor-not-allowed disabled:bg-paper/50 disabled:opacity-60";

function AdvancedForm({
  settings,
  apiKey,
  onSave,
  onClose,
}: {
  settings: RemoteSettings;
  apiKey: string;
  onSave: (settings: RemoteSettings, apiKey: string) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<RemoteSettings>(settings);
  const [keyDraft, setKeyDraft] = useState(apiKey);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const next: RemoteSettings = {
      enabled: draft.enabled,
      baseUrl: draft.baseUrl.trim(),
      model: draft.model.trim(),
    };
    const message = validateRemoteSettings(next);
    if (message) {
      setError(message);
      return;
    }
    onSave(next, keyDraft.trim());
    onClose();
  };

  const resetLocal = () => {
    setDraft({ ...DEFAULT_REMOTE_SETTINGS });
    setKeyDraft("");
    setError(null);
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 space-y-5">
      <div className="flex items-start justify-between gap-4 rounded-xl border border-line bg-white/65 p-4">
        <div>
          <label htmlFor="remote-enabled" className="text-sm font-medium text-ink">
            Use an OpenAI-compatible endpoint
          </label>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            When off, inference runs locally in a Web Worker. When on, this tab calls the endpoint
            below instead.
          </p>
        </div>
        <Switch
          id="remote-enabled"
          checked={draft.enabled}
          onCheckedChange={(checked) => {
            setDraft((previous) => ({ ...previous, enabled: checked }));
            setError(null);
          }}
          aria-label="Use an OpenAI-compatible endpoint"
        />
      </div>

      {draft.enabled ? (
        <div className="space-y-4 fade-in">
          <div className="flex items-start gap-2.5 rounded-xl border border-gold/35 bg-gold/[0.08] p-3.5 text-xs leading-relaxed text-[#6d4b13]">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p>
              With this on, your screenshot and prompt leave this browser. Requests go straight from
              this tab to the endpoint, so it must allow browser (CORS) requests. The local model is
              not used.
            </p>
          </div>

          <div>
            <label htmlFor="remote-base-url" className="mb-1.5 block text-xs font-medium text-ink">
              Base URL
            </label>
            <input
              id="remote-base-url"
              name="remote-base-url"
              type="url"
              inputMode="url"
              autoComplete="off"
              spellCheck={false}
              placeholder="https://api.openai.com/v1"
              value={draft.baseUrl}
              onChange={(event) =>
                setDraft((previous) => ({ ...previous, baseUrl: event.target.value }))
              }
              className={inputClass}
            />
            <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">
              Include the version path, for example <code className="font-mono">/v1</code>.{" "}
              <code className="font-mono">/chat/completions</code> is appended automatically.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="remote-model" className="mb-1.5 block text-xs font-medium text-ink">
                Model name
              </label>
              <input
                id="remote-model"
                name="remote-model"
                type="text"
                autoComplete="off"
                spellCheck={false}
                placeholder="e.g. gpt-4o-mini"
                value={draft.model}
                onChange={(event) =>
                  setDraft((previous) => ({ ...previous, model: event.target.value }))
                }
                className={inputClass}
              />
            </div>
            <div>
              <label
                htmlFor="remote-api-key"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-ink"
              >
                API key <span className="font-normal text-ink/40">(optional)</span>
              </label>
              <div className="relative">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/30"
                  aria-hidden="true"
                />
                <input
                  id="remote-api-key"
                  name="remote-api-key"
                  type="password"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Only if your endpoint needs one"
                  value={keyDraft}
                  onChange={(event) => setKeyDraft(event.target.value)}
                  className={`${inputClass} pl-9`}
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-relaxed text-ink-soft">
                Kept in sessionStorage for this tab only. Never saved to localStorage.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-line bg-paper/55 p-3.5 text-[11px] leading-relaxed text-ink-soft">
            <p className="font-medium text-ink">Examples</p>
            <ul className="mt-1.5 space-y-1">
              <li>
                <span className="font-medium text-ink">OpenAI</span>:{" "}
                <code className="font-mono">https://api.openai.com/v1</code> — use a vision-capable
                model.
              </li>
              <li>
                <span className="font-medium text-ink">Ollama</span>:{" "}
                <code className="font-mono">http://localhost:11434/v1</code> — allow browser origins
                with <code className="font-mono">OLLAMA_ORIGINS=*</code>.
              </li>
              <li>
                <span className="font-medium text-ink">OpenRouter</span>:{" "}
                <code className="font-mono">https://openrouter.ai/api/v1</code>.
              </li>
            </ul>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-flame/25 bg-flame/[0.07] px-3 py-2 text-xs text-flame-dark"
            >
              {error}
            </p>
          )}
        </div>
      ) : (
        <div className="flex items-start gap-2.5 rounded-xl border border-moss/25 bg-moss/[0.06] p-3.5 text-xs leading-relaxed text-[#2d523b] fade-in">
          <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <p>
            The local browser model will be used. Nothing leaves this tab, and no key is needed.
            Saving turns the remote endpoint off.
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
        {settings.enabled || draft.enabled ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={resetLocal}
            className="text-ink-soft"
          >
            Reset to local model
          </Button>
        ) : (
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-ink/40">
            Default: local browser model
          </span>
        )}
        <div className="flex gap-2">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="accent">
            Save settings
          </Button>
        </div>
      </div>
    </form>
  );
}

export function AdvancedDialog({
  open,
  onOpenChange,
  settings,
  apiKey,
  onSave,
}: AdvancedDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl p-5 sm:p-7">
        <p className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-flame-dark">
          <Server className="h-3.5 w-3.5" aria-hidden="true" />
          Advanced / optional
        </p>
        <DialogTitle className="mt-2 pr-8 font-serif text-3xl font-medium leading-tight tracking-[-0.02em] text-ink">
          Bring your own endpoint.
        </DialogTitle>
        <DialogDescription className="mt-2 text-sm leading-relaxed text-ink-soft">
          Off by default. The local browser model needs no key. You only need this if you want to
          use an OpenAI-compatible vision model instead.
        </DialogDescription>
        {/* Remount the form when the dialog opens so drafts start from saved settings. */}
        <AdvancedForm
          key={open ? "open" : "closed"}
          settings={settings}
          apiKey={apiKey}
          onSave={onSave}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}
