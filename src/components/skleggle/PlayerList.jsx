import React from "react";
import { Crown } from "lucide-react";

// Teams overview: colors, hero health, tokens, elimination state.
// A team led by Hex shows ONE shared vitality bar instead of separate ones.
export default function PlayerList({ state }) {
  return (
    <div className="space-y-2">
      {state.players.map((p) => {
        const heroes = (p.heroIds || []).map((id) => state.heroes[id]).filter(Boolean);
        const summons = Object.values(state.summons).filter((m) => m.alive && m.playerId === p.id);
        const isTurn = state.turn && state.players[state.turn.playerIndex] && state.players[state.turn.playerIndex].id === p.id;
        // Hex binds the team into a single pool
        const shared = heroes.find((h) => h.alive && h.defId === "hex") || null;
        return (
          <div
            key={p.id}
            className={"rounded-lg border p-2 " + (p.eliminated ? "opacity-40 border-border" : isTurn ? "border-[#3C5885] bg-[#3C5885]/10 shadow" : "border-border bg-card")}
          >
            <div className="flex items-center gap-1.5 text-sm font-bold">
              <span className="w-3.5 h-3.5 rounded-full border border-black/20 inline-block" style={{ background: p.color }} />
              {p.name}
              {isTurn && <Crown className="w-3.5 h-3.5 text-[hsl(var(--theme-secondary-text-1))]" />}
              {p.eliminated && <span className="text-xs font-normal text-destructive">eliminated</span>}
            </div>
            {shared && (
              <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                <span className="w-20 truncate font-bold text-[hsl(var(--theme-accent-text-4))]">Shared pool</span>
                <div className="h-2 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                  <div
                    className="h-full rounded-full"
                    style={{
                      width: Math.max(0, (shared.hp / shared.maxHp) * 100) + "%",
                      background: shared.hp / shared.maxHp > 0.5 ? "#7C3AED" : shared.hp / shared.maxHp > 0.25 ? "#A855F7" : "#F87171"
                    }}
                  />
                </div>
                <span className="text-[10px] text-muted-foreground w-14 text-right">
                  {shared.hp}/{shared.maxHp}
                </span>
              </div>
            )}
            <div className="mt-1 space-y-1">
              {heroes.map((h) =>
                shared ? (
                  <div key={h.id} className="flex items-center gap-1.5 text-xs">
                    <span
                      className="w-20 truncate"
                      style={{ color: h.alive ? "inherit" : "#94A3B8", textDecoration: h.alive ? "none" : "line-through" }}
                    >
                      {h.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {h.alive ? `T${h.tacticalTokens} U${h.ultimateTokens}` : "dead"}
                    </span>
                  </div>
                ) : (
                  <div key={h.id} className="flex items-center gap-1.5 text-xs">
                    <span className="w-20 truncate" style={{ color: h.alive ? "inherit" : "#94A3B8", textDecoration: h.alive ? "none" : "line-through" }}>
                      {h.name}
                    </span>
                    <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: Math.max(0, (h.hp / h.maxHp) * 100) + "%",
                          background: h.hp / h.maxHp > 0.5 ? "#4ADE80" : h.hp / h.maxHp > 0.25 ? "#FACC15" : "#F87171"
                        }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground w-14 text-right">
                      {h.alive ? `${h.hp}hp T${h.tacticalTokens} U${h.ultimateTokens}` : "dead"}
                    </span>
                  </div>
                )
              )}
              {summons.map((m) => (
                <div key={m.id} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <span className="w-20 truncate">{m.name}</span>
                  <div className="h-1.5 flex-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                    <div className="h-full rounded-full bg-[hsl(var(--theme-muted-background-8))]" style={{ width: Math.max(0, (m.hp / m.maxHp) * 100) + "%" }} />
                  </div>
                  <span className="text-[10px] w-14 text-right">{m.hp}hp</span>
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}