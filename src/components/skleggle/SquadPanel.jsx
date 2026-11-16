import React from "react";
import { Users, Layers } from "lucide-react";
import PlayerList from "@/components/skleggle/PlayerList";
import CharacterPanel from "@/components/skleggle/CharacterPanel";

// The game's side panel: the selected character plus the team standings and
// the designer's open questions. Used docked beside the board, or as a
// floating overlay in full screen.
export default function SquadPanel({ state, selPiece, canActWithSel, busy, mode, onSetMode, onAct }) {
  return (
    <div className="space-y-3">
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
      <div>
        <div className="flex items-center gap-1 text-sm font-bold mb-1">
          <Users className="w-4 h-4" /> Teams
        </div>
        <PlayerList state={state} />
      </div>
      <details className="text-xs">
        <summary className="cursor-pointer font-semibold text-[#7B4E8C]">
          <Layers className="w-3.5 h-3.5 inline mr-1" />
          Open questions for the designer ({state.ambiguities.length})
        </summary>
        <ul className="list-disc pl-4 mt-1 space-y-1 text-muted-foreground">
          {state.ambiguities.map((a, i) => (
            <li key={i}>{a}</li>
          ))}
          {(state.notes || []).map((n, i) => (
            <li key={"n" + i}>{n}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}