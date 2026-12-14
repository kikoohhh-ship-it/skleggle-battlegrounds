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
    <div className="rounded-lg border border-border bg-card p-2">
      <div className="mb-1 flex items-center gap-1 text-sm font-bold">
        <ListOrdered className="w-4 h-4" /> Turn order
      </div>
      <ol className="space-y-0.5">
        {ordered.map((p, i) => {
          const isTurn = active && p.id === active.id;
          return (
            <li
              key={p.id}
              className={
                "flex items-center gap-1.5 rounded px-1 py-0.5 text-xs " +
                (isTurn ? "bg-[#3C5885]/15 font-bold " : "") +
                (p.eliminated ? "opacity-40" : "")
              }
            >
              <span className="w-4 shrink-0 text-[10px] font-bold text-muted-foreground">{i + 1}</span>
              <span className="inline-block h-3 w-3 shrink-0 rounded-full border border-black/20" style={{ background: p.color }} />
              <span className={"truncate " + (p.eliminated ? "line-through" : "")}>{p.name}</span>
              {isTurn && <Crown className="ml-auto h-3 w-3 shrink-0 text-[hsl(var(--theme-secondary-text-1))]" />}
              {p.eliminated && <span className="ml-auto shrink-0 text-[10px]">out</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}