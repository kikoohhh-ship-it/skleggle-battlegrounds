import React from "react";
import { Image } from "@/components/ui/image";

// Who takes a freshly drawn upgrade or item. Every hero on the drawer's team is
// listed with every card they already hold, described in full, so the choice is
// made with the whole team's loadout in front of you.
export default function AssignPanel({ heroes, busy, onChoose, isItem }) {
  return (
    <div className="w-full max-w-4xl rounded-2xl border border-[#DAA520]/40 bg-[#0B1230]/95 p-3 shadow-2xl">
      <div className="mb-2 text-center text-[10px] font-black uppercase tracking-[.3em] text-[hsl(var(--theme-border-text-1))]">
        {isItem ? "Choose who takes the item" : "Choose who takes the upgrade"}
      </div>
      <div className="grid max-h-[42vh] gap-2 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3">
        {heroes.map((h) => (
          <div key={h.id} className="flex flex-col gap-1.5">
            <button
              disabled={busy || !h.canTake}
              onClick={() => onChoose(h.id)}
              className="flex flex-1 flex-col gap-1.5 rounded-xl border-2 border-[#DAA520]/60 bg-[hsl(var(--theme-background-background-1))] p-2 text-left transition-colors hover:border-[hsl(var(--theme-accent-border-1))] hover:bg-[hsl(var(--theme-secondary-background-1))] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-[#DAA520]/60 disabled:hover:bg-[hsl(var(--theme-background-background-1))]"
            >
              <div className="flex items-center gap-2">
                {h.art && (
                  <Image
                    src={h.art}
                    alt={h.name}
                    fittingType="fit"
                    className="h-9 w-9 shrink-0"
                    style={{ imageRendering: "pixelated" }}
                  />
                )}
                <div className="min-w-0">
                  <div className="truncate font-serif text-[13px] font-black text-[hsl(var(--theme-foreground-text-1))]">{h.name}</div>
                  <div className="text-[10px] font-bold text-[hsl(var(--theme-border-text-1))]">
                    {h.canTake ? `${h.count}/${h.slots} ${isItem ? "items" : "upgrades"}` : "No room"}
                  </div>
                  {/* how hurt they are matters when handing out an upgrade */}
                  <div className="mt-0.5 flex items-center gap-1">
                    <div className="h-1.5 w-14 overflow-hidden rounded-full bg-black/45">
                      <div
                        className="h-full rounded-full bg-emerald-500"
                        style={{ width: `${Math.max(0, Math.min(100, (h.hp / Math.max(1, h.maxHp)) * 100))}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-black text-emerald-300">
                      {h.hp}/{h.maxHp}
                    </span>
                  </div>
                </div>
              </div>
              <ul className="space-y-1 text-[10px] leading-snug text-[#F3ECD9]/90">
                {h.cards.length === 0 && <li className="italic text-[#F3ECD9]/50">Nothing equipped yet.</li>}
                {h.cards.map((c) => (
                  <li key={c.id}>
                    <span className="font-bold text-[hsl(var(--theme-accent-text-2))]">{c.name}</span>
                    {c.text ? ` — ${c.text}` : ""}
                  </li>
                ))}
              </ul>
            </button>
            {h.teamKey && (
              <button
                disabled={busy}
                onClick={() => onChoose(h.teamKey)}
                className="rounded-xl border-2 border-[hsl(var(--theme-border-border-1))] bg-[#DAA520]/15 px-2 py-1.5 text-left text-[10px] font-black leading-snug text-[hsl(var(--theme-accent-text-1))] transition-colors hover:bg-[#DAA520]/30 disabled:cursor-not-allowed disabled:opacity-45"
              >
                {h.teamLabel || "Apply to the whole team"}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}