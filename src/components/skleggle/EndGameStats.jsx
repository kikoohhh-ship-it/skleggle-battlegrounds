import React from "react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import TeamStatsSection from "@/components/skleggle/TeamStatsSection";

// The full end-of-game breakdown: every character's performance, organized by team.
export default function EndGameStats({ state, onClose }) {
  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black/70 p-3 backdrop-blur-sm">
      <div className="mx-auto max-w-4xl space-y-3 rounded-2xl border-4 border-[hsl(var(--theme-border-border-2))] bg-[hsl(var(--theme-card-background-2))] p-3 shadow-2xl">
        <div className="flex items-center gap-2">
          <div>
            <h2 className="font-serif text-xl font-black text-black">Match Breakdown</h2>
            <p className="text-xs text-black/70">
              Match lasted {state.round} round{state.round === 1 ? "" : "s"} · every character's performance, by team
            </p>
          </div>
          <Button size="sm" variant="outline" className="ml-auto" onClick={onClose}>
            <X className="mr-1 h-3.5 w-3.5" /> Close
          </Button>
        </div>
        <div className="space-y-3">
          {state.players.map((player) => (
            <TeamStatsSection key={player.id} state={state} player={player} />
          ))}
        </div>
        <p className="pb-1 text-center text-[11px] text-black/60">
          Damage dealt, damage taken and healing are counted as they happened; eliminations are final blows.
        </p>
      </div>
    </div>
  );
}