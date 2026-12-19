import React, { useState } from "react";
import { ChevronDown, ChevronUp, History, Swords } from "lucide-react";
import HeroCard from "@/components/skleggle/HeroCard";
import ActionBar from "@/components/skleggle/ActionBar";
import DamageLogDialog from "@/components/skleggle/DamageLogDialog";
import { apLabel } from "@/lib/skleggle";

// The selected character: a collapsible panel holding their card (abilities,
// upgrades, items, statuses) and the buttons used to act with them. The log
// button opens the record of every hit and heal that character has taken.
export default function CharacterPanel({ state, piece, canAct, busy, mode, onSetMode, onAct }) {
  const [open, setOpen] = useState(true);
  const [logOpen, setLogOpen] = useState(false);
  const team = state.players.find((p) => p.id === piece.playerId);
  return (
    <div className="space-y-1.5">
      <div className="flex items-stretch gap-1">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] px-2 py-1.5 text-left text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)]"
        >
          <span className="h-2.5 w-2.5 shrink-0 border border-[#15120F]" style={{ background: team ? team.color : "#666" }} />
          <span className="truncate font-pixel-display text-xs font-bold text-[#F0E4C8]">{piece.name}</span>
          <span className="shrink-0 text-[10px] font-bold text-[#E8C15A]">
            HP {piece.hp}/{piece.maxHp} · {apLabel(piece)}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-[#D8C8A6]">
            {open ? "Hide" : "Details"}
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>
        <button
          onClick={() => setLogOpen(true)}
          title="Damage log"
          className="shrink-0 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] px-1.5 text-[#E8C15A] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29]"
        >
          <History className="h-4 w-4" />
        </button>
      </div>
      {open && (
        <>
          <HeroCard state={state} piece={piece} />
          {canAct ? (
            <div className="space-y-1 rounded border-2 border-[#C9B385] bg-[#E7D8B4] p-1.5">
              <div className="flex items-center gap-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#6B3F17]">
                <Swords className="h-3 w-3" /> Actions — {apLabel(piece)}
              </div>
              <ActionBar state={state} piece={piece} busy={busy} mode={mode} onSetMode={onSetMode} onAct={onAct} />
            </div>
          ) : (
            <div className="rounded border-2 border-dashed border-[#C9B385] bg-[#E7D8B4] p-2 text-[11px] text-[#6B5540]">
              No actions right now — this character can't act at the moment.
            </div>
          )}
        </>
      )}
      {logOpen && <DamageLogDialog state={state} piece={piece} onClose={() => setLogOpen(false)} />}
    </div>
  );
}