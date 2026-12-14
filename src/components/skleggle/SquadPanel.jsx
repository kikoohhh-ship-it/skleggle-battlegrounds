import React from "react";
import { Users } from "lucide-react";
import PlayerList from "@/components/skleggle/PlayerList";
import CharacterPanel from "@/components/skleggle/CharacterPanel";
import HeroCard from "@/components/skleggle/HeroCard";
import TurnOrder from "@/components/skleggle/TurnOrder";

// The game's side panel: the selected character plus the team standings. While
// heroes are being placed it shows the card of the character about to be placed.
// Used docked beside the board, or as a floating overlay in full screen.
export default function SquadPanel({ state, selPiece, canActWithSel, busy, mode, onSetMode, onAct, placingHero }) {
  return (
    <div className="space-y-3">
      {state.phase === "placement" && placingHero && (
        <div className="space-y-1">
          <div className="text-[10px] font-black uppercase tracking-wide text-[hsl(var(--theme-secondary-text-1))]">
            Placing — {placingHero.name}
          </div>
          <HeroCard key={placingHero.id} state={state} piece={placingHero} />
        </div>
      )}
      {selPiece && (
        <CharacterPanel
          key={selPiece.kind + selPiece.id}
          state={state}
          piece={selPiece}
          canAct={canActWithSel}
          busy={busy}
          mode={mode}
          onSetMode={onSetMode}
          onAct={onAct}
        />
      )}
      {!selPiece && state.phase === "playing" && (
        <div className="text-xs text-muted-foreground border border-dashed border-border rounded-lg p-3">
          Click one of your characters (colored circles) to see their card and take actions.
        </div>
      )}
      <TurnOrder state={state} />
      <div>
        <div className="flex items-center gap-1 text-sm font-bold mb-1">
          <Users className="w-4 h-4" /> Teams
        </div>
        <PlayerList state={state} />
      </div>
    </div>
  );
}