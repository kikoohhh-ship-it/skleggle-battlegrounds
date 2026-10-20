import React, { useEffect, useRef } from "react";

// Combat log: everything the engine narrates, newest at the bottom.
export default function CombatLog({ state }) {
  const ref = useRef(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [state.log.length]);
  return (
    <div ref={ref} className="h-48 lg:h-64 overflow-y-auto rounded-lg border border-border bg-[#F5EFDF] dark:bg-card p-2 text-xs space-y-1">
      {state.log.map((entry) => {
        const pl = entry.playerId ? state.players.find((p) => p.id === entry.playerId) : null;
        return (
          <div key={entry.i} className="flex gap-1.5">
            <span className="text-[10px] text-[#7D684A] font-bold shrink-0 w-8">R{entry.round}</span>
            {pl && <span className="w-2 h-2 mt-1 rounded-full shrink-0" style={{ background: pl.color }} />}
            <span className="text-[#2A2A2A] dark:text-foreground">{entry.text}</span>
          </div>
        );
      })}
    </div>
  );
}