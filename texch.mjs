// Inequivalent Exchange vs Hex's Shared Vitality: the pool is the team's health,
// so only Hex is a candidate and teammates' own HP never enter the swap.
import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
const ok = (label, cond) => {
  console.log(cond ? "PASS" : "FAIL-CHECK", label);
  if (!cond) process.exit(1);
};
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 160), "->", r.error);
    process.exit(1);
  }
  s = r.state;
};
const settle = () => {
  let g = 0;
  while (s.pendingChoice && g++ < 8) {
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
const cur = () => s.players[s.turn.playerIndex].id;
const byDef = (id) => Object.values(s.heroes).find((h) => h.defId === id);

function setup() {
  for (let t = 0; t < 60; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    const clear = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4]].every(
      ([x, y]) => !s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)
    );
    if (clear) break;
  }
  s.deck = [];
  s.discard = [];
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: ["hex", "rudy", "ian"], p1: ["monk_clazo", "apollo", "olaf"] };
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
  s.deck = [];
  s.discard = [];
}

const realRandom = Math.random;
Math.random = () => 0;

function exchange({ hexHp, teammateHp, enemyHp, keepTeammate }) {
  setup();
  Object.values(s.heroes).forEach((h) => {
    const keep = ["hex", "monk_clazo"].includes(h.defId) || (keepTeammate && h.defId === "rudy");
    if (!keep) h.alive = false;
  });
  byDef("hex").hp = hexHp;
  byDef("monk_clazo").hp = enemyHp;
  if (keepTeammate) byDef("rudy").hp = teammateHp;
  s.deck = ["inequivalent_exchange"];
  step({ type: "drawCards", playerId: cur() });
  settle();
  return { hex: byDef("hex").hp, teammate: keepTeammate ? byDef("rudy").hp : null, enemy: byDef("monk_clazo").hp };
}

// the pool exchanges one third of its size and keeps the other two thirds:
// 90 -> third 30, rest 60 + the low hero's 10 = 70, and the low hero takes the 30
let r = exchange({ hexHp: 90, teammateHp: 55, enemyHp: 10, keepTeammate: true });
ok("hex pool high gives up one third (30) and keeps the rest plus 10", r.hex === 70 && r.enemy === 30);
ok("a teammate's own HP is never swapped", r.teammate === 55);

r = exchange({ hexHp: 30, teammateHp: 55, enemyHp: 90, keepTeammate: true });
ok("hex pool low trades one third (10) for the high hero's 90", r.hex === 110 && r.enemy === 10);
ok("the teammate still keeps their own HP", r.teammate === 55);

r = exchange({ hexHp: 120, enemyHp: 20, keepTeammate: false });
ok("pool 120 gives up a third (40) and takes 20 — 100 and 40", r.hex === 100 && r.enemy === 40);

r = exchange({ hexHp: 20, enemyHp: 120, keepTeammate: false });
ok("pool 20 gives up a third (6) and takes 120 — 134 and 6", r.hex === 134 && r.enemy === 6);

Math.random = realRandom;
console.log("ALL INEQUIVALENT EXCHANGE CHECKS PASSED");
// low -> high keeps its original behaviour: the pool rises to the strongest hero
// on the board, even when that is one of Hex's own teammates
r = exchange({ hexHp: 30, teammateHp: 55, enemyHp: 40, keepTeammate: true });
ok("pool low trades a third (10) for the strongest hero's 55", r.hex === 75 && r.enemy === 40);
console.log("LOW -> HIGH REVERSAL CHECKS PASSED");