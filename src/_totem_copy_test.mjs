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
    console.log("FAIL:", JSON.stringify(a).slice(0, 200), "->", r.error);
    process.exit(1);
  }
  s = r.state;
  settle();
  return r;
};
const tryStep = (a) => {
  settle();
  const r = applyAction(s, a);
  if (r.ok) {
    s = r.state;
    settle();
  }
  return r;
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
const pools = { p0: ["the_inspector", "rudy", "ian"], p1: ["hex", "camo", "apollo"] };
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
const hex = H("hex");
const ian = H("ian");
const camo = H("camo");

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
hex.pos = { x: 3, y: 2 };
camo.pos = { x: 3, y: 3 };
H("apollo").pos = { x: 3, y: 4 };

toTurnOf("p0");

// 1. Inspector basic attacks Hex -> remembers Hex's tactical
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp.id, targetKind: "hero", targetId: hex.id });
ok("Inspector remembers Hex's tactical", s.heroes[insp.id].flags.lastAttacked.defId === "hex");

// 2. Copycat places the totem next to the Inspector
s.heroes[insp.id].tacticalTokens = 2;
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: insp.id, pos: { x: 1, y: 1 } });
const totem = s.objects.find((o) => o.type === "totem");
ok("Copycat placed a totem owned by the Inspector", totem && totem.ownerId === insp.id && totem.playerId === insp.playerId);

// 3. Hex's team cannot basic attack the Inspector while that totem stands
toTurnOf("p1");
s.heroes[camo.id].basicAttackUsed = false;
s.heroes[camo.id].actionsLeft = 4;
const blocked = tryStep({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: camo.id, targetKind: "hero", targetId: insp.id });
ok("attack on the Inspector is blocked by the totem", !blocked.ok && /Totem must be destroyed/.test(blocked.error));
const punchBlocked = tryStep({ type: "punch", playerId: "p1", pieceKind: "hero", pieceId: camo.id, targetKind: "hero", targetId: insp.id });
console.log("punch while totem stands:", punchBlocked.ok ? "allowed" : punchBlocked.error);

// 4. destroy the totem (two 8-damage hits, 10 HP)
s.heroes[camo.id].basicAttackUsed = false;
step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: camo.id, targetKind: "object", targetId: totem.id, targetPos: { x: 1, y: 1 } });
const t1 = s.objects.find((o) => o.id === totem.id);
console.log("totem after first hit:", JSON.stringify(t1), s.log.slice(-3).map((l) => l.text));
ok("totem took damage", t1 && t1.hp < 10);
s.heroes[camo.id].basicAttackUsed = false;
step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: camo.id, targetKind: "object", targetId: totem.id, targetPos: { x: 1, y: 1 } });
ok("totem is destroyed", !s.objects.some((o) => o.id === totem.id));

// 5. now the Inspector can be attacked again
s.heroes[camo.id].basicAttackUsed = false;
s.heroes[camo.id].actionsLeft = 4;
s.heroes[insp.id].hp = 50;
const hit = tryStep({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: camo.id, targetKind: "hero", targetId: insp.id });
ok("Inspector takes basic attack damage after the totem falls", hit.ok && s.heroes[insp.id].hp < 50);

// 6. Hex's own totem still shields his whole team
toTurnOf("p0");
s.heroes[insp.id].basicAttackUsed = false;
s.heroes[insp.id].actionsLeft = 4;
s.heroes[hex.id].tacticalTokens = 3;
s.heroes[hex.id].tacticalUsed = false;
step({ type: "endTurn", playerId: "p0" });
toTurnOf("p1");
step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: hex.id, pos: { x: 4, y: 2 } });
toTurnOf("p0");
s.heroes[insp.id].basicAttackUsed = false;
s.heroes[insp.id].actionsLeft = 4;
const hexBlock = tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp.id, targetKind: "hero", targetId: hex.id });
ok("Hex's own totem still blocks attacks on Hex", !hexBlock.ok && /Totem must be destroyed/.test(hexBlock.error));
const teamBlock = tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: ian.id, targetKind: "hero", targetId: camo.id });
console.log("teammate of Hex under Hex's totem:", teamBlock.ok ? "allowed" : teamBlock.error);

console.log("ALL DONE");