import React from "react";
import { Crown, ListOrdered } from "lucide-react";

// Whose turn it is and who follows: the seat order rotated so the player taking
// this turn sits on top and the next team up is always directly beneath them.
export default function TurnOrder({ state }) {
  if (!state || !state.players || !state.players.length) return null;
  const active = state.phase === "playing" && state.turn ? state.players[state.turn.playerIndex] : null;
  const start = active ? state.players.findIndex((p) => p.id === active.id) : 0;
  const ordered = state.players.map((_, i) => state.players[(start + i) % state.players.length]);

  return (
    <div className="rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] p-2 text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]">
      <div className="mb-1 flex items-center gap-1.5 border-b-2 border-[#D5A842] pb-1 font-pixel-display text-[11px] font-bold uppercase tracking-wider text-[#6B3F17]">
        <ListOrdered className="h-3.5 w-3.5" /> Turn order
      </div>
      <ol className="space-y-0.5">
        {ordered.map((p, i) => {
          const isTurn = active && p.id === active.id;
          return (
            <li
              key={p.id}
              className={
                "flex items-center gap-1.5 rounded px-1 py-1 text-xs " +
                (isTurn ? "bg-[#F8ECC9] font-bold shadow-[inset_0_0_0_1px_#D5A842] " : "") +
                (p.eliminated ? "opacity-50" : "")
              }
            >
              <span className="w-4 shrink-0 font-pixel-display text-[10px] font-bold text-[#8B6B3E]">{i + 1}</span>
              <span className="inline-block h-3 w-3 shrink-0 border-2 border-[#332820]" style={{ background: p.color }} />
              <span className={"truncate " + (p.eliminated ? "line-through" : "")}>{p.name}</span>
              {isTurn && <Crown className="ml-auto h-3.5 w-3.5 shrink-0 text-[#B8862E]" />}
              {p.eliminated && <span className="ml-auto shrink-0 font-pixel-display text-[10px] font-bold uppercase">out</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}