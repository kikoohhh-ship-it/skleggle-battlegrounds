import { createGame, applyAction, BOARD_W, BOARD_H } from "./base44/shared/skleggle/engine.js";

let s;
// The deck now hands out upgrades and items, which ask who takes them. The
// simulation answers every prompt it meets with the first option.
const settle = (force) => {
  let guard = 0;
  const deckPrompt = (pc) => force || (pc.meta && ["equip", "rival", "itemTarget"].includes(pc.meta.about));
  while (s.pendingChoice && deckPrompt(s.pendingChoice) && guard++ < 8) {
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
  settle(a.type === "endTurn");
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 140), "->", r.error);
    process.exit(1);
  }
  s = r.state;
  return r;
};
const expectFail = (a) => {
  const r = applyAction(s, a);
  if (r.ok) {
    console.log("SHOULD-HAVE-FAILED:", JSON.stringify(a).slice(0, 140));
    process.exit(1);
  }
  s = r.state;
  console.log("  rejected as expected:", r.error);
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
      let k = key(c.x, c.y);
      while (prev[k]) {
        const [x, y] = k.split(",").map(Number);
        path.unshift({ x, y });
        k = prev[k];
      }
      return path;
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = c.x + dx;
      const ny = c.y + dy;
      const k = key(nx, ny);
      if (prev[k] !== undefined) return;
      if (nx < 0 || ny < 0 || nx >= BOARD_W || ny >= BOARD_H) return;
      if (blocked(nx, ny)) return;
      prev[k] = key(c.x, c.y);
      q.push({ x: nx, y: ny });
    });
  }
  return null;
}
const walkTo = (heroId, target) => {
  let path = bfs(H(heroId).pos, target);
  while (path && path.length > H(heroId).movement) {
    path = path.slice(0, H(heroId).movement);
    step({ type: "movePath", playerId: H(heroId).playerId, pieceKind: "hero", pieceId: H(heroId).id, path });
    path = bfs(H(heroId).pos, target);
  }
  // already standing on the target square — nothing to move
  if (path && path.length) step({ type: "movePath", playerId: H(heroId).playerId, pieceKind: "hero", pieceId: H(heroId).id, path });
};
const freeStraight = (heroId, dist) => {
  const p = H(heroId).pos;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let clear = true;
    for (let i = 1; i <= dist; i++) {
      const x = p.x + dx * i;
      const y = p.y + dy * i;
      if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H || blocked(x, y)) clear = false;
    }
    if (clear) return { x: p.x + dx * dist, y: p.y + dy * dist };
  }
  return null;
};
const passTurn = () => {
  step({ type: "drawCards", playerId: cur() });
  step({ type: "endTurn", playerId: cur() });
};

function setup(p0Pool, p1Pool, zoeCards = 0) {
  for (let t = 0; t < 80; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards });
    if (!s.buildings.some((b) => b.x < 8 && b.y < 8)) break;
  }
  // these scenarios test the rules engine, not the card deck, so the deck is
  // emptied to keep every game identical
  s.deck = [];
  s.discard = [];
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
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
  if (cur() !== "p0") passTurn();
  step({ type: "drawCards", playerId: cur() });
}

// ================================================================= game 1
console.log("=== GAME 1: insectus/frost/ian vs camo/telly/apollo ===");
setup(["insectus", "frost", "ian"], ["camo", "telly", "apollo"]);

step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("insectus").id });
ok("insectus pending options", s.pendingChoice && s.pendingChoice.type === "options");
step({ type: "chooseOption", playerId: "p0", choiceKey: "ba" });
ok("insectus +2 BA permanent", H("insectus").effects.some((e) => e.kind === "ba" && e.value === 2));

step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("frost").id });
ok("blizzard buddy summoned", Object.values(s.summons).some((m) => m.name === "Blizzard Buddy"));

