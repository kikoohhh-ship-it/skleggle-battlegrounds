// Regression: The Inspector's Copycat repeats Uno's Event Cancel after he basic
// attacks Uno — offered on any team's event draw (his own team's turn included),
// spending Copycat when he cancels, and not offered for any other last target.
import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
let failed = 0;
const ok = (label, cond) => {
  console.log((cond ? "PASS  " : "FAIL  ") + label);
  if (!cond) failed++;
};
const settle = () => {
  let g = 0;
  while (s.pendingChoice && g++ < 12) {
    const pc = s.pendingChoice;
    const a =
      pc.type === "umDraw"
        ? { type: "chooseDrawnCard", playerId: pc.playerId, cardId: pc.cards[0], choice: "activate" }
        : { type: "chooseOption", playerId: pc.playerId, choiceKey: pc.options[0].key };
    const r = applyAction(s, a);
    if (!r.ok) break;
    s = r.state;
  }
};
const step = (a) => {
  settle();
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 160), "->", r.error);
    process.exit(1);
  }
  s = r.state;
  settle();
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
const toTurnOf = (playerId) => {
  let guard = 0;
  while (cur() !== playerId && guard++ < 8) step({ type: "endTurn", playerId: cur() });
  settle();
};

for (let t = 0; t < 300; t++) {
  s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
  const clear = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4]].every(
    ([x, y]) => !s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
  );
  if (clear) break;
}
s.deck = [];
s.discard = [];
step({ type: "rollFirstDraft", playerId: "p0" });
const pools = { p0: ["the_inspector", "rudy", "ian"], p1: ["uno", "hex", "camo"] };
let guard = 0;
while (s.phase === "draft" && guard++ < 20) {
  const who = s.draft.order[s.draft.pickNo];
  step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
}
const spots = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4]];
let i = 0;
while (s.phase === "placement") {
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  step({ type: "placeHero", playerId: hero.playerId, x: spots[i][0], y: spots[i][1] });
  i++;
}
settle();

const insp = () => H("the_inspector");
const uno = () => H("uno");
const HOME = {};
Object.values(s.heroes).forEach((h) => (HOME[h.id] = { ...h.pos }));
const rawStep = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 160), "->", r.error);
    process.exit(1);
  }
  s = r.state;
};
const reset = () => {
  s.deck = [];
  s.discard = [];
  s.cardQueue = [];
  s.pendingChoice = null;
  Object.values(s.heroes).forEach((h) => {
    h.effects = [];
    h.flags = { ...(h.flags || {}) };
    delete h.flags.lastAttacked;
    h.hp = h.maxHp;
    h.alive = true;
    h.pos = { ...HOME[h.id] };
    h.actionsLeft = 4;
    h.tacticalTokens = 2;
    h.tacticalUsed = false;
    h.basicAttackUsed = false;
  });
  s.players.forEach((p) => (p.eliminated = false));
  s.phase = "playing";
  s.winner = null;
};

// ---------------------------------------------------------------- A. event on the other team's turn
reset();
toTurnOf("p0");
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp().id, targetKind: "hero", targetId: uno().id });
ok("Inspector remembers Uno as his last target", insp().flags.lastAttacked.defId === "uno");
s.deck = ["march_of_time"];
s.discard = [];
rawStep({ type: "endTurn", playerId: "p0" });
let pc = s.pendingChoice;
ok("event drawn on the other team's turn offers the Inspector's Copycat cancel", !!pc && pc.meta && pc.meta.about === "eventCancel" && pc.meta.copycat === true && pc.playerId === "p0" && pc.meta.heroId === insp().id);
const ultsBefore = Object.values(s.heroes).filter((h) => h.playerId === "p1").map((h) => h.ultimateTokens);
const r = applyAction(s, { type: "chooseOption", playerId: "p0", choiceKey: "cancel" });
ok("cancel choice accepted", r.ok);
s = r.state;
ok("cancelling spends the Inspector's tactical", insp().tacticalUsed === true && insp().tacticalTokens === 0);
ok("cancelled event fizzles (no ultimate tokens granted)", Object.values(s.heroes).filter((h) => h.playerId === "p1").every((h, k) => h.ultimateTokens === ultsBefore[k]));
ok("cancelled card goes to the discard pile", s.discard.includes("march_of_time"));

// ---------------------------------------------------------------- B. event on the Inspector's OWN team's turn (the reported case)
reset();
toTurnOf("p0");
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp().id, targetKind: "hero", targetId: uno().id });
s.deck = ["march_of_time"];
s.discard = [];
rawStep({ type: "endTurn", playerId: "p0" }); // p1's turn, no event in deck
settle();
s.deck = ["march_of_time"];
s.discard = [];
rawStep({ type: "endTurn", playerId: "p1" }); // p0's turn begins and draws the event
pc = s.pendingChoice;
ok("event drawn on the Inspector's own team's turn still offers the cancel", !!pc && pc.meta && pc.meta.about === "eventCancel" && pc.meta.copycat === true && pc.playerId === "p0");
const allow = applyAction(s, { type: "chooseOption", playerId: "p0", choiceKey: "allow" });
ok("allow choice accepted", allow.ok);
s = allow.state;
ok("allowing the event lets it resolve", s.discard.includes("march_of_time") && insp().tacticalUsed === false && insp().tacticalTokens === 2);

// ---------------------------------------------------------------- C. an unrelated last target does not arm Event Cancel
reset();
s.players.find((p) => p.id === "p1").eliminated = false;
// remove Uno from the board so only the Inspector could cancel
Object.values(s.heroes).filter((h) => h.defId === "uno").forEach((h) => { h.alive = false; h.pos = null; });
toTurnOf("p0");
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp().id, targetKind: "hero", targetId: H("hex").id });
ok("Inspector remembers Hex instead of Uno", insp().flags.lastAttacked.defId === "hex");
s.deck = ["march_of_time"];
s.discard = [];
rawStep({ type: "endTurn", playerId: "p0" });
ok("no cancel offered when the last target was not Uno", !s.pendingChoice);
settle();

// ---------------------------------------------------------------- D. Copycat must be ready
reset();
toTurnOf("p0");
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp().id, targetKind: "hero", targetId: uno().id });
insp().tacticalTokens = 1; // below Copycat's cooldown of 2
insp().tacticalUsed = true;
uno().tacticalTokens = 0; // Uno himself is not ready to cancel either
uno().tacticalUsed = true;
s.deck = ["march_of_time"];
s.discard = [];
rawStep({ type: "endTurn", playerId: "p0" });
ok("no cancel offered while Copycat is not ready", !s.pendingChoice);

console.log(failed ? `\n${failed} check(s) failed` : "\nAll checks passed");
process.exit(failed ? 1 : 0);