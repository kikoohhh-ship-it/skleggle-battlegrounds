import { createGame } from "./base44/shared/skleggle/engine.js";
import { deckEditorView } from "./base44/shared/skleggle/deck.js";
import { CARD_CATALOG } from "./base44/shared/skleggle/cards.js";

const ok = (c, m) => console.log((c ? "PASS " : "FAIL ") + m);
const players = [{ name: "A", color: "#f00" }, { name: "B", color: "#0f0" }];

const removed = createGame({ players, deckOverrides: [{ cardId: "zoe", excluded: true }] });
ok(removed.deck.filter((c) => c === "zoe").length === 0, "no ZOE cards in the deck when removed in the editor");

const kept = createGame({ players });
ok(kept.deck.filter((c) => c === "zoe").length > 0, `ZOE cards stay when not removed (${kept.deck.filter((c) => c === "zoe").length})`);

const view = deckEditorView(CARD_CATALOG, [{ cardId: "zoe", excluded: true }]);
const zoe = view.find((c) => c.id === "zoe");
ok(!!zoe && zoe.included === false, "the editor still lists the ZOE card, marked out of the deck");
console.log("done");