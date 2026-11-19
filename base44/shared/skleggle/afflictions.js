// Skleggle Battlegrounds — negative affliction rules.
// A character immune to negative afflictions (Monk Clazo's Zen Mindset, or a
// team still holding Prayer to the Gods) shrugs off every hostile part of the
// abilities and cards listed here: damage, statuses and forced movement alike.

// hero id → which of its abilities count as negative afflictions
export const AFFLICT_ABILITIES = {
  ian: ["ultimate"],
  crazy_eyes: ["tactical"],
  the_inspector: ["ultimate"],
  apollo: ["ultimate"],
  oakley: ["ultimate"],
  hex: ["ultimate"],
  ambrosia: ["tactical", "ultimate"],
  lord_of_extinction: ["tactical"]
};

// cards and items whose effects count as negative afflictions
export const AFFLICT_CARDS = [
  "poop_your_pants",
  "stun_gun",
  "gotta_tinkle",
  "meteor_shower",
  "lightning_strike",
  "gas_leak",
  "thunderstorm",
  "better_luck_next_time"
];

// every negative affliction a character can be carrying
const NEG_KINDS = ["stun", "curse", "abilityLock", "banBA", "cursedGround", "baHalf", "focus", "zoneLock", "vuln", "moveMult"];

export function isNegativeEffect(eff) {
  if (!NEG_KINDS.includes(eff.kind)) return false;
  // a movement bonus (frenzy, energy bar) is not an affliction
  if (eff.kind === "moveMult") return (eff.value != null ? eff.value : 1) < 1;
  return true;
}

export function abilityIsAffliction(defId, kind) {
  const list = AFFLICT_ABILITIES[defId];
  return !!list && list.includes(kind);
}

export function afflictionImmune(piece) {
  if (!piece || piece.kind !== "hero") return false;
  if (piece.defId === "monk_clazo") return true;
  return !!(piece.flags && piece.flags.afflictionImmune);
}

// The affliction being resolved right now, so the damage and forced movement it
// causes can be refused. Only the listed abilities and cards set it.
let AFFLICT = null;

export function currentAffliction() {
  return AFFLICT;
}

export function withAfflictionIf(label, fn) {
  if (!label) return fn();
  const prev = AFFLICT;
  AFFLICT = label;
  try {
    return fn();
  } finally {
    AFFLICT = prev;
  }
}

// true when a hostile effect must be skipped: an immune character, or a team
// still holding Prayer to the Gods' one-shot negation
export function afflictionShielded(s, piece, label, log) {
  if (!piece || piece.kind !== "hero") return false;
  if (afflictionImmune(piece)) {
    log(s, `${piece.name} is immune to negative afflictions — ${label} has no effect.`);
    return true;
  }
  if (piece.playerId && s.negateAffliction && s.negateAffliction[piece.playerId]) {
    s.negateAffliction[piece.playerId] = false;
    log(s, `The gods shield ${piece.name} — ${label} is negated.`);
    return true;
  }
  return false;
}