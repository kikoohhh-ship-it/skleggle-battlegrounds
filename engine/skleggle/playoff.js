// Skleggle Battlegrounds — playoff setup.
// In a playoff game the host fixes the draft order and how many starting cards
// each player receives (starred upgrades, regular upgrades and items). After
// the draft every player is dealt those cards at random and picks which of
// their heroes takes each one before anyone places a hero on the board. The
// first player in the host's order also takes the first turn.

import { isStarred, giveUpgrade, freeSlot, MAX_ITEMS, cardName } from "./upgrades.js";
import { log } from "./util.js";

export const PLAYOFF_CARD_KINDS = [
  { key: "starred", label: "Starred upgrades" },
  { key: "upgrade", label: "Upgrades" },
  { key: "item", label: "Items" }
];
export const PLAYOFF_MAX_CARDS = 5;

export function emptyPlayoff(enabled) {
  return { enabled: !!enabled, order: null, cards: {} };
}

// checks the host's playoff setup; returns { error } or the cleaned setup
export function validatePlayoff(s, order, cards) {
  const ids = (s.players || []).map((p) => p.id);
  if (
    !Array.isArray(order) ||
    order.length !== ids.length ||
    new Set(order).size !== ids.length ||
    order.some((id) => !ids.includes(id))
  ) {
    return { error: `Give every player a different draft position (1 to ${ids.length}).` };
  }
  const clean = {};
  for (const id of ids) {
    const row = (cards && cards[id]) || {};
    const out = {};
    for (const { key } of PLAYOFF_CARD_KINDS) {
      const n = Number(row[key] == null ? 0 : row[key]);
      if (!Number.isInteger(n) || n < 0 || n > PLAYOFF_MAX_CARDS) {
        return { error: `Starting cards must be whole numbers from 0 to ${PLAYOFF_MAX_CARDS}.` };
      }
      out[key] = n;
    }
    clean[id] = out;
  }
  return { order: order.slice(), cards: clean };
}

function serpentine(count, players) {
  const order = [];
  for (let r = 0; r < count; r++) {
    const seq = [];
    for (let i = 0; i < players; i++) seq.push(i);
    if (r % 2 === 1) seq.reverse();
    order.push(...seq);
  }
  return order;
}

// locks the playoff setup in when the host starts the game: the seats are put
// in the host's order, so the draft and the turn rotation both follow it
export function applyPlayoffStart(s, order, cards) {
  if (!s.playoff || !s.playoff.enabled) return null;
  const checked = validatePlayoff(s, order, cards);
  if (checked.error) return checked.error;
  const rotated = checked.order.map((id) => s.players.find((p) => p.id === id));
  rotated.forEach((p, i) => {
    p.index = i;
  });
  s.players = rotated;
  s.playoff.order = checked.order;
  s.playoff.cards = checked.cards;
  s.draft.order = serpentine(3, s.players.length).map((i) => s.players[i].id);
  s.draft.firstPlayerId = s.players[0].id;
  s.draft.rolls = null;
  log(s, `Playoff game — draft and turn order set by the host: ${s.players.map((p) => p.name).join(" → ")}.`);
  return null;
}

// the last draft pick is in: playoff games deal starting cards before placement
export function finishDraft(s, TK) {
  if (startPlayoffCards(s, TK)) return;
  s.phase = "placement";
  s.placement = { sequence: [...s.draft.picks], index: 0 };
  TK.log(s, "Draft complete! Place your heroes on the board in the same draft order (not on buildings).");
}

function drawEligible(s, kind) {
  const pool = [];
  s.deck.forEach((c, i) => {
    const def = s.catalog.cards[c];
    if (!def) return;
    if (kind === "item" ? def.type === "item" : def.type === "upgrade" && isStarred(s, c) === (kind === "starred")) pool.push(i);
  });
  if (!pool.length) return null;
  return s.deck.splice(pool[Math.floor(Math.random() * pool.length)], 1)[0];
}

function startPlayoffCards(s, TK) {
  const po = s.playoff;
  if (!po || !po.enabled || po.dealt) return false;
  po.dealt = {};
  po.assigned = {};
  s.players.forEach((pl) => {
    const cfg = (po.cards && po.cards[pl.id]) || {};
    const list = [];
    PLAYOFF_CARD_KINDS.forEach(({ key, label }) => {
      const n = Math.max(0, Math.min(PLAYOFF_MAX_CARDS, Number(cfg[key]) || 0));
      for (let i = 0; i < n; i++) {
        const card = drawEligible(s, key);
        if (card) list.push(card);
        else TK.log(s, `The deck has no ${label.toLowerCase()} left to deal ${pl.name} — that starting card is skipped.`);
      }
    });
    po.dealt[pl.id] = list;
    po.assigned[pl.id] = list.map(() => null);
  });
  s.phase = "playoff";
  TK.log(
    s,
    "Draft complete! Playoff starting cards are dealt — each player gives their cards to their heroes, then places them on the board."
  );
  return true;
}

// the assignPlayoffCard action: give one dealt card to a hero (or discard it)
export function playoffAction(TK, s, action) {
  if (!action || action.type !== "assignPlayoffCard") return undefined;
  if (s.phase !== "playoff") return "Starting cards are not being assigned right now.";
  const po = s.playoff || {};
  const list = (po.dealt && po.dealt[action.playerId]) || [];
  const done = (po.assigned && po.assigned[action.playerId]) || [];
  const i = Number(action.index);
  if (!Number.isInteger(i) || i < 0 || i >= list.length) return "That card is not one of your starting cards.";
  if (done[i] != null) return "That starting card has already been assigned.";
  const cardId = list[i];
  const def = s.catalog.cards[cardId] || {};
  const player = s.players.find((p) => p.id === action.playerId);
  if (!player) return "Unknown player.";
  if (!action.heroId) {
    s.discard.push(cardId);
    done[i] = "discard";
    TK.log(s, `${player.name} sends the starting card "${cardName(cardId)}" to the discard pile.`);
  } else {
    const hero = s.heroes[action.heroId];
    if (!hero || !hero.alive || hero.playerId !== action.playerId) return "Pick one of your own heroes.";
    if (def.type === "item") {
      hero.items = hero.items || [];
      if (hero.items.length >= MAX_ITEMS) return `${hero.name} already carries an item — pick another hero or discard it.`;
      hero.items.push(cardId);
      done[i] = hero.id;
      TK.log(s, `${player.name} starts ${hero.name} with the item "${cardName(cardId)}".`);
    } else {
      if (freeSlot(hero) <= 0) return `${hero.name} has no free upgrade slot — pick another hero or discard it.`;
      done[i] = hero.id;
      giveUpgrade(TK, s, hero, cardId);
      TK.log(s, `${player.name} starts ${hero.name} with the upgrade "${cardName(cardId)}".`);
    }
  }
  po.assigned[action.playerId] = done;
  const allDone = s.players.every((pl) => ((po.assigned && po.assigned[pl.id]) || []).every((v) => v != null));
  if (allDone) {
    s.phase = "placement";
    s.placement = { sequence: [...s.draft.picks], index: 0 };
    TK.log(s, "All starting cards are assigned! Place your heroes on the board in draft order (not on buildings).");
  }
  return null;
}