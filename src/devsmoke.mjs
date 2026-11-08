// Temporary dev smoke test — safe to delete.
import { createGame, applyAction, BOARD_W, BOARD_H, zoneAt } from "/app/base44/shared/skleggle/engine.js";

let s;
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 120), "->", r.error);
    process.exit(1);
  }
  s = r.state;
  return r;
};
const expectFail = (a) => {
  const r = applyAction(s, a);
  if (r.ok) {
    console.log("SHOULD-FAIL:", JSON.stringify(a).slice(0, 120));
    process.exit(1);
  }
  s = r.state;
  console.log("  rejected:", r.error);
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
const ok = (label, cond) => {
  console.log(cond ? "PASS" : "FAIL-CHECK", label);
  if (!cond) process.exit(1);
};
const blocked = (x, y) => s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
function bfs(from, to) {
  const key = (x, y) => x + "," + y;
  const prev = { [key(from.x, from.y)]: null };
  const q = [from];
  while (q.length) {
    const c = q.shift();
    if (c.x === to.x && c.y === to.y) {
      const path = [];
      let kk = key(c.x, c.y);
      while (prev[kk]) {
        const [x, y] = kk.split(",").map(Number);
        path.unshift({ x, y });
        kk = prev[kk];
      }
      return path;
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = c.x + dx;
      const ny = c.y + dy;
      const kk = key(nx, ny);
      if (prev[kk] !== undefined) return;
      if (nx < 0 || ny < 0 || nx >= BOARD_W || ny >= BOARD_H || blocked(nx, ny)) return;
      prev[kk] = key(c.x, c.y);
      q.push({ x: nx, y: ny });
    });
  }
  return null;
}
function setup(p0, p1) {
  for (let t = 0; t < 80; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    if (!s.buildings.some((b) => b.x < 8 && b.y < 8)) break;
  }
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0], p1: [...p1] };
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
  if (cur() !== "p0") {
    step({ type: "drawCards", playerId: cur() });
    step({ type: "endTurn", playerId: cur() });
  }
  step({ type: "drawCards", playerId: cur() });
}

console.log("=== TEST 1: hex pool + krabulon + shank zombie + ramses growth ===");
setup(["hex", "major_dan", "shank"], ["krabulon", "ramses", "camo"]);
const hex = H("hex");
ok("hex pool = sum of team maxHp (150)", hex.maxHp === 55 + 50 + 45 && hex.hp === 150);
ok("krabulon allies +5 maxHp", H("ramses").maxHp === 70 && H("camo").maxHp === 55 && H("krabulon").maxHp === 55);
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("major_dan").id, targetKind: "hero", targetId: H("ramses").id });
ok("major_dan BA 6 -> ramses 64 (krabulon +5 start)", H("ramses").hp === 64);
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
// walk ramses onto major_dan's square — Running of the Bulls auto-attacks on contact
let g2 = 0;
while (g2++ < 10) {
  const r0 = H("ramses").pos;
  const md = H("major_dan").pos;
  if (r0.x === md.x && r0.y === md.y) break;
  let rp = bfs(r0, md);
  if (!rp || !rp.length) break;
  rp = rp.slice(0, Math.min(rp.length, H("ramses").movement));
  step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ramses").id, path: rp });
}
ok("ramses auto-attacked on contact, BA grew 1 -> 2", H("ramses").baDamage.value === 2);
ok("major_dan rounds the halved 1 dmg up to 1 (.5 rounds up)", H("major_dan").hp === 50 && H("hex").hp === 149);
step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("krabulon").id, targetKind: "hero", targetId: H("major_dan").id });
ok("krabulon 6 halved by major_dan passive -> pool 149->146", H("hex").hp === 146);
// grind camo down over turns until shank's team lands the killing blow
let g = 0;
while (!H("camo").flags.zombified && g++ < 40) {
  if (s.phase !== "playing") break;
  if (cur() === "p0") {
    if (s.turn.step === "draw") step({ type: "drawCards", playerId: "p0" });
    ["shank", "major_dan"].forEach((id) => {
      const h = H(id);
      if (!h.alive || h.basicAttackUsed || h.actionsLeft < 1) return;
      const r = applyAction(s, { type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: h.id, targetKind: "hero", targetId: H("camo").id });
      if (r.ok) s = r.state;
    });
    const shank = H("shank");
    if (shank.alive && !shank.punchUsed && shank.actionsLeft > 0) {
      const r = applyAction(s, { type: "punch", playerId: "p0", pieceKind: "hero", pieceId: shank.id, targetKind: "hero", targetId: H("camo").id });
      if (r.ok) s = r.state;
    }
    step({ type: "endTurn", playerId: "p0" });
  } else {
    if (s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
    step({ type: "endTurn", playerId: cur() });
  }
}
const zcamo = H("camo");
ok("camo killed -> rises as zombie on shank's team", zcamo.playerId === "p0" && zcamo.flags.zombified === true && zcamo.hp === 10 && zcamo.alive);

console.log("=== TEST 2: swift shots + banBA direction + inspector ===");
setup(["ambrosia", "the_inspector", "frost"], ["swift_arrow", "ian", "telly"]);
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("ambrosia").id, targetKind: "hero", targetId: H("swift_arrow").id });
ok("blade bound on swift", H("swift_arrow").effects.some((e) => e.kind === "banBA"));
expectFail({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: H("the_inspector").id });
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("ambrosia").id, targetKind: "hero", targetId: H("swift_arrow").id });
ok("bound swift still attackable (45hp)", H("swift_arrow").hp === 45);
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("the_inspector").id, targetKind: "hero", targetId: H("ian").id });
ok("inspector recorded lastAttacked", (H("the_inspector").flags.lastAttacked || {}).name === "Ian");
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  const insp = H("the_inspector");
  // blade-bound: swift cannot basic attack ambrosia's team this turn
  expectFail({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: insp.id });
  ok("swift blocked by blade bind, no shots spent, full AP", (H("swift_arrow").flags.baShots || 0) === 0 && H("swift_arrow").actionsLeft === 4);
  step({ type: "endTurn", playerId: "p1" });
  // bind expires at ambrosia's (p0's) next turn start
  step({ type: "drawCards", playerId: cur() });
  ok("blade bind expired on binder's next turn", !H("swift_arrow").effects.some((e) => e.kind === "banBA"));
  step({ type: "endTurn", playerId: "p0" });
  step({ type: "drawCards", playerId: cur() });
  step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: insp.id });
  expectFail({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: insp.id });
  step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: H("ambrosia").id });
  step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: H("frost").id });
  expectFail({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("swift_arrow").id, targetKind: "hero", targetId: H("ambrosia").id });
  ok("swift 3 shots, full AP", (H("swift_arrow").flags.baShots || 0) === 3 && H("swift_arrow").actionsLeft === 4);
  step({ type: "endTurn", playerId: "p1" });
}

