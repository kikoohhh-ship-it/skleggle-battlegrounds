import React from "react";
import { Button } from "@/components/ui/button";
import CardFace from "@/components/skleggle/CardFace";
import AssignPanel from "@/components/skleggle/AssignPanel";

// A drawn card laid on the table. Sits above every other overlay so the drawer
// always sees the card before answering whatever it asked. An upgrade or item
// is handed to a character right here — no second screen to click through.
export default function CardReveal({ card, remaining, onClose, assign }) {
  if (!card) return null;
  const discard = assign ? assign.options.find((o) => o.key === "discard") : null;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-black/75 p-4 backdrop-blur-sm">
      <div className="text-center">
        <div className="text-[10px] font-black uppercase tracking-[.35em] text-[hsl(var(--theme-border-text-1))]">
          {card.playerName ? `${card.playerName} draws` : "Card drawn"}
        </div>
        <div className="font-serif text-lg font-black text-[hsl(var(--theme-foreground-text-1))]">
          {assign ? "Select who takes it" : "Card drawn"}
        </div>
      </div>
      <CardFace title={card.name} type={card.cardType} text={card.text} subtitle={card.context} />
      {assign && assign.heroes && (
        <AssignPanel
          heroes={assign.heroes}
          busy={assign.busy}
          onChoose={assign.onChoose}
          isItem={assign.isItem}
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {assign && discard && (
          <Button
            variant="outline"
            disabled={assign.busy}
            onClick={() => assign.onChoose(discard.key)}
            className="border-[#FDF6E3]/60 bg-transparent text-[hsl(var(--theme-foreground-text-1))] hover:bg-white/10 hover:text-[hsl(var(--theme-foreground-text-1))]"
          >
            {discard.label}
          </Button>
        )}
        {!assign && (
          <Button onClick={onClose} className="bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-accent-foreground-background-1))]">
            {remaining > 0 ? `Next card (${remaining})` : "Continue"}
          </Button>
        )}
      </div>
    </div>
  );
}