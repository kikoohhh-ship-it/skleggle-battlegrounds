import React from "react";
import { Button } from "@/components/ui/button";
import CardFace from "@/components/skleggle/CardFace";

// A drawn card laid on the table. Sits above every other overlay so the drawer
// always sees the card before answering whatever it asked.
export default function CardReveal({ card, remaining, onClose }) {
  if (!card) return null;
  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-3 bg-black/75 p-4 backdrop-blur-sm">
      <div className="text-center">
        <div className="text-[10px] font-black uppercase tracking-[.35em] text-[#DAA520]">
          {card.playerName ? `${card.playerName} draws` : "Card drawn"}
        </div>
        <div className="font-serif text-lg font-black text-[#FDF6E3]">Select a card to resolve</div>
      </div>
      <CardFace title={card.name} type={card.cardType} text={card.text} subtitle={card.context} />
      <Button onClick={onClose} className="bg-[#8B4513] hover:bg-[#7a3c10]">
        {remaining > 0 ? `Next card (${remaining})` : "Continue"}
      </Button>
    </div>
  );
}