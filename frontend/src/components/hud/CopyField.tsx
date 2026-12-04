import { Check, Copy, Eye, EyeOff } from "lucide-react";
import { useState } from "react";
import { HudButton } from "./HudButton";

/** Read-only mono value with copy (and optional show/hide). */
export function CopyField({ label, value, secret = false }: { label: string; value: string; secret?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [shown, setShown] = useState(!secret);
  return (
    <div className="flex flex-col gap-1.5">
      <span className="hud-label">{label}</span>
      <div className="flex gap-2">
        <input
          readOnly
          aria-label={label}
          value={shown ? value : "•".repeat(Math.min(value.length, 12))}
          onFocus={(e) => e.target.select()}
          className="h-9 min-w-0 flex-1 border border-line bg-black/50 px-3 font-mono text-sm tracking-[0.12em] text-active outline-none"
        />
        {secret && (
          <HudButton type="button" variant="ghost" aria-label={shown ? `Hide ${label}` : `Show ${label}`} onClick={() => setShown((s) => !s)}
            icon={shown ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />} />
        )}
        <HudButton
          type="button"
          aria-label={`Copy ${label}`}
          onClick={() => navigator.clipboard.writeText(value).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}
          icon={copied ? <Check size={16} strokeWidth={1.5} /> : <Copy size={16} strokeWidth={1.5} />}
        >
          {copied ? "Copied" : "Copy"}
        </HudButton>
      </div>
    </div>
  );
}
