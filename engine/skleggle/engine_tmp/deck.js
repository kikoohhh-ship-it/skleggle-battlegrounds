// Skleggle Battlegrounds — deck configuration.
// The Editors tab can take cards out of the deck and change the numbers printed
// on a card (how much it heals, how many cards it draws, how much damage it
// deals). Those edits are stored in the DeckOverride entity and merged into the
// deck when a new game is created; the engine reads them through TK.value.

// every adjustable number on a card: key -> label + printed default
export const CARD_VALUES = {
  // how many Zone of Extinction cards the deck holds (0-12)
  zoe: { count: { label: "ZOE cards in the deck", default: 12, min: 0, max: 12 } },
  blessed_poor: { heal: { label: "HP healed", default: 5 } },
  regenerative_medicine: { heal: { label: "HP healed", default: 3 } },
  sacred_promise: { heal: { label: "HP healed", default: 4 } },
  blessed_existence: { heal: { label: "HP healed", default: 5 } },
  zone_of_healing: { heal: { label: "HP healed", default: 4 } },
  march_of_time: { tokens: { label: "Ultimate tokens", default: 2 } },
  bank_heist: { cards: { label: "Cards drawn", default: 3 } },
  slot_machine: { cards: { label: "Cards drawn", default: 3 } },
  pop_up_shop: { cards: { label: "Cards drawn", default: 3 } },
  meteor_shower: {
    damage: { label: "Damage", default: 5 },
    threshold: { label: "Hit on a roll of", default: 2 }
  },
  lightning_strike: { damage: { label: "Damage", default: 7 } },
  gas_leak: { damage: { label: "Damage", default: 5 } },
  dirty_high_roller: { slots: { label: "Extra upgrade slots", default: 1 } },
  naturally_gifted: { range: { label: "Basic attack range", default: 2 } }
};

export function valueDefaults(cardId) {
  const spec = CARD_VALUES[cardId];
  if (!spec) return null;
  const out = {};
  Object.entries(spec).forEach(([k, v]) => {
    out[k] = v.default;
  });
  return out;
}

// { values: {cardId: {key: number}}, excluded: [cardId] } from saved records
export function applyDeckOverrides(overrides) {
  const values = {};
  const excluded = [];
  // the editor's star switch: 1 = starred upgrade, 0 = not starred
  const stars = {};
  (overrides || []).forEach((o) => {
    if (!o || !o.cardId) return;
    if (o.excluded) excluded.push(o.cardId);
    if (o.values && typeof o.values === "object") {
      const clean = {};
      Object.entries(o.values).forEach(([k, v]) => {
        const n = Number(v);
        if (!isFinite(n)) return;
        if (k === "starred") stars[o.cardId] = !!n;
        else clean[k] = n;
      });
      if (Object.keys(clean).length) values[o.cardId] = clean;
    }
  });
  // the Zone of Extinction count saved in the editor, clamped to the deck's range
  const zoeRaw = values.zoe && typeof values.zoe.count === "number" ? values.zoe.count : null;
  const zoeCount = zoeRaw === null ? null : Math.max(0, Math.min(12, zoeRaw));
  return { values, excluded, stars, zoeCount };
}

// the number a card uses, falling back to its printed value
export function cardValue(state, cardId, key) {
  const spec = CARD_VALUES[cardId];
  const fallback = spec && spec[key] ? spec[key].default : 0;
  const over = state && state.cardValues && state.cardValues[cardId];
  if (over && typeof over[key] === "number") return over[key];
  return fallback;
}

// the editable view of the whole deck for the editor
export function deckEditorView(catalog, overrideList) {
  const byCard = {};
  (overrideList || []).forEach((o) => {
    if (o && o.cardId) byCard[o.cardId] = o;
  });
  return Object.values(catalog).map((c) => {
    const spec = CARD_VALUES[c.id] || {};
    const saved = (byCard[c.id] && byCard[c.id].values) || {};
    const values = {};
    Object.entries(spec).forEach(([k, v]) => {
      values[k] = {
        label: v.label,
        default: v.default,
        value: typeof saved[k] === "number" ? saved[k] : v.default,
        min: v.min,
        max: v.max
      };
    });
    return {
      id: c.id,
      name: c.name,
      type: c.type,
      text: c.text,
      starred: typeof saved.starred === "number" ? !!saved.starred : !!c.starred,
      included: !(byCard[c.id] && byCard[c.id].excluded),
      values,
      customised: !!byCard[c.id]
    };
  });
}