console.log("=== TEST 3: fenrir popup + free move ===");
setup(["max_fenrir", "olaf", "blood_moon"], ["telly", "ian", "apollo"]);
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
const fen = H("max_fenrir");
const ian = H("ian");
// place the two of them across a zone border so entry can be tested
let pair = null;
for (let y = 0; y < BOARD_H && !pair; y++) {
  for (let x = 7; x <= 8 && !pair; x++) {
    const a = { x: x - 2, y };
    const b = { x: x + 2, y };
    if (a.x < 0 || b.x >= BOARD_W) continue;
    if (blocked(a.x, a.y) || blocked(b.x, b.y)) continue;
    if (zoneAt(a.x, a.y) === zoneAt(b.x, b.y)) continue;
    if (zoneAt(x, y) !== zoneAt(b.x, b.y)) continue;
    pair = { a, b };
  }
}
ok("found squares across a zone border", !!pair);
s.heroes[H("ian").id].pos = pair.a;
s.heroes[H("max_fenrir").id].pos = pair.b;
// walking around inside the same zone must NOT trigger Territorial
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: pair.a.x, y: pair.a.y + 1 }] });
ok("no popup while already inside his zone", !(s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "fenrir"));
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: pair.a.x, y: pair.a.y }] });
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: pair.a.x + 1, y: pair.a.y }] });
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: pair.a.x + 2, y: pair.a.y }] });
let triggered = !!(s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "fenrir");
ok("fenrir popup triggered by zone entry", triggered);
step({ type: "chooseOption", playerId: "p0", choiceKey: "move" });
ok("fenrir pendingPos", s.pendingPos && s.pendingPos.type === "fenrirMove");
const dest = { x: H("max_fenrir").pos.x, y: H("max_fenrir").pos.y + 1 };
if (!blocked(dest.x, dest.y)) {
  step({ type: "resolvePos", playerId: "p0", pos: dest });
  const fen2 = H("max_fenrir");
  ok("fenrir moved for free, AP untouched", fen2.pos.x === dest.x && fen2.pos.y === dest.y && fen2.actionsLeft === 4);
}
step({ type: "endTurn", playerId: cur() });
console.log("ALL SMOKE CHECKS PASSED");