import React from "react";
import { Crown } from "lucide-react";
import CharacterStatRow from "@/components/skleggle/CharacterStatRow";
import { heroArt, isSprite } from "@/lib/skleggle";

const EMPTY = { dmgDealt: 0, kills: 0, dmgTaken: 0, healing: 0, tactical: 0, ultimate: 0, items: {} };

// One team's block of the end-of-game breakdown.
export default function TeamStatsSection({ state, player }) {
  const cards = (state.catalog && state.catalog.cards) || {};
  const heroes = Object.values(state.heroes)
    .filter((h) => h.playerId === player.id)
    .sort((a, b) => a.name.localeCompare(b.name));
  const won = state.winner === player.id;

  return (
    <section className="rounded-xl border border-border bg-card p-3">
      <header className="mb-2 flex items-center gap-2">
        <span className="h-3.5 w-3.5 rounded-full ring-2 ring-black/10" style={{ background: player.color }} />
        <h3 className="font-serif text-base font-black text-foreground">{player.name}</h3>
        {won && (
          <span className="flex items-center gap-1 rounded-full bg-yellow-500/20 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-yellow-700">
            <Crown className="h-3 w-3" /> Winner
          </span>
        )}
        {!won && player.eliminated && (
          <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
            Eliminated
          </span>
        )}
      </header>
      {heroes.length ? (
        <div className="space-y-1.5">
          {heroes.map((hero) => {
            const def = state.catalog.heroes.find((d) => d.id === hero.defId);
            return (
              <CharacterStatRow
                key={hero.id}
                hero={hero}
                art={heroArt(def)}
                sprite={isSprite(def)}
                stats={state.stats?.[hero.id] || EMPTY}
                cards={cards}
              />
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">No characters were drafted by this team.</p>
      )}
    </section>
  );
}