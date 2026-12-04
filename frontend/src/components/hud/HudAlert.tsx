import type { ReactNode } from "react";
import { cx } from "./cx";

const tone = {
  danger: "border-danger/50 bg-danger/[0.07] text-danger",
  success: "border-success/50 bg-success/[0.07] text-success",
  warning: "border-warning/50 bg-warning/[0.07] text-warning",
  info: "border-info/50 bg-info/[0.07] text-info",
};

export function HudAlert({ type = "info", children, className }: { type?: keyof typeof tone; children: ReactNode; className?: string }) {
  return (
    <div role={type === "danger" ? "alert" : "status"} className={cx("border-l-2 border px-3 py-2 text-sm", tone[type], className)}>
      {children}
    </div>
  );
}
