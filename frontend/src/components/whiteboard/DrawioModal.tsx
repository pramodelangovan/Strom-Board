import { Loader2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

/**
 * The full draw.io editor (every shape library, styles, layers, layouts), embedded with
 * its JSON protocol. Set VITE_DRAWIO_URL to a self-hosted draw.io (docker jgraph/drawio)
 * to keep diagrams on your own network; the default is the public embed.diagrams.net.
 */
export const DRAWIO_URL: string = import.meta.env.VITE_DRAWIO_URL || "https://embed.diagrams.net/";

export interface DrawioResult {
  xml: string;
  svg: string;
  width: number;
  height: number;
}

function svgSize(dataUri: string): { width: number; height: number } {
  try {
    const raw = dataUri.includes(";base64,") ? atob(dataUri.split(";base64,")[1]) : decodeURIComponent(dataUri.split(",")[1]);
    const w = Number(/<svg[^>]*\swidth="([\d.]+)/.exec(raw)?.[1]);
    const h = Number(/<svg[^>]*\sheight="([\d.]+)/.exec(raw)?.[1]);
    if (w > 0 && h > 0) return { width: w, height: h };
  } catch {
    /* fall through */
  }
  return { width: 480, height: 320 };
}

interface Props {
  xml: string;
  onSave: (result: DrawioResult) => void;
  onClose: () => void;
}

export function DrawioModal({ xml, onSave, onClose }: Props) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const pendingXml = useRef(xml);
  const origin = new URL(DRAWIO_URL, window.location.href).origin;
  const src = `${DRAWIO_URL}${DRAWIO_URL.includes("?") ? "&" : "?"}embed=1&proto=json&spin=1&ui=dark&libraries=1&saveAndExit=1&noSaveBtn=1&noExitBtn=0`;

  useEffect(() => {
    const post = (msg: object) => frame.current?.contentWindow?.postMessage(JSON.stringify(msg), origin);
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== origin || e.source !== frame.current?.contentWindow || typeof e.data !== "string") return;
      let msg: { event?: string; xml?: string; data?: string; exit?: boolean };
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      if (msg.event === "init") {
        setReady(true);
        post({ action: "load", xml: pendingXml.current || "", autosave: 0, title: "Board diagram" });
      } else if (msg.event === "save") {
        pendingXml.current = msg.xml ?? "";
        post({ action: "export", format: "xmlsvg", spinKey: "saving" });
      } else if (msg.event === "export" && typeof msg.data === "string") {
        if (!msg.data.startsWith("data:image/svg+xml")) return;
        onSave({ xml: msg.xml ?? pendingXml.current, svg: msg.data, ...svgSize(msg.data) });
      } else if (msg.event === "exit") {
        onClose();
      }
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [origin, onSave, onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm md:p-8" role="dialog" aria-modal="true" aria-label="draw.io editor">
      <div className="glass flex size-full flex-col overflow-hidden">
        <header className="flex h-11 shrink-0 items-center gap-3 border-b border-white/10 px-4">
          <span className="text-[13px] font-semibold text-white">draw.io editor</span>
          <span className="truncate text-[11px] text-white/45">Use “Save & Exit” to place the diagram on the board. Connectable shapes, all libraries.</span>
          <button type="button" onClick={onClose} className="glass-btn ml-auto size-8" aria-label="Close without saving"><X size={16} /></button>
        </header>
        <div className="relative min-h-0 flex-1 bg-[#1e1e1e]">
          {!ready && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-xs text-white/60">
              <Loader2 className="animate-spin" size={20} />
              Loading draw.io from {origin}…
            </div>
          )}
          <iframe ref={frame} src={src} title="draw.io" className="size-full border-0" />
        </div>
      </div>
    </div>
  );
}
