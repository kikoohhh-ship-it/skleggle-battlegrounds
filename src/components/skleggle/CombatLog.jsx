import React, { useEffect, useRef, useState } from "react";

const TABS = [
  { key: "all", label: "All" },
  { key: "combat", label: "Combat" },
  { key: "card", label: "Cards" }
];

// Game history: the full narration, plus a combat-only and a card-only view.
export default function CombatLog({ state }) {
  const [tab, setTab] = useState("all");
  const ref = useRef(null);
  const entries = tab === "all" ? state.log : state.log.filter((e) => (e.kind || "system") === tab);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [state.log.length, tab]);
  return (
    <div className="space-y-1">
      <div className="flex gap-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={
              "text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded border " +
              (tab === t.key
                ? "bg-[#7D684A] text-white border-[#7D684A]"
                : "bg-transparent text-[#7D684A] dark:text-muted-foreground border-[#7D684A]/40 hover:bg-[#7D684A]/10")
            }
          >
            {t.label}
          </button>
        ))}
      </div>
      <div ref={ref} className="h-48 lg:h-64 overflow-y-auto rounded-lg border border-border bg-[hsl(var(--theme-card-background-1))] dark:bg-card p-2 text-xs space-y-1">
        {entries.length === 0 && <div className="text-[hsl(var(--theme-border-text-1))] italic">Nothing here yet.</div>}
        {entries.map((entry) => {
          const pl = entry.playerId ? state.players.find((p) => p.id === entry.playerId) : null;
          return (
            <div key={entry.i} className="flex gap-1.5">
              <span className="text-[10px] text-[hsl(var(--theme-border-text-1))] font-bold shrink-0 w-8">R{entry.round}</span>
              {pl && <span className="w-2 h-2 mt-1 rounded-full shrink-0" style={{ background: pl.color }} />}
              <span className="text-[hsl(var(--theme-foreground-text-5))] dark:text-foreground">{entry.text}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}