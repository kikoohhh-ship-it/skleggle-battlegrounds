import React from "react";
import { Button } from "@/components/ui/button";
import SpriteImage from "@/components/skleggle/SpriteImage";

// Several characters can share one square — this asks which of them the attack,
// tactical or ultimate lands on, instead of quietly picking the first.
export default function TargetPicker({ square, targets, busy, onPick, onCancel }) {
  return (
    <div className="fixed inset-0 z-[55] flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-xl border-4 border-[hsl(var(--theme-border-border-2))] bg-[hsl(var(--theme-card-background-2))] p-4 shadow-2xl">
        <div>
          <h3 className="font-serif text-lg font-black text-black">Choose a target</h3>
          <p className="text-xs text-black/70">
            {targets.length} characters are sharing the square ({square.x}, {square.y}). Who do you target?
          </p>
        </div>
        <div className="space-y-2">
          {targets.map((t) => (
            <Button
              key={t.kind + t.id}
              disabled={busy}
              onClick={() => onPick(t)}
              className="h-auto w-full justify-start gap-3 border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-card-background-3))] px-3 py-2 text-left text-black hover:bg-[hsl(var(--theme-muted-background-6))]"
              variant="secondary"
            >
              {t.art && <SpriteImage src={t.art} alt={t.name} className="h-9 w-9 shrink-0 object-contain" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate font-serif text-sm font-bold">{t.name}</span>
                <span className="block text-[11px] font-semibold text-black/60">
                  {t.kind === "summon" ? "Summon" : "Hero"} · {t.hp} HP
                </span>
              </span>
            </Button>
          ))}
        </div>
        <Button size="sm" variant="outline" disabled={busy} onClick={onCancel} className="w-full">
          Cancel
        </Button>
      </div>
    </div>
  );
}