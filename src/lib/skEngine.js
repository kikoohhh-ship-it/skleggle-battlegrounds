// The Skleggle rules engine for the browser. It is a verbatim copy of
// base44/shared/skleggle/ (the copy the Base44 backend function runs), kept at
// the project root in engine/ so the app can build and play without that
// backend. Keep the two copies in step when a rule changes.

export { createGame, applyAction, BOARD_W, BOARD_H } from "../../engine/skleggle/engine.js";
export { PLAYABLE_HEROES, summonsFor } from "../../engine/skleggle/heroes.js";
export { applyOverrides } from "../../engine/skleggle/roster.js";
export { CARD_CATALOG } from "../../engine/skleggle/cards.js";
export { deckEditorView } from "../../engine/skleggle/deck.js";
export { validatePlayoff, applyPlayoffStart } from "../../engine/skleggle/playoff.js";