import { formatBoardCode } from "../../lib/api";
import { HudInput } from "./HudInput";

/** 10-digit board ID input that formats as 000-0000-000 while typing. */
export function BoardCodeInput({ value, onChange, error, autoFocus }: { value: string; onChange: (v: string) => void; error?: string; autoFocus?: boolean }) {
  return (
    <HudInput
      label="Board ID"
      inputMode="numeric"
      autoComplete="off"
      placeholder="000-0000-000"
      maxLength={12}
      autoFocus={autoFocus}
      value={value}
      error={error}
      onChange={(e) => onChange(formatBoardCode(e.target.value))}
      className="[&_input]:font-mono [&_input]:tracking-[0.2em]"
    />
  );
}