walkTo("ian", { x: H("camo").pos.x, y: H("camo").pos.y + 1 });
step({ type: "punch", playerId: "p0", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: H("camo").id });
ok("camo punched 47hp", H("camo").hp === 47);
ok("camo invis debt 3", (H("camo").flags.invisDebt || 0) === 3);
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: H("camo").id });
ok("ian BA 10 -> camo 37hp", H("camo").hp === 37);
// Chameleon Skin triggers on its own once 12+ HP is lost (punch 3 + BA 10 = 13)
ok("camo auto-invisible (Chameleon Skin)", H("camo").effects.some((e) => e.kind === "invisible"));

console.log("  ian ult not ready yet — skip; ending turn");
step({ type: "endTurn", playerId: "p0" });

step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  ok("invis expires at camo's turn start", !H("camo").effects.some((e) => e.kind === "invisible"));
  step({ type: "endTurn", playerId: "p1" });
}

console.log("GAME 1 OK");

// ================================================================= game 2
console.log("=== GAME 2: rudy/henry/krabulon vs ambrosia/crazy_eyes/blood_moon ===");
setup(["rudy", "henry", "krabulon"], ["ambrosia", "crazy_eyes", "blood_moon"]);

// bank ability tokens over four quiet rounds (cooldowns exceed opening tokens)
for (let i = 0; i < 4; i++) {
  step({ type: "endTurn", playerId: "p0" });
  step({ type: "drawCards", playerId: cur() });
  step({ type: "endTurn", playerId: cur() });
}
step({ type: "drawCards", playerId: cur() });

step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
ok("henry marked ambrosia", H("henry").flags.markedId === H("ambrosia").id);
walkTo("henry", { x: H("ambrosia").pos.x, y: H("ambrosia").pos.y + 1 });
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
ok("BA 7+2mark=9 -> 41hp", H("ambrosia").hp === 41);

expectFail({ type: "punch", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("rudy").id });
ok("rudy cannot be punched", true);

const cePos = { ...H("crazy_eyes").pos };
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("krabulon").id, pos: cePos });
step({ type: "chooseOption", playerId: "p0", choiceKey: "pull" });
ok("water wave 5 dmg", H("crazy_eyes").hp === 50);
step({ type: "endTurn", playerId: "p0" });

step({ type: "drawCards", playerId: cur() });
let henryHpBefore = null;
if (cur() === "p1") {
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("ambrosia").id, targetKind: "hero", targetId: H("henry").id });
  ok("blade bound", H("henry").effects.some((e) => e.kind === "banBA"));
  henryHpBefore = H("henry").hp;
  walkTo("crazy_eyes", { x: H("henry").pos.x, y: H("henry").pos.y });
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("crazy_eyes").id, targetKind: "hero", targetId: H("henry").id });
  ok("henry cursed + 5 initial", H("henry").effects.some((e) => e.kind === "curse") && H("henry").hp === henryHpBefore - 5);
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("crazy_eyes").id });
  ok("frenzy", H("crazy_eyes").flags.frenzy && H("crazy_eyes").effects.some((e) => e.kind === "moveMult"));
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("blood_moon").id, targetKind: "hero", targetId: H("krabulon").id });
  ok("cursed ground", H("krabulon").effects.some((e) => e.kind === "cursedGround"));
  step({ type: "endTurn", playerId: "p1" });
}

step({ type: "drawCards", playerId: cur() });
if (henryHpBefore !== null) {
  expectFail({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("crazy_eyes").id });
  ok("blade-bound henry cannot BA", true);
  ok("curse ticks 2 at turn start", H("henry").hp === henryHpBefore - 7);
}
const kHp = H("krabulon").hp;
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: H("krabulon").id, path: [{ x: H("krabulon").pos.x + 1, y: H("krabulon").pos.y }] });
ok("cursed ground 3/square", H("krabulon").hp === kHp - 3);

// rudy's Bulwark needed a banked turn (cooldown 3, starts with 2 tokens)
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("rudy").id, targetKind: "hero", targetId: H("rudy").id });
ok("rudy bulwark", H("rudy").effects.some((e) => e.kind === "baImmune"));
console.log("GAME 2 OK");

// ================================================================= game 3
console.log("=== GAME 3: hex/major_dan/senshi vs ian/olaf/traitor_joe ===");
setup(["hex", "major_dan", "senshi"], ["ian", "olaf", "traitor_joe"]);

