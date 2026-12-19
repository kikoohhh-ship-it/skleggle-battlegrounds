import React from "react";
import { Crown, Users } from "lucide-react";

// Teams overview: colors, hero health, tokens, elimination state.
// A team led by Hex shows ONE shared vitality bar instead of separate ones.
export default function PlayerList({ state }) {
  return (
    <div className="rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] p-2 text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]">
      <div className="mb-1.5 flex items-center gap-1.5 border-b-2 border-[#D5A842] pb-1 font-pixel-display text-[11px] font-bold uppercase tracking-wider text-[#6B3F17]">
        <Users className="h-3.5 w-3.5" /> Teams
      </div>
      <div className="space-y-1.5">
        {state.players.map((p) => {
          const heroes = (p.heroIds || []).map((id) => state.heroes[id]).filter(Boolean);
          const summons = Object.values(state.summons).filter((m) => m.alive && m.playerId === p.id);
          const isTurn = state.turn && state.players[state.turn.playerIndex] && state.players[state.turn.playerIndex].id === p.id;
          // Hex binds the team into a single pool
          const shared = heroes.find((h) => h.alive && h.defId === "hex") || null;
          return (
            <div
              key={p.id}
              className={
                "rounded border p-1.5 " +
                (p.eliminated
                  ? "border-[#C9B385] bg-[#E7D8B4] opacity-50"
                  : isTurn
                    ? "border-[#B8862E] bg-[#F8ECC9] shadow-[inset_0_0_0_1px_#D5A842]"
                    : "border-[#C9B385] bg-[#E7D8B4]")
              }
            >
              <div className="flex items-center gap-1.5 text-[13px] font-bold text-[#332820]">
                <span className="inline-block h-3 w-3 shrink-0 border-2 border-[#332820]" style={{ background: p.color }} />
                <span className="truncate">{p.name}</span>
                {isTurn && <Crown className="h-3.5 w-3.5 shrink-0 text-[#B8862E]" />}
                {p.eliminated && <span className="text-[10px] font-bold uppercase tracking-wide text-[#8E2A22]">eliminated</span>}
              </div>
              {shared && (
                <div className="mt-1.5 flex items-center gap-1.5 text-xs">
                  <span className="w-20 truncate font-bold text-[#6B3F17]">Shared pool</span>
                  <div className="h-2 flex-1 overflow-hidden rounded-sm border border-[#B99E6B] bg-[#D8C69E]">
                    <div
                      className="h-full"
                      style={{
                        width: Math.max(0, (shared.hp / shared.maxHp) * 100) + "%",
                        background: shared.hp / shared.maxHp > 0.5 ? "#7C3AED" : shared.hp / shared.maxHp > 0.25 ? "#A855F7" : "#F87171"
                      }}
                    />
                  </div>
                  <span className="w-14 text-right font-pixel-display text-[10px] text-[#6B5540]">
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
                        style={{ color: h.alive ? "#332820" : "#8A7A63", textDecoration: h.alive ? "none" : "line-through" }}
                      >
                        {h.name}
                      </span>
                      <span className="font-pixel-display text-[10px] text-[#6B5540]">
                        {h.alive ? `T${h.tacticalTokens} U${h.ultimateTokens}` : "dead"}
                      </span>
                    </div>
                  ) : (
                    <div key={h.id} className="flex items-center gap-1.5 text-xs">
                      <span
                        className="w-20 truncate"
                        style={{ color: h.alive ? "#332820" : "#8A7A63", textDecoration: h.alive ? "none" : "line-through" }}
                      >
                        {h.name}
                      </span>
                      <div className="h-1.5 flex-1 overflow-hidden rounded-sm border border-[#B99E6B] bg-[#D8C69E]">
                        <div
                          className="h-full"
                          style={{
                            width: Math.max(0, (h.hp / h.maxHp) * 100) + "%",
                            background: h.hp / h.maxHp > 0.5 ? "#4ADE80" : h.hp / h.maxHp > 0.25 ? "#FACC15" : "#F87171"
                          }}
                        />
                      </div>
                      <span className="w-14 text-right font-pixel-display text-[10px] text-[#6B5540]">
                        {h.alive ? `${h.hp}hp T${h.tacticalTokens} U${h.ultimateTokens}` : "dead"}
                      </span>
                    </div>
                  )
                )}
                {summons.map((m) => (
                  <div key={m.id} className="flex items-center gap-1.5 text-xs text-[#6B5540]">
                    <span className="w-20 truncate">{m.name}</span>
                    <div className="h-1.5 flex-1 overflow-hidden rounded-sm border border-[#B99E6B] bg-[#D8C69E]">
                      <div className="h-full bg-[#7A6A52]" style={{ width: Math.max(0, (m.hp / m.maxHp) * 100) + "%" }} />
                    </div>
                    <span className="w-14 text-right font-pixel-display text-[10px]">{m.hp}hp</span>
                  </div>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}