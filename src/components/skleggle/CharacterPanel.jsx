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
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-border-background-2))] px-2 py-1.5 text-left shadow"
        >
          <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: team ? team.color : "#666" }} />
          <span className="truncate font-serif text-sm font-black text-black">{piece.name}</span>
          <span className="shrink-0 text-[10px] font-bold text-black/70">
            HP {piece.hp}/{piece.maxHp} · {apLabel(piece)}
          </span>
          <span className="ml-auto flex shrink-0 items-center gap-0.5 text-[10px] font-bold uppercase tracking-wide text-black/70">
            {open ? "Hide" : "Details"}
            {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>
        <button
          onClick={() => setLogOpen(true)}
          title="Damage log"
          className="shrink-0 rounded-lg border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-border-background-2))] px-1.5 text-black/75 shadow hover:text-black"
        >
          <History className="h-4 w-4" />
        </button>
      </div>
      {open && (
        <>
          <HeroCard state={state} piece={piece} />
          {canAct ? (
            <div className="space-y-1 rounded-lg border border-[#7D684A]/60 bg-[hsl(var(--theme-card-background-3))] p-1.5">
              <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wide text-[hsl(var(--theme-muted-text-1))]">
                <Swords className="h-3 w-3" /> Actions — {apLabel(piece)}
              </div>
              <ActionBar state={state} piece={piece} busy={busy} mode={mode} onSetMode={onSetMode} onAct={onAct} />
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-border p-2 text-[11px] text-muted-foreground">
              No actions right now — this character can't act at the moment.
            </div>
          )}
        </>
      )}
      {logOpen && <DamageLogDialog state={state} piece={piece} onClose={() => setLogOpen(false)} />}
    </div>
  );
}