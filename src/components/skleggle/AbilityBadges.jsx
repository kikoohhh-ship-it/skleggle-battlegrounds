import React from "react";
import { heroDef, ultCost, ABILITY_UI } from "@/lib/skleggle";

// Silver dot = the tactical is ready, gold diamond = the ultimate is ready.
// They sit under the character so a ready ability is visible without opening
// the character's card. Availability mirrors the action buttons: tokens
// gathered, not yet spent this turn, and the ability actually has a button.
export default function AbilityBadges({ state, piece }) {
  const def = heroDef(state, piece);
  if (!def) return null;
  const ui = ABILITY_UI[def.id] || {};
  const tactical = ui.t !== "hidden" && piece.tacticalTokens >= def.tactical.cooldown && !piece.tacticalUsed;
  const overcharged = (piece.upgrades || []).includes("overcharged");
  const ultimate =
    ui.u !== "hidden" &&
    !piece.ultimateUsed &&
    (def.ultimate.cap === null ? piece.ultimateTokens >= 1 : piece.ultimateTokens >= ultCost(state, piece) || overcharged);
  if (!tactical && !ultimate) return null;
  return (
    <div className="mt-[1px] flex items-center justify-center gap-[2px]">
      {tactical && (
        <span
          title="Tactical ready"
          style={{
            width: 7,
            height: 7,
            borderRadius: 99,
            background: "radial-gradient(circle at 35% 30%, #FFFFFF, #CBD5E1 55%, #7C8798)",
            border: "1px solid rgba(0,0,0,.55)",
            boxShadow: "0 0 2px rgba(0,0,0,.55)"
          }}
        />
      )}
      {ultimate && (
        <span
          title="Ultimate ready"
          style={{
            width: 7,
            height: 7,
            borderRadius: 1,
            transform: "rotate(45deg)",
            background: "radial-gradient(circle at 35% 30%, #FFFBEB, #FBBF24 55%, #B45309)",
            border: "1px solid rgba(0,0,0,.55)",
            boxShadow: "0 0 3px rgba(251,191,36,.9)"
          }}
        />
      )}
    </div>
  );
}