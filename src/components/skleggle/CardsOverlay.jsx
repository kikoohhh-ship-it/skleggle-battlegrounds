import React from "react";
import { Layers } from "lucide-react";
import SideOverlay from "@/components/skleggle/SideOverlay";

// Every card in play: what each hero is carrying, plus the discard pile.
export default function CardsOverlay({ state, onClose }) {
  const deck = state.deck || [];
  const discard = state.discard || [];
  const card = (id) => state.catalog.cards[id] || { name: id, text: "" };
  const heroes = Object.values(state.heroes).filter((h) => h.alive);
  return (
    <SideOverlay title="Cards" side="left" icon={Layers} onClose={onClose}>
      <div className="space-y-2">
        <div className="flex gap-2 text-[11px] font-bold">
          <span className="rounded bg-[hsl(var(--theme-border-background-1))] px-2 py-1 text-white">Deck: {deck.length}</span>
          <span className="rounded bg-[hsl(var(--theme-secondary-background-2))] px-2 py-1 text-white">Discard: {discard.length}</span>
        </div>

        <div className="text-[10px] font-black uppercase tracking-wide text-[hsl(var(--theme-border-text-1))]">Cards in play</div>
        <div className="space-y-1">
          {heroes.map((h) => {
            const held = [...(h.upgrades || []), ...(h.items || [])];
            if (!held.length) return null;
            const team = state.players.find((p) => p.id === h.playerId);
            return (
              <div key={h.id} className="rounded border border-[#7D684A]/40 bg-white/70 px-1.5 py-1">
                <div className="flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full" style={{ background: team ? team.color : "#666" }} />
                  <span className="font-serif text-[11px] font-bold text-black">{h.name}</span>
                </div>
                <ul className="mt-0.5 space-y-0.5">
                  {held.map((cid, i) => (
                    <li key={cid + i} className="text-[10px] text-black/75">
                      <b>{card(cid).name}</b>
                      {card(cid).text ? ` — ${card(cid).text}` : ""}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          {heroes.every((h) => !(h.upgrades || []).length && !(h.items || []).length) && (
            <div className="text-[11px] italic text-[hsl(var(--theme-border-text-1))]">Nobody is carrying a card yet.</div>
          )}
        </div>

        <div className="text-[10px] font-black uppercase tracking-wide text-[hsl(var(--theme-border-text-1))]">Discard pile</div>
        {discard.length === 0 ? (
          <div className="text-[11px] italic text-[hsl(var(--theme-border-text-1))]">Nothing discarded yet.</div>
        ) : (
          <ul className="space-y-1">
            {discard
              .slice()
              .reverse()
              .map((id, i) => (
                <li key={id + i} className="rounded border border-[#7D684A]/40 bg-white/70 px-1.5 py-1">
                  <div className="font-serif text-[11px] font-bold text-black">{card(id).name}</div>
                  <div className="text-[10px] text-black/70">{card(id).text}</div>
                </li>
              ))}
          </ul>
        )}
      </div>
    </SideOverlay>
  );
}