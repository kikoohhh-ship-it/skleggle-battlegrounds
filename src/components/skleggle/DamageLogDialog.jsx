import React, { useEffect, useRef } from "react";
import { HeartPulse, X } from "lucide-react";
import { Button } from "@/components/ui/button";

// Games saved before HP history was recorded still carry their match log: read
// the hit and heal lines back out of it so the log isn't empty.
function fromMatchLog(state, piece) {
  const out = [];
  (state.log || []).forEach((e) => {
    const text = e.text || "";
    let m = text.match(/^(.+?) takes (\d+) damage \(([^)]*)\)/);
    if (m && m[1] === piece.name) {
      out.push({ round: e.round || 1, delta: -Number(m[2]), source: m[3] });
      return;
    }
    m = text.match(/^(.+?) heals (\d+) HP/);
    if (m && m[1] === piece.name) out.push({ round: e.round || 1, delta: Number(m[2]), source: "Healing" });
  });
  return out;
}

// A character's damage log: how their missing HP was lost, event by event.
export default function DamageLogDialog({ state, piece, onClose }) {
  const recorded = piece.hpLog || [];
  const events = recorded.length ? recorded : fromMatchLog(state, piece);
  const taken = events.filter((e) => e.delta < 0).reduce((a, e) => a - e.delta, 0);
  const healed = events.filter((e) => e.delta > 0).reduce((a, e) => a + e.delta, 0);
  const missing = Math.max(0, piece.maxHp - piece.hp);
  const team = state.players.find((p) => p.id === piece.playerId);
  const listRef = useRef(null);

  useEffect(() => {
    if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
  }, []);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[80vh] w-full max-w-md flex-col overflow-hidden rounded-xl border-4 border-[hsl(var(--theme-border-border-2))] bg-[hsl(var(--theme-card-background-2))] shadow-2xl"
      >
        <div className="flex items-start gap-2 border-b border-black/15 bg-[hsl(var(--theme-border-background-2))] px-3 py-2">
          <HeartPulse className="mt-0.5 h-4 w-4 shrink-0 text-black/70" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: team ? team.color : "#666" }} />
              <h3 className="truncate font-serif text-sm font-black text-black">{piece.name} — damage log</h3>
            </div>
            <p className="text-[11px] font-semibold text-black/70">
              HP {Math.max(0, piece.hp)}/{piece.maxHp} · {missing} missing
            </p>
          </div>
          <button onClick={onClose} className="shrink-0 rounded p-0.5 text-black/60 hover:bg-black/10 hover:text-black">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1.5 px-3 pt-2 text-center">
          <div className="rounded-md border border-black/10 bg-white/40 px-1 py-1">
            <div className="text-[9px] font-black uppercase tracking-wide text-black/50">Damage taken</div>
            <div className="font-serif text-base font-black text-red-700">{taken}</div>
          </div>
          <div className="rounded-md border border-black/10 bg-white/40 px-1 py-1">
            <div className="text-[9px] font-black uppercase tracking-wide text-black/50">Healed</div>
            <div className="font-serif text-base font-black text-green-700">{healed}</div>
          </div>
        </div>

        <div ref={listRef} className="min-h-0 flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {events.length === 0 && (
            <p className="py-6 text-center text-[11px] font-semibold text-black/60">
              Nothing has touched {piece.name}'s HP yet this game.
            </p>
          )}
          {events.map((e, i) => (
            <div
              key={i}
              className="flex items-start gap-2 rounded-md border border-black/10 bg-white/40 px-2 py-1 text-[11px]"
            >
              <span className="mt-px w-7 shrink-0 rounded bg-black/10 px-1 text-center text-[9px] font-black text-black/70">
                R{e.round}
              </span>
              <span className="min-w-0 flex-1 break-words font-semibold text-black/80">{e.source}</span>
              <span className={"shrink-0 font-black " + (e.delta < 0 ? "text-red-700" : "text-green-700")}>
                {e.delta < 0 ? `−${-e.delta}` : `+${e.delta}`}
              </span>
            </div>
          ))}
          {!recorded.length && events.length > 0 && (
            <p className="pt-1 text-center text-[10px] font-semibold text-black/45">
              Read from this match's log — newer hits are recorded in full.
            </p>
          )}
        </div>

        <div className="border-t border-black/15 px-3 py-2">
          <Button size="sm" variant="outline" onClick={onClose} className="w-full">
            Close
          </Button>
        </div>
      </div>
    </div>
  );
}