// bank ability tokens — hex's and senshi's cooldowns exceed the opening tokens
for (let i = 0; i < 4; i++) {
  step({ type: "endTurn", playerId: "p0" });
  step({ type: "drawCards", playerId: cur() });
  step({ type: "endTurn", playerId: cur() });
}
step({ type: "drawCards", playerId: cur() });

step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("hex").id, pos: { x: H("hex").pos.x, y: H("hex").pos.y + 1 } });
ok("totem placed", s.objects.some((o) => o.type === "totem"));
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("major_dan").id, targetKind: "hero", targetId: H("hex").id });
ok("split shield on hex", H("hex").effects.some((e) => e.kind === "splitShield"));

// senshi burns all AP with 1-square shuffles, then Shadow Returns for free
const senshiStart = { ...H("senshi").pos };
for (let i = 0; i < 4; i++) {
  const back = i % 2 === 0 ? { x: H("senshi").pos.x + 1, y: H("senshi").pos.y } : { x: H("senshi").pos.x - 1, y: H("senshi").pos.y };
  step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: H("senshi").id, path: [back] });
}
ok("senshi out of AP", H("senshi").actionsLeft === 0);
step({ type: "extra", playerId: "p0", pieceKind: "hero", pieceId: H("senshi").id, key: "senshiReturn" });
ok("shadow return to start", H("senshi").pos.x === senshiStart.x && H("senshi").pos.y === senshiStart.y);
ok("ult spent on return", H("senshi").ultimateUsed && H("senshi").ultimateTokens === 0);

// hex possesses ian
step({ type: "ultimate", playerId: "p0", pieceKind: "hero", pieceId: H("hex").id, targetKind: "hero", targetId: H("ian").id });
ok("possession 4 actions", s.turn.possession && s.turn.possession.actionsLeft === 4);
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: H("traitor_joe").id });
ok("possessed ian attacked his own team (45-10)", H("traitor_joe").hp === 35);
ok("possession 3 left", s.turn.possession.actionsLeft === 3);
step({ type: "endTurn", playerId: "p0" });
ok("possession cleared", !s.turn.possession);

step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  // traitor joe BA on major_dan -> major_dan halves it (4) -> flows into hex's
  // pool -> split shield on the pool halves again (2 to the pool, 2 back to joe)
  const poolBefore = H("hex").hp;
  step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("traitor_joe").id, targetKind: "hero", targetId: H("major_dan").id });
  ok("pool: major_dan untouched (50)", H("major_dan").hp === 50);
  ok("pool: split shield halves it (hex -2)", H("hex").hp === poolBefore - 2);
  ok("split shield: joe took 2 back (33)", H("traitor_joe").hp === 33);
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("olaf").id });
  ok("deep sleep: stunned + allies armored", H("olaf").effects.some((e) => e.kind === "stun") && H("traitor_joe").effects.some((e) => e.kind === "armorAdd"));
  step({ type: "endTurn", playerId: "p1" });
}

// p0 turn 2: wake olaf with a basic attack
step({ type: "drawCards", playerId: cur() });
walkTo("senshi", { x: H("olaf").pos.x, y: H("olaf").pos.y + 1 });
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("senshi").id, targetKind: "hero", targetId: H("olaf").id });
ok("olaf woke enraged (+5 BA, +2 move)", H("olaf").effects.some((e) => e.kind === "ba" && e.value === 5) && !H("olaf").flags.sleeping);
console.log("GAME 3 OK");

// ================================================================= game 4 (event cancel, unit-style)
console.log("=== GAME 4: uno event cancel ===");
setup(["uno", "frost", "rudy"], ["ramses", "telly", "hex"]);
// hand the turn to p1 so the ZOE is drawn on THEIR turn (Uno's cancel is
// offered to the OTHER team's Uno), then force the draw with a ready Uno
step({ type: "endTurn", playerId: "p0" });
const uno = H("uno");
s.heroes[uno.id].tacticalTokens = 3;
s.deck = ["zoe"];
s.discard = [];
s.turn.step = "draw";
step({ type: "drawCards", playerId: cur() });
ok("cancel offered to p0", s.pendingChoice && s.pendingChoice.type === "options" && s.pendingChoice.playerId === "p0");
step({ type: "chooseOption", playerId: "p0", choiceKey: "cancel" });
ok("zone NOT created", s.zoeZones.length === 0);
ok("uno tactical spent", H("uno").tacticalTokens === 0 && H("uno").tacticalUsed);
ok("card discarded", s.discard.includes("zoe"));
console.log("GAME 4 OK");

