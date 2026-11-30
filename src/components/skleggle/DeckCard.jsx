import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Save, RotateCcw, Star } from "lucide-react";

const TYPE_STYLE = {
  event: "bg-[#3C5885] text-white",
  upgrade: "bg-[#7B4E8C] text-white",
  item: "bg-[#B45309] text-white"
};

// One card in the deck editor: whether it is in the deck and the numbers printed on it.
export default function DeckCard({ card, dirty, busy, onToggle, onValue, onStar, onSave, onReset }) {
  const values = Object.entries(card.values || {});
  return (
    <div className={"rounded-xl border-2 overflow-hidden bg-[#E8E3D3] " + (card.included ? "border-[#7D684A]" : "border-dashed border-[#7D684A]/50 opacity-70")}>
      <div className="flex items-center gap-2 px-2 py-1.5 bg-[hsl(var(--theme-border-background-2))]">
        <span className={"text-[9px] font-black uppercase tracking-wide px-1.5 py-0.5 rounded " + (TYPE_STYLE[card.type] || "bg-black text-white")}>
          {card.type}
        </span>
        <span className="font-serif font-black text-black text-sm truncate flex-1">{card.name}</span>
        {card.starred && <Star className="w-3 h-3 text-[hsl(var(--theme-primary-text-1))] fill-current" />}
        {dirty && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[hsl(var(--theme-destructive-background-1))] text-white">unsaved</span>}
      </div>

      <div className="p-2 space-y-2">
        <p className="text-[11px] text-black/80 leading-snug">{card.text}</p>

        <label className="flex items-center gap-2 text-[11px] font-bold text-black/80 cursor-pointer">
          <input type="checkbox" checked={card.included} onChange={(e) => onToggle(e.target.checked)} className="w-4 h-4 accent-[#8B4513]" />
          {card.included ? "In the deck" : "Removed from the deck"}
        </label>

        {card.type === "upgrade" && (
          <button
            type="button"
            onClick={() => onStar(!card.starred)}
            className={
              "flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded border transition-colors " +
              (card.starred
                ? "bg-[#8B4513] text-white border-[#8B4513]"
                : "bg-white text-black/70 border-[#7D684A] hover:border-[#8B4513]")
            }
            title="Starred upgrades are the ones Troll Tax, Blood Bounty and Cheat Code look for"
          >
            <Star className={"w-3 h-3 " + (card.starred ? "fill-current" : "")} />
            {card.starred ? "Starred upgrade" : "Not starred"}
          </button>
        )}

        {values.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {values.map(([key, v]) => (
              <label key={key} className="flex items-center gap-1 text-[10px] font-bold text-black/70">
                {v.label}
                <Input
                  type="number"
                  min={v.min}
                  max={v.max}
                  value={v.value}
                  onChange={(e) => onValue(key, e.target.value === "" ? "" : Number(e.target.value))}
                  className="h-7 w-16 px-1 text-xs bg-white"
                />
              </label>
            ))}
          </div>
        )}

        <div className="flex gap-1.5">
          <Button size="sm" className="h-7 text-xs gap-1 flex-1" disabled={!dirty || busy} onClick={onSave}>
            <Save className="w-3 h-3" /> Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            disabled={!card.customised || busy}
            onClick={onReset}
            title="Restore the printed card and put it back in the deck"
          >
            <RotateCcw className="w-3 h-3" /> Default
          </Button>
        </div>
      </div>
    </div>
  );
}