/** design.md Prompt 3 <HudDimensionLine>: |------ LABEL ------| */
export function HudDimensionLine({ label }: { label?: string }) {
  return (
    <div className="measurement-line w-full" aria-hidden>
      <span className="measurement-line-bar" />
      {label && <span className="px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-primary">{label}</span>}
      {label && <span className="measurement-line-bar" />}
    </div>
  );
}