// ================================================================= game 5 (setup rules + roster + movement)
console.log("=== GAME 5: roster, draft, placement, movement, dice ===");
s = createGame({
  players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }],
  zoeCards: 0,
  heroOverrides: [{ heroId: "ian", hp: 99, movement: 9, range: 7, baType: "fixed", baValue: 20, tacticalName: "Zippy" }]
});
const ianDef5 = s.catalog.heroes.find((h) => h.id === "ian");
ok("roster overrides apply to a new game", ianDef5.hp === 99 && ianDef5.movement === 9 && ianDef5.baDamage.value === 20 && ianDef5.tactical.name === "Zippy");
ok("removed heroes are not playable", !s.catalog.heroes.some((h) => ["doppelganger", "oathsmith", "howey", "jitter", "emerson"].includes(h.id)));

step({ type: "rollFirstDraft", playerId: "p0" });
step({ type: "draftPick", playerId: s.draft.order[0], defId: "ian" });
const dup = applyAction(s, { type: "draftPick", playerId: s.draft.order[s.draft.pickNo], defId: "ian" });
ok("a drafted hero cannot be picked by another team", !dup.ok);
ok("dice rolls are recorded for the board", s.rolls.length > 0);
let gd = 0;
while (s.phase === "draft" && gd++ < 20) {
  const who = s.draft.order[s.draft.pickNo];
  const taken = new Set(Object.values(s.heroes).map((h) => h.defId));
  step({ type: "draftPick", playerId: who, defId: s.draft.pool.find((id) => !taken.has(id)) });
}
const slot5 = s.heroes[s.placement.sequence[s.placement.index]];
const mine5 = Object.values(s.heroes).filter((h) => h.playerId === slot5.playerId && !h.pos);
const chosen5 = mine5[1] || mine5[0];
step({ type: "placeHero", playerId: slot5.playerId, heroId: chosen5.id, x: 2, y: 2 });
ok("the owner chooses which hero to place", s.heroes[chosen5.id].pos && s.heroes[chosen5.id].pos.x === 2);
let gp = 0;
while (s.phase === "placement" && gp++ < 30) {
  const sl = s.heroes[s.placement.sequence[s.placement.index]];
  const free = Object.values(s.heroes).filter((h) => h.playerId === sl.playerId && !h.pos);
  let spot = null;
  for (let x = 0; x < BOARD_W && !spot; x++)
    for (let y = 0; y < BOARD_H && !spot; y++) {
      if (blocked(x, y)) continue;
      if (Object.values(s.heroes).some((h) => h.pos && h.pos.x === x && h.pos.y === y)) continue;
      spot = { x, y };
    }
  step({ type: "placeHero", playerId: sl.playerId, heroId: free[0].id, x: spot.x, y: spot.y });
}
if (cur() !== "p0") {
  step({ type: "drawCards", playerId: cur() });
  step({ type: "endTurn", playerId: cur() });
}
step({ type: "drawCards", playerId: cur() });
const diagHero = Object.values(s.heroes).find((h) => h.playerId === "p0" && h.pos);
const dFrom = { ...diagHero.pos };
const dTo = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
  .map(([dx, dy]) => ({ x: dFrom.x + dx, y: dFrom.y + dy }))
  .find((q) => !blocked(q.x, q.y) && q.x >= 0 && q.y >= 0 && q.x < BOARD_W && q.y < BOARD_H);
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: diagHero.id, path: [dTo] });
ok("a diagonal step costs the same as a straight one", s.heroes[diagHero.id].pos.x === dTo.x && s.heroes[diagHero.id].actionsLeft === 3);
console.log("GAME 5 OK");
console.log("ALL SIMULATION CHECKS PASSED");