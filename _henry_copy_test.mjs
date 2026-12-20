import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
const ok = (label, cond) => {
  console.log(cond ? "PASS" : "FAIL-CHECK", label);
  if (!cond) process.exit(1);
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
  while (cur() !== playerId && guard++ < 8) {
    settle();
    step({ type: "endTurn", playerId: cur() });
  }
  settle();
};

// ---------------------------------------------------------------- setup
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
const pools = { p0: ["the_inspector", "rudy", "ian"], p1: ["henry", "camo", "apollo"] };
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

const insp = H("the_inspector");
const henry = H("henry");
const camo = H("camo");
const ian = H("ian"); // fixed 10 damage attacker for exact damage comparisons
const apollo = H("apollo");

// clear the board of deck effects so the test is deterministic
s.deck = [];
s.discard = [];
s.events = [];
s.objects = [];
s.summons = {};
s.afflictions = {};
Object.values(s.heroes).forEach((h) => {
  h.effects = [];
  h.flags = {};
  h.hp = h.maxHp;
  h.alive = true;
  h.actionsLeft = 4;
  h.tacticalTokens = 2;
  h.tacticalUsed = false;
  h.basicAttackUsed = false;
});
insp.pos = { x: 2, y: 2 };
H("rudy").pos = { x: 2, y: 4 };
ian.pos = { x: 2, y: 3 };
henry.pos = { x: 3, y: 2 };
camo.pos = { x: 3, y: 3 };
apollo.pos = { x: 3, y: 4 };

toTurnOf("p0");
if (s.players[s.turn.playerIndex].id !== "p0") {
  console.log("FAIL not p0 turn");
  process.exit(1);
}

// 1. Inspector basic attacks Henry -> remembers Henry's tactical
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp.id, targetKind: "hero", targetId: henry.id });
ok("Inspector remembers Henry's tactical", s.heroes[insp.id].flags.lastAttacked && s.heroes[insp.id].flags.lastAttacked.defId === "henry");

// 2. Copycat: repeat Mark Target on camo
s.heroes[insp.id].tacticalTokens = 2;
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: insp.id, targetKind: "hero", targetId: camo.id });
ok("Copycat marks the chosen target", s.heroes[insp.id].flags.markedId === camo.id);
ok("Copycat spent the Inspector's tactical", s.heroes[insp.id].tacticalUsed === true);
ok("log says the target is marked", s.log.some((l) => /marks/.test(l.text) && l.text.includes("MARK")));

// 3. an ally (Ian) basic attacks the marked target -> gets the +2 mark bonus
const runAllyAttack = (withMark) => {
  const probe = JSON.parse(JSON.stringify(s));
  probe.heroes[insp.id].flags.markedId = withMark ? camo.id : null;
  probe.heroes[ian.id].basicAttackUsed = false;
  probe.heroes[ian.id].actionsLeft = 4;
  probe.heroes[camo.id].hp = 40;
  probe.heroes[camo.id].effects = [];
  const r = applyAction(probe, {
    type: "basicAttack",
    playerId: "p0",
    pieceKind: "hero",
    pieceId: ian.id,
    targetKind: "hero",
    targetId: camo.id
  });
  if (!r.ok) {
    console.log("FAIL ally attack:", r.error);
    process.exit(1);
  }
  return 40 - r.state.heroes[camo.id].hp;
};
const plain = runAllyAttack(false);
const marked = runAllyAttack(true);
console.log("Ian damage without mark:", plain, "with mark:", marked);
ok("marked target takes +2 from the Inspector's team", marked === plain + 2);

// 4. Henry's own mark still works the same way (Henry's team attacks his marked target)
const runHenryMark = (withMark) => {
  const probe = JSON.parse(JSON.stringify(s));
  probe.turn = { playerIndex: 1, step: "actions" };
  probe.heroes[insp.id].flags.markedId = null;
  probe.heroes[henry.id].flags.markedId = withMark ? ian.id : null;
  probe.heroes[henry.id].basicAttackUsed = false;
  probe.heroes[henry.id].actionsLeft = 4;
  probe.heroes[ian.id].hp = 40;
  probe.heroes[ian.id].effects = [];
  const r = applyAction(probe, {
    type: "basicAttack",
    playerId: "p1",
    pieceKind: "hero",
    pieceId: henry.id,
    targetKind: "hero",
    targetId: ian.id
  });
  if (!r.ok) {
    console.log("FAIL henry mark attack:", r.error);
    process.exit(1);
  }
  return 40 - r.state.heroes[ian.id].hp;
};
const henryPlain = runHenryMark(false);
const henryMarked = runHenryMark(true);
console.log("Henry damage without mark:", henryPlain, "with mark:", henryMarked);
ok("Henry's own mark still gives +2", henryMarked === henryPlain + 2);

// 5. an unmarked enemy does not get the bonus
const runOther = () => {
  const probe = JSON.parse(JSON.stringify(s));
  probe.heroes[ian.id].basicAttackUsed = false;
  probe.heroes[ian.id].actionsLeft = 4;
  probe.heroes[henry.id].hp = 40;
  probe.heroes[henry.id].effects = [];
  const r = applyAction(probe, {
    type: "basicAttack",
    playerId: "p0",
    pieceKind: "hero",
    pieceId: ian.id,
    targetKind: "hero",
    targetId: henry.id
  });
  if (!r.ok) {
    console.log("FAIL other attack:", r.error);
    process.exit(1);
  }
  return 40 - r.state.heroes[henry.id].hp;
};
ok("unmarked enemy gets no bonus", runOther() === plain);

console.log("ALL DONE");