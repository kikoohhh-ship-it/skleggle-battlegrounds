// Skleggle Battlegrounds — card catalog and deck.
// NOTE: the full deck contents are pending from the designer.
// Only the 5 "Zone of Extinction" event cards are specified in the rulebook,
// so those are the only cards implemented for now.

export const CARD_CATALOG = {
  zoe: {
    id: "zoe",
    type: "event",
    name: "Zone of Extinction",
    allTeams: true,
    text: "Roll the dice to see which of the 6 zones becomes a Zone of Extinction (reroll if that zone is already a ZOE). Characters entering a ZOE immediately take -5hp. Characters ending their turn in a ZOE take -5hp, doubling each subsequent consecutive turn (-5, -10, -20...)."
  }
};

export const PENDING_DECK_NOTE =
  "The full deck (events, upgrades, disposable items) is pending from the designer. The deck currently contains only the 5 Zone of Extinction event cards.";

export function buildDeck(zoeCards) {
  const deck = [];
  const count = Math.max(0, Math.min(5, zoeCards === undefined ? 5 : zoeCards));
  for (let i = 0; i < count; i++) deck.push("zoe");
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = deck[i];
    deck[i] = deck[j];
    deck[j] = t;
  }
  return deck;
}