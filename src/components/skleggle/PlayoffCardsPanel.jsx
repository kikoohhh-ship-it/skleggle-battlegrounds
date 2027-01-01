import React from "react";
import { Button } from "@/components/ui/button";
import { Star, Check, Trash2 } from "lucide-react";
import { MED_BTN, MED_BTN_ON } from "@/lib/medieval";

// Playoff starting cards: every player is dealt their cards at random after the
// draft and picks which of their drafted heroes takes each one before placement.
export default function PlayoffCardsPanel({ state, mySeat, busy, onAssign }) {
  const po = state.playoff || {};
  const dealt = po.dealt || {};
  const assigned = po.assigned || {};
  const players = state.players || [];
  const me = players.find((p) => p.id === mySeat) || null;
  const myCards = (me && dealt[me.id]) || [];
  const myDone = (me && assigned[me.id]) || [];

  const progress = (pid) => {
    const list = dealt[pid] || [];
    const done = assigned[pid] || [];
    return { total: list.length, done: list.filter((v) => v != null).length };
  };

  return (
    <div className="space-y-3 text-[#332820]">
      <div className="flex items-center gap-2 flex-wrap">
        <Star className="w-4 h-4 text-[#8B4513]" />
        <h2 className="font-pixel-display text-sm font-bold uppercase tracking-wide text-[#6B3F17]">
          Playoff starting cards
        </h2>
      </div>

      <div className="text-xs text-[#6B5540]">
        Order:{" "}
        {players.map((p, i) => (
          <span key={p.id}>
            {i > 0 && " → "}
            <b>{p.name}</b>
          </span>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5">
        {players.map((p) => {
          const pr = progress(p.id);
          return (
            <span
              key={p.id}
              className={
                "flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-bold " +
                (pr.total === 0 || pr.done >= pr.total ? "border-[#8B4513] bg-[#E8D9B5]" : "border-[#C9B385] bg-[#F5E6C8]")
              }
            >
              <span className="w-2.5 h-2.5 rounded-full border border-black/30" style={{ background: p.color }} />
              {p.name}: {pr.total === 0 ? "none" : `${pr.done}/${pr.total}`}
            </span>
          );
        })}
      </div>

      {!me ? (
        <p className="text-sm text-[#6B5540]">Waiting for the other players to give out their starting cards…</p>
      ) : myCards.length === 0 ? (
        <p className="text-sm text-[#6B5540]">You have no starting cards. Waiting for the other players…</p>
      ) : (
        <div className="space-y-2">
          <p className="text-xs text-[#6B5540]">
            {me.name}: pick the hero that takes each card, or send it to the discard pile.
          </p>
          {myCards.map((cardId, i) => {
            const def = (state.catalog.cards || {})[cardId] || {};
            const isItem = def.type === "item";
            const done = myDone[i];
            const target = done && done !== "discard" ? state.heroes[done] : null;
            const heroes = Object.values(state.heroes).filter((h) => h.alive && h.playerId === me.id);
            return (
              <div key={i} className="rounded border-2 border-[#C9B385] bg-[#F5E6C8] p-2 space-y-1.5">
                <div className="flex items-baseline gap-2">
                  <span className="font-serif font-black text-sm">
                    {def.name || cardId}
                    {def.starred ? " ★" : ""}
                  </span>
                  <span className="text-[10px] uppercase tracking-wide text-[#6B5540]">{isItem ? "Item" : "Upgrade"}</span>
                </div>
                <div className="text-[11px] leading-tight text-[#4A3A28]">{def.text}</div>
                {done ? (
                  <div className="flex items-center gap-1 text-xs font-bold text-[#2F6B3A]">
                    <Check className="w-3.5 h-3.5" />
                    {done === "discard" ? "Sent to the discard pile" : `Equipped by ${target ? target.name : "hero"}`}
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {heroes.map((h) => {
                      const held = isItem ? (h.items || []).length : (h.upgrades || []).length;
                      const slots = isItem ? 1 : 3 + (((h.flags || {}).extraSlots) || 0) + ((h.upgrades || []).includes("greed") ? 2 : 0);
                      const full = held >= slots;
                      return (
                        <Button
                          key={h.id}
                          size="sm"
                          variant="outline"
                          disabled={busy || full}
                          className={`${MED_BTN} ${full ? "opacity-40" : ""}`}
                          onClick={() => onAssign(i, h.id)}
                        >
                          {h.name} ({held}/{slots})
                        </Button>
                      );
                    })}
                    <Button size="sm" variant="outline" disabled={busy} className={MED_BTN} onClick={() => onAssign(i, null)}>
                      <Trash2 className="w-3.5 h-3.5" /> Discard
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}