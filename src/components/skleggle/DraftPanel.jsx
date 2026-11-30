import React from "react";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Heart, Footprints, Crosshair, Swords, Shield, Clock, Dices } from "lucide-react";
import { Image } from "@/components/ui/image";
import { initials, heroArt, isSprite } from "@/lib/skleggle";

// The draft pool: all hero cards. Clicking drafts for the current drafter
// (the engine rejects picks out of turn).
export default function DraftPanel({ state, busy, onPick }) {
  const { toast } = useToast();
  const currentId = state.draft.order ? state.draft.order[state.draft.pickNo] : null;
  const current = currentId ? state.players.find((p) => p.id === currentId) : null;
  const pool = state.draft.pool;
  const randomPick = () => {
    if (!pool.length || busy) return;
    onPick(pool[Math.floor(Math.random() * pool.length)]);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2 flex-wrap text-sm">
        <span className="font-bold">Draft pick {state.draft.pickNo + 1} of {state.draft.order ? state.draft.order.length : 27}:</span>
        {current ? (
          <span className="font-bold px-2 py-0.5 rounded-full text-white" style={{ background: current.color }}>
            {current.name}
          </span>
        ) : (
          <span className="text-muted-foreground">roll to decide who drafts first</span>
        )}
        <span className="text-xs text-muted-foreground">(serpentine order)</span>
        <Button size="sm" variant="outline" className="ml-auto h-7 text-xs gap-1" disabled={!current || !pool.length || busy} onClick={randomPick}>
          <Dices className="w-3 h-3" /> Random pick
        </Button>
      </div>
      <div className="flex gap-1 flex-wrap">
        {state.draft.order &&
          state.draft.order.map((pid, i) => {
            const pl = state.players.find((p) => p.id === pid);
            return (
              <div
                key={i}
                className="w-4 h-4 rounded-full border"
                style={{
                  background: pl.color,
                  opacity: i < state.draft.pickNo ? 0.9 : i === state.draft.pickNo ? 1 : 0.3,
                  outline: i === state.draft.pickNo ? "2px solid #000" : "none"
                }}
                title={pl.name}
              />
            );
          })}
      </div>
      {state.draft.rolls && (
        <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
          <span className="font-bold flex items-center gap-1">
            <Dices className="w-3 h-3" /> Dice-off:
          </span>
          {state.draft.rolls.map((r) => {
            const pl = state.players.find((p) => p.id === r.playerId);
            const first = state.draft.firstPlayerId === r.playerId;
            return (
              <span
                key={r.playerId}
                className={
                  "px-1.5 py-0.5 rounded border flex items-center gap-1 " +
                  (first ? "border-[#8B4513] bg-[#F5E6C8] font-bold" : "opacity-70")
                }
              >
                <span className="w-2 h-2 rounded-full" style={{ background: pl ? pl.color : "#666" }} />
                {r.name}: {r.rolls.join(" → ")}
                {first ? " ★" : ""}
              </span>
            );
          })}
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-3 gap-2">
        {state.catalog.heroes.map((def) => {
          const inPool = pool.includes(def.id);
          // a drafted hero is gone for everyone else
          const clickable = inPool && !busy;
          return (
            <button
              key={def.id}
              disabled={!clickable}
              onClick={() => onPick(def.id)}
              className={"group relative text-left rounded-lg overflow-hidden border-2 " + (clickable ? "border-[#7D684A] hover:border-[#3C5885]" : "border-[#7D684A]/30 opacity-40 cursor-not-allowed")}
              style={{ background: "hsl(var(--theme-border-background-2))" }}
            >
              <div className="relative bg-[hsl(var(--theme-card-background-2))] m-0.5 rounded border border-[#7D684A]/50 overflow-hidden">
                {/* sprite only */}
                <div className="h-44 flex items-center justify-center p-1 pb-4">
                  {heroArt(def) ? (
                    <Image
                      src={heroArt(def)}
                      alt={def.name}
                      fittingType={isSprite(def) ? "fit" : "fill"}
                      className={isSprite(def) ? "w-full h-full" : "w-full h-full object-cover object-top"}
                      style={isSprite(def) ? { imageRendering: "pixelated" } : undefined}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[color-mix(in_srgb,hsl(var(--theme-muted-background-4))_100%,transparent)] to-[color-mix(in_srgb,hsl(var(--theme-muted-background-7))_100%,transparent)]">
                      <span className="font-serif font-black text-xl text-white/90 drop-shadow">{initials(def.name)}</span>
                    </div>
                  )}
                </div>
                <div className="absolute bottom-0 inset-x-0 bg-[#8B4513]/85 text-white font-serif font-black text-[11px] text-center leading-4 truncate px-1">
                  {def.name}
                </div>

                {/* descriptions revealed on hover */}
                <div className="absolute inset-0 hidden group-hover:flex flex-col bg-[hsl(var(--theme-card-background-2))] p-1.5 overflow-y-auto">
                  <div className="font-serif font-black text-black text-xs flex justify-between items-baseline">
                    <span className="truncate">{def.name}</span>
                    {!inPool && <span className="text-[9px] text-[hsl(var(--theme-accent-text-3))] shrink-0">drafted</span>}
                  </div>
                  <div className="flex flex-wrap gap-1 pt-1">
                    {[
                      [Heart, def.hp + "hp"],
                      [Footprints, "M" + def.movement],
                      [Crosshair, "R" + def.range],
                      [Swords, def.baDamage.type === "fixed" ? "BA" + def.baDamage.value : def.baDamage.type === "dice" ? "BA" + (def.baDamage.count || 1) + "d" + (def.baDamage.mult || 1) : ""],
                      [Shield, "A" + (def.armor || 0)],
                      [Clock, "T" + def.tactical.cooldown + "/U" + def.ultimate.cooldown]
                    ].map(([Icon, label], i) => (
                      <span key={i} className="flex items-center gap-0.5 bg-[hsl(var(--theme-muted-background-4))] rounded px-1 text-[10px] font-bold text-black border border-[hsl(var(--theme-muted-border-1))]">
                        <Icon className="w-2.5 h-2.5" />
                        {label}
                      </span>
                    ))}
                  </div>
                  <div className="pt-1 text-[9px] leading-tight text-black/80">
                    <b className="text-[hsl(var(--theme-secondary-text-1))]">(P)</b> {def.passive.text}
                    <br />
                    <b className="text-[hsl(var(--theme-accent-text-3))]">(T)</b> {def.tactical.text}
                    <br />
                    <b className="text-[hsl(var(--theme-secondary-text-1))]">(U)</b> {def.ultimate.text}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}