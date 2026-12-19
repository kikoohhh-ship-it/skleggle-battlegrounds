import React from "react";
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
          <div className="font-pixel-display text-[10px] font-bold uppercase tracking-wider text-[#E8C15A]">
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
        <div className="rounded-lg border-2 border-dashed border-[#C89B3C]/60 bg-[#241B15] p-3 text-xs text-[#D8C8A6]">
          Click one of your characters (colored circles) to see their card and take actions.
        </div>
      )}
      <TurnOrder state={state} />
      <PlayerList state={state} />
    </div>
  );
}