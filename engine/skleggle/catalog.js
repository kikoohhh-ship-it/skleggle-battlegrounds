// Skleggle Battlegrounds — the character and card catalog.
//
// The catalog is the same for every game apart from the roster and deck
// editor's saved tweaks. A saved game keeps only those tweaks (catalogSource)
// and rebuilds the catalog when it is loaded, so a game record stays well
// under the database's size cap.

import { PLAYABLE_HEROES } from "./heroes.js";
import { CARD_CATALOG } from "./cards.js";
import { applyOverrides } from "./roster.js";
import { applyDeckOverrides } from "./deck.js";

export function buildCatalog(heroOverrides, deckOverrides) {
  // the roster editor's saved values apply to every new game; the draft is
  // always shown in alphabetical order
  const heroes = applyOverrides(PLAYABLE_HEROES, heroOverrides);
  heroes.sort((a, b) => a.name.localeCompare(b.name));
  // the deck editor's changes: cards taken out of the deck and edited numbers
  const deckCfg = applyDeckOverrides(deckOverrides);
  // the deck editor can star or un-star any upgrade: the game reads that live
  const cards = { ...CARD_CATALOG };
  Object.entries(deckCfg.stars || {}).forEach(([id, starred]) => {
    if (cards[id]) cards[id] = { ...cards[id], starred: !!starred };
  });
  return { heroes, cards, deckCfg };
}

// only the fields the catalog is rebuilt from
export function compactCatalogSource(heroOverrides, deckOverrides) {
  return {
    heroOverrides: (heroOverrides || [])
      .filter((o) => o && o.heroId)
      .map((o) => ({
        heroId: o.heroId,
        hp: o.hp,
        movement: o.movement,
        range: o.range,
        baType: o.baType,
        baValue: o.baValue,
        baCount: o.baCount,
        baMult: o.baMult,
        passiveName: o.passiveName,
        tacticalName: o.tacticalName,
        ultimateName: o.ultimateName
      })),
    deckOverrides: (deckOverrides || [])
      .filter((o) => o && o.cardId)
      .map((o) => ({ cardId: o.cardId, excluded: !!o.excluded, values: o.values || null }))
  };
}

// games saved before catalogSource existed already carry their catalog: read
// the tweaks back out of it so it can be rebuilt the same way
function catalogSourceFrom(catalog) {
  const baseById = {};
  PLAYABLE_HEROES.forEach((h) => {
    baseById[h.id] = h;
  });
  const heroOverrides = [];
  ((catalog && catalog.heroes) || []).forEach((h) => {
    const b = baseById[h.id];
    if (!b) return;
    const o = { heroId: h.id };
    let changed = false;
    if (h.hp !== b.hp) { o.hp = h.hp; changed = true; }
    if (h.movement !== b.movement) { o.movement = h.movement; changed = true; }
    if (h.range !== b.range) { o.range = h.range; changed = true; }
    const hb = h.baDamage || {};
    const bb = b.baDamage || {};
    if (JSON.stringify(hb) !== JSON.stringify(bb)) {
      if (hb.type === "dice") { o.baType = "dice"; o.baCount = hb.count; o.baMult = hb.mult; changed = true; }
      else if (hb.type === "fixed") { o.baType = "fixed"; o.baValue = hb.value; changed = true; }
    }
    if (h.passive && b.passive && h.passive.name !== b.passive.name) { o.passiveName = h.passive.name; changed = true; }
    if (h.tactical && b.tactical && h.tactical.name !== b.tactical.name) { o.tacticalName = h.tactical.name; changed = true; }
    if (h.ultimate && b.ultimate && h.ultimate.name !== b.ultimate.name) { o.ultimateName = h.ultimate.name; changed = true; }
    if (changed) heroOverrides.push(o);
  });
  const deckOverrides = [];
  const cards = (catalog && catalog.cards) || {};
  Object.keys(cards).forEach((id) => {
    const base = CARD_CATALOG[id];
    if (!base) return;
    if (!!cards[id].starred !== !!base.starred) deckOverrides.push({ cardId: id, excluded: false, values: { starred: cards[id].starred ? 1 : 0 } });
  });
  return { heroOverrides, deckOverrides };
}

// rebuilds the catalog of a game saved without one (and remembers the tweaks
// of a game saved before catalogSource existed)
export function hydrateCatalog(state) {
  if (!state) return state;
  if (!state.catalog) {
    const src = state.catalogSource || {};
    if (!state.catalogSource) state.catalogSource = compactCatalogSource(src.heroOverrides, src.deckOverrides);
    const { heroes, cards } = buildCatalog(src.heroOverrides || [], src.deckOverrides || []);
    state.catalog = { heroes, cards };
  } else if (!state.catalogSource) {
    state.catalogSource = catalogSourceFrom(state.catalog);
  }
  return state;
}