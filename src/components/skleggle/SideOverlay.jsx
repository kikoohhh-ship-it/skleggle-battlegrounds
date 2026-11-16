import React from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

// Floating game overlay: sits over the board without a backdrop, so the
// board under it stays clickable everywhere the panel itself isn't.
export default function SideOverlay({ title, side = "right", icon: Icon, onClose, children }) {
  return (
    <div
      className={cn(
        "fixed bottom-3 z-50 w-[340px] max-w-[92vw] rounded-xl border-2 border-[#7D684A] bg-[#F5EFDF] shadow-2xl overflow-hidden",
        side === "right" ? "right-3" : "left-3"
      )}
    >
      <div className="flex items-center gap-1.5 bg-[#7D684A] px-2 py-1.5 text-white">
        {Icon && <Icon className="w-3.5 h-3.5" />}
        <span className="font-serif font-bold text-xs uppercase tracking-wide">{title}</span>
        <button onClick={onClose} className="ml-auto rounded p-0.5 hover:bg-white/20" title="Close">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="max-h-[62vh] overflow-y-auto p-2">{children}</div>
    </div>
  );
}