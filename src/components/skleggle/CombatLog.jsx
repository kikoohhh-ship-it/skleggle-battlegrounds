import React, { useEffect, useRef, useState } from "react";
import { ScrollText } from "lucide-react";

const TABS = [
  { key: "all", label: "All" },
  { key: "combat", label: "Combat" },
  { key: "card", label: "Cards" }
];

// Game history: the full narration, plus a combat-only and a card-only view.
export default function CombatLog({ state, embedded }) {
  const [tab, setTab] = useState("all");
  const ref = useRef(null);
  const entries = tab === "all" ? state.log : state.log.filter((e) => (e.kind || "system") === tab);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [state.log.length, tab]);
  const body = (
    <>
      <div className="flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "rounded-none border-2 px-2 py-0.5 font-pixel-display text-[10px] font-bold uppercase tracking-wide transition-colors " +
              (tab === t.key
                ? "border-[#6B3F17] bg-[#8B5A1E] text-[#F6E9C8]"
                : "border-[#C9B385] bg-[#E7D8B4] text-[#6B3F17] hover:bg-[#F6E9C8]")
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      <div ref={ref} className="h-48 overflow-y-auto rounded border-2 border-[#C9B385] bg-[#E7D8B4] p-2 text-xs space-y-1 text-[#332820] lg:h-64">
        {entries.length === 0 && <div className="italic text-[#8A7A63]">Nothing here yet.</div>}
        {entries.map((entry) => {
          const pl = entry.playerId ? state.players.find((p) => p.id === entry.playerId) : null;
          return (
            <div key={entry.i} className="flex gap-1.5">
              <span className="w-8 shrink-0 font-pixel-display text-[10px] font-bold text-[#8B6B3E]">R{entry.round}</span>
              {pl && <span className="mt-1 h-2 w-2 shrink-0 border border-[#332820]" style={{ background: pl.color }} />}
              <span className="text-[#332820]">{entry.text}</span>
            </div>
          );
        })}
      </div>
    </>
  );
  if (embedded) return <div className="space-y-1">{body}</div>;
  return (
    <div className="space-y-1.5 rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] p-2 text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]">
      <div className="flex items-center gap-1.5 border-b-2 border-[#D5A842] pb-1 font-pixel-display text-[11px] font-bold uppercase tracking-wider text-[#6B3F17]">
        <ScrollText className="h-3.5 w-3.5" /> Combat Log
      </div>
      {body}
    </div>
  );
}