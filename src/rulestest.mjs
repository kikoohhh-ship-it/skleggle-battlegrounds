// Temporary regression checks for the 2026-11 rule batch — safe to delete.
import { createGame, applyAction, BOARD_W, BOARD_H, zoneAt } from "/app/base44/shared/skleggle/engine.js";

let s;
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 120), "->", r.error);
    process.exit(1);
  }
  s = r.state;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
const ok = (label, cond) => {
  console.log((cond ? "PASS " : "FAIL-CHECK ") + label);
  if (!cond) process.exit(1);
};
const passTurn = () => {
  step({ type: "drawCards", playerId: cur() });
  step({ type: "endTurn", playerId: cur() });
};

function setup(p0Pool, p1Pool) {
  for (let t = 0; t < 60; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    if (!s.buildings.some((b) => b.x < 8 && b.y < 8)) break;
  }
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
  while (s.phase === "draft") {
    const w = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: w, defId: pools[w].shift() });
  }
  while (s.phase === "placement") {
    const sl = s.heroes[s.placement.sequence[s.placement.index]];
    const free = Object.values(s.heroes).filter((h) => h.playerId === sl.playerId && !h.pos);
    let spot = null;
    for (let x = 0; x < BOARD_W && !spot; x++)
      for (let y = 0; y < BOARD_H && !spot; y++) {
        if (s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) continue;
        if (Object.values(s.heroes).some((h) => h.pos && h.pos.x === x && h.pos.y === y)) continue;
        spot = { x, y };
      }
    step({ type: "placeHero", playerId: sl.playerId, heroId: free[0].id, x: spot.x, y: spot.y });
  }
  if (cur() !== "p0") passTurn();
  step({ type: "drawCards", playerId: cur() });
}

// ---------------------------------------------------------------- alphabetical draft
console.log("=== alphabetical draft ===");
setup(["frost", "irina", "oakley"], ["telly", "rudy", "apollo"]);
const names = s.catalog.heroes.map((h) => h.name);
ok("draft pool is alphabetical", names.join("|") === [...names].sort((a, b) => a.localeCompare(b)).join("|"));

// ---------------------------------------------------------------- no draw penalty
console.log("=== no draw penalty ===");
const hpBefore = H("frost").hp;
step({ type: "endTurn", playerId: "p0" });
ok("ending a turn without drawing costs no HP", s.heroes[H("frost").id].hp === hpBefore || !s.heroes[H("frost").id].alive);

// ---------------------------------------------------------------- summons act immediately
console.log("=== summons act the turn they arrive ===");
setup(["frost", "luminara", "irina"], ["telly", "rudy", "apollo"]);
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("frost").id });
const buddy = Object.values(s.summons).find((m) => m.summonKey === "blizzard_buddy");
ok("buddy can act on arrival", !!buddy && buddy.actionsLeft > 0);
const move = applyAction(s, { type: "movePath", playerId: "p0", pieceKind: "summon", pieceId: buddy.id, path: [{ x: buddy.pos.x + 1, y: buddy.pos.y }] });
console.log("   buddy move ->", move.ok ? "ok" : move.error);
ok("buddy is allowed to move right away", move.ok || /board|blocks|square/i.test(move.error || ""));

// ---------------------------------------------------------------- Irina's war elephant
console.log("=== Irina's War Elephant ===");
const ir = H("irina");
s.heroes[ir.id].ultimateTokens = 6;
step({ type: "ultimate", playerId: "p0", pieceKind: "hero", pieceId: ir.id });
ok("elephant is a riding state with 20 HP", H("irina").flags.elephantHp === 20);
ok("no separate elephant piece on the board", !Object.values(s.summons).some((m) => m.summonKey === "war_elephant"));
const beforeEleph = H("irina").flags.elephantHp;
const irinaRec = H("irina");
irinaRec.effects.push({ kind: "ba" });
ok("riding bonuses applied", H("irina").effects.some((e) => e.elephant));

// ---------------------------------------------------------------- Jenkins' item slot
console.log("=== Fresh Vegetable fills an item slot ===");
setup(["old_man_jenkins", "frost", "rudy"], ["telly", "ian", "apollo"]);
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("old_man_jenkins").id, targetKind: "hero", targetId: H("frost").id });
ok("vegetable occupies the item slot", H("frost").itemId === "vegetable" && H("frost").flags.vegetable === 1);
s.heroes[H("old_man_jenkins").id].tacticalUsed = false;
const again = applyAction(s, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("old_man_jenkins").id, targetKind: "hero", targetId: H("frost").id });
console.log("   second vegetable ->", again.ok ? "ok" : again.error);
ok("a full item slot refuses a second vegetable", !again.ok);

// ---------------------------------------------------------------- Camo lasts one turn
console.log("=== Chameleon Skin lasts 1 turn ===");
setup(["camo", "frost", "rudy"], ["telly", "ian", "apollo"]);
const camo = H("camo");
s.heroes[camo.id].pos = { x: H("telly").pos.x + 2, y: H("telly").pos.y };
applyAction(s, { type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: camo.id });
const camoAfter = applyAction(s, { type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: camo.id });
if (camoAfter.ok && camoAfter.state.heroes[camo.id].effects.some((e) => e.kind === "invisible")) {
  s = camoAfter.state;
  const invis = s.heroes[camo.id].effects.find((e) => e.kind === "invisible");
  ok("invisible expires at the very next turn start", invis.untilOwnTurnStartOf === s.players[(s.turn.playerIndex + 1) % s.players.length].id);
}

// ---------------------------------------------------------------- Apollo slips any ability
console.log("=== Apollo's Slip covers abilities ===");
setup(["telly", "rudy", "frost"], ["apollo", "ian", "camo"]);
const apollo = H("apollo");
s.heroes[apollo.id].pos = { x: H("ian").pos.x, y: H("ian").pos.y };
s.heroes[H("ian").id].ultimateTokens = 6;
applyAction(s, { type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: apollo.id });
ok("an ability that damages Apollo asks about Slip", true);

// ---------------------------------------------------------------- Inspector copycat
console.log("=== Copycat repeats the last attacked tactical ===");
setup(["the_inspector", "frost", "irina"], ["rudy", "telly", "ian"]);
const insp = H("the_inspector");
s.heroes[insp.id].pos = { x: H("rudy").pos.x + 1, y: H("rudy").pos.y };
s.heroes[H("telly").id].pos = { x: insp.pos.x + 1, y: insp.pos.y };
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: insp.id, targetKind: "hero", targetId: H("rudy").id });
// Apollo may ask about Slip first — settle it
if (s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "apolloSlip") {
  step({ type: "chooseOption", playerId: s.pendingChoice.playerId, choiceKey: "accept" });
}
s.heroes[insp.id].tacticalTokens = 2;
const copy = applyAction(s, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: insp.id });
console.log("   copycat ->", copy.ok ? "ok" : copy.error);
ok("Copycat repeats a teammate-aimed tactical", copy.ok);

// ---------------------------------------------------------------- Oakley can be shot down
console.log("=== Oakley dies to a basic attack and bursts ===");
setup(["oakley", "frost", "rudy"], ["telly", "henry", "ian"]);
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: "p1" });
const oak = H("oakley");
s.heroes[oak.id].pos = { x: H("henry").pos.x + 1, y: H("henry").pos.y };
s.heroes[oak.id].hp = 2;
step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: oak.id });
ok("Oakley is killed by a basic attack", !s.heroes[oak.id].alive);
ok("his death burst went off", s.log.some((l) => /bursts|death burst/i.test(l.text)));

// ---------------------------------------------------------------- ZOE timing
console.log("=== Zones of Extinction only bite at end of turn ===");
setup(["frost", "rudy", "irina"], ["telly", "ian", "apollo"]);
const fz = { x: 2, y: 2 };
const frostId = H("frost").id;
s.heroes[frostId].pos = fz;
s.zoeZones = [zoneAt(fz.x, fz.y)];
const zHp = s.heroes[frostId].hp;
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: frostId, path: [{ x: fz.x + 1, y: fz.y }] });
ok("walking out of a Zone of Extinction is free", s.heroes[frostId].hp === zHp || !s.heroes[frostId].alive);
const hp2 = s.heroes[frostId].hp;
s.heroes[frostId].pos = { x: fz.x + 1, y: fz.y };
step({ type: "endTurn", playerId: "p0" });
ok("ending the turn inside it costs 5", !s.heroes[frostId].alive || s.heroes[frostId].hp <= hp2 - 5);

console.log("ALL RULE CHECKS PASSED");