// Regression: the Inspector's Flashbang silences each caught enemy for exactly
// one of THEIR own turns, and the silence cannot outlive the Inspector's seat.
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
const locked = (h) => (h.effects || []).some((e) => e.kind === "abilityLock");

function setup(pools) {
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
  s.deck = [];
  s.discard = [];
  s.cardQueue = [];
  s.pendingChoice = null;
}

// ---------------------------------------------------------------- A. one turn of silence
setup({ p0: ["the_inspector", "rudy", "ian"], p1: ["uno", "hex", "camo"] });
const insp = H("the_inspector");
const me = insp.playerId;
const foe = me === "p0" ? "p1" : "p0";
toTurnOf(me);
s.heroes[insp.id].ultimateTokens = 4;
step({ type: "ultimate", playerId: me, pieceKind: "hero", pieceId: insp.id, pos: { x: 2, y: 2 } });
const victims = Object.values(s.heroes).filter((h) => h.playerId === foe);
ok("caught enemies are silenced", victims.every(locked));
step({ type: "endTurn", playerId: me });
toTurnOf(foe);
ok("victims are still silenced on their own turn", Object.values(s.heroes).filter((h) => h.playerId === foe).every(locked));
const hex = Object.values(s.heroes).find((h) => h.defId === "hex" && h.playerId === foe);
s.heroes[hex.id].tacticalTokens = 2;
const r = applyAction(s, { type: "tactical", playerId: foe, pieceKind: "hero", pieceId: hex.id });
console.log("  (silence error:", r.error, ")");
ok("silenced hero cannot use an ability on their turn", r.ok === false && /cannot use abilities/.test(r.error));
step({ type: "endTurn", playerId: foe });
ok("silence ends after the victim's turn", Object.values(s.heroes).filter((h) => h.playerId === foe).every((h) => !locked(h)));

// ---------------------------------------------------------------- B. Inspector eliminated mid-round
setup({ p0: ["the_inspector", "rudy", "ian"], p1: ["uno", "hex", "camo"] });
const insp2 = H("the_inspector");
const me2 = insp2.playerId;
const foe2 = me2 === "p0" ? "p1" : "p0";
toTurnOf(me2);
s.heroes[insp2.id].ultimateTokens = 4;
step({ type: "ultimate", playerId: me2, pieceKind: "hero", pieceId: insp2.id, pos: { x: 2, y: 2 } });
// a legacy lock timed to the Inspector's seat must not survive his seat leaving the table
Object.values(s.heroes).find((h) => h.playerId === foe2).effects.push({ kind: "abilityLock", untilOwnTurnStartOf: me2 });
step({ type: "endTurn", playerId: me2 });
toTurnOf(foe2);
Object.values(s.heroes).forEach((h) => { if (h.playerId === me2) h.hp = 1; });
for (const atk of Object.values(s.heroes).filter((h) => h.playerId === foe2)) {
  const victim = Object.values(s.heroes).find((h) => h.playerId === me2 && h.alive);
  if (!victim) break;
  atk.actionsLeft = 4;
  atk.basicAttackUsed = false;
  atk.pos = { x: victim.pos.x, y: victim.pos.y };
  const res = applyAction(s, { type: "basicAttack", playerId: foe2, pieceKind: "hero", pieceId: atk.id, targetKind: "hero", targetId: victim.id });
  if (res.ok) s = res.state;
  settle();
}
ok("the Inspector's team is eliminated", s.players.find((p) => p.id === me2).eliminated === true);
const alive = Object.values(s.heroes).filter((h) => h.alive && h.playerId === foe2);
ok("legacy seat-timed silence is cleared on elimination", alive.every((h) => !(h.effects || []).some((e) => e.untilOwnTurnStartOf === me2)));
ok("new silence is not tied to the Inspector's seat", alive.every((h) => (h.effects || []).filter((e) => e.kind === "abilityLock").every((e) => e.ownTurnsLeft != null)));

console.log(failed ? `\n${failed} FAILED` : "\nALL PASS");
process.exit(failed ? 1 : 0);