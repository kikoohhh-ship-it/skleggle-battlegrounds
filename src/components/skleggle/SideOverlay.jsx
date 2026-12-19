import React, { useEffect, useState } from "react";
import { X, GripVertical } from "lucide-react";

const MIN_W = 260;
const MIN_H = 160;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const defaultSize = () => ({ w: 340, h: Math.round(Math.min(window.innerHeight * 0.62, 520)) });

// Floating game overlay: sits over the board without a backdrop, so the board
// under it stays clickable everywhere the panel itself isn't. Drag it by its
// header, resize it from the bottom-right corner.
export default function SideOverlay({ title, side = "right", icon: Icon, onClose, offsetRight = 0, children }) {
  const [size, setSize] = useState(defaultSize);
  const [pos, setPos] = useState(() => {
    const s = defaultSize();
    return {
      x: side === "right" ? Math.max(12, window.innerWidth - s.w - 12 - offsetRight) : 12,
      y: Math.max(12, window.innerHeight - s.h - 12)
    };
  });

  // keep the panel reachable when the window changes size
  useEffect(() => {
    const onResize = () => {
      setPos((p) => ({
        x: clamp(p.x, 0, Math.max(0, window.innerWidth - 80)),
        y: clamp(p.y, 0, Math.max(0, window.innerHeight - 40))
      }));
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const startDrag = (e) => {
    e.preventDefault();
    const grab = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    const move = (ev) =>
      setPos({
        x: clamp(ev.clientX - grab.dx, 0, Math.max(0, window.innerWidth - 80)),
        y: clamp(ev.clientY - grab.dy, 0, Math.max(0, window.innerHeight - 40))
      });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  const startResize = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const start = { x: e.clientX, y: e.clientY, w: size.w, h: size.h };
    const move = (ev) =>
      setSize({
        w: clamp(start.w + (ev.clientX - start.x), MIN_W, Math.max(MIN_W, window.innerWidth - pos.x - 4)),
        h: clamp(start.h + (ev.clientY - start.y), MIN_H, Math.max(MIN_H, window.innerHeight - pos.y - 4))
      });
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };

  return (
    <div
      className="fixed z-50 flex flex-col overflow-hidden rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] text-[#332820] shadow-[0_0_0_2px_#332820,0_12px_30px_rgba(0,0,0,.6)]"
      style={{ left: pos.x, top: pos.y, width: size.w, height: size.h }}
    >
      <div
        onPointerDown={startDrag}
        className="flex shrink-0 cursor-move touch-none select-none items-center gap-1.5 border-b-2 border-[#C89B3C] bg-gradient-to-b from-[#3A2C20] to-[#241B15] px-2 py-1.5 text-[#E8C15A]"
      >
        <GripVertical className="w-3 h-3 opacity-70" />
        {Icon && <Icon className="w-3.5 h-3.5" />}
        <span className="font-pixel-display text-[11px] font-bold uppercase tracking-wider">{title}</span>
        <span className="ml-auto text-[9px] font-bold uppercase tracking-wider opacity-60">drag</span>
        <button
          onClick={onClose}
          onPointerDown={(e) => e.stopPropagation()}
          className="ml-1 rounded p-0.5 hover:bg-white/20"
          title="Close"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-2">{children}</div>
      <div
        onPointerDown={startResize}
        title="Drag to resize"
        className="absolute bottom-0 right-0 flex h-5 w-5 cursor-nwse-resize touch-none items-end justify-end pb-0.5 pr-0.5"
      >
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5 text-[#8B6B3E]">
          <path d="M14 3 L3 14 M14 9 L9 14" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
        </svg>
      </div>
    </div>
  );
}