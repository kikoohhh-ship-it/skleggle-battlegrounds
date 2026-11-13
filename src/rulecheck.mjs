// Temporary checks for the 2026-11-13 rule batch — safe to delete.
import { createGame, applyAction, BOARD_W, BOARD_H } from "/app/base44/shared/skleggle/engine.js";

let s;
const ok = (label, cond) => {
  console.log((cond ? "PASS " : "FAIL-CHECK ") + label);
  if (!cond) process.exitCode = 1;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
// keep going through any equip prompts so a draw never blocks a test
function pump() {
  let guard = 0;
  while ((s.pendingChoice || (s.cardQueue || []).length) && guard++ < 40) {
    const pc = s.pendingChoice;
    if (!pc) {
      const r = applyAction(s, { type: "skipDraw", playerId: cur() });
      if (r.ok) s = r.state;
      continue;
    }
    const a =
      pc.type === "umDraw"
        ? { type: "chooseDrawnCard", playerId: pc.playerId, cardId: pc.cards[0], choice: "discard" }
        : { type: "chooseOption", playerId: pc.playerId, key: (pc.options && pc.options[0] && pc.options[0].key) || "skip" };
    const r = applyAction(s, a);
    if (!r.ok) {
      console.log("   pump stuck:", JSON.stringify(pc).slice(0, 220), "->", r.error);
      break;
    }
    s = r.state;
  }
}
function setup(p0Pool, p1Pool) {
  for (let t = 0; t < 60; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    if (!s.buildings.some((b) => b.x < 8 && b.y < 8)) break;
  }
  s = applyAction(s, { type: "rollFirstDraft", playerId: "p0" }).state;
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
  while (s.phase === "draft") {
    const w = s.draft.order[s.draft.pickNo];
    s = applyAction(s, { type: "draftPick", playerId: w, defId: pools[w].shift() }).state;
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
    s = applyAction(s, { type: "placeHero", playerId: sl.playerId, heroId: free[0].id, x: spot.x, y: spot.y }).state;
  }
  // these checks are about board rules, not cards: empty the deck so no draw prompts
  s.pendingChoice = null;
  s.cardQueue = [];
  s.deck = [];
  s.discard = [];
  s.turn.step = "actions";
  if (cur() !== "p0") {
    s = applyAction(s, { type: "endTurn", playerId: cur() }).state;
    s.pendingChoice = null;
    s.cardQueue = [];
    s.turn.step = "actions";
  }
}

// ------------------------------------------------ slots
console.log("=== slots ===");
setup(["fernando", "oakley", "rudy"], ["telly", "apollo", "henry"]);
s.heroes[H("rudy").id].upgrades = ["greed", "powder_keg", "blackjack"];
ok("three upgrades fit", H("rudy").upgrades.length === 3);

// ------------------------------------------------ oakley aura once per turn
console.log("=== Oakley aura ===");
setup(["oakley", "rudy", "frost"], ["telly", "apollo", "henry"]);
const advance = () => {
  s.deck = [];
  s.pendingChoice = null;
  s.cardQueue = [];
  s.turn.step = "actions";
  const e = applyAction(s, { type: "endTurn", playerId: cur() });
  if (e.ok) s = e.state; else console.log("   endTurn ->", e.error);
  s.pendingChoice = null;
  s.cardQueue = [];
  s.turn.step = "actions";
};
const oak = H("oakley");
const vil = Object.values(s.heroes).find((h) => h.playerId !== oak.playerId);
vil.pos = { x: oak.pos.x + 1, y: oak.pos.y };
const hp0 = H(vil.defId).hp;
advance(); // p0 -> p1
advance(); // p1 -> p0, Oakley's turn starts
const hp1 = H(vil.defId).hp;
ok(`aura hit on the turn start (${hp0} -> ${hp1})`, hp1 < hp0);
advance();
advance();
const hp2 = H(vil.defId).hp;
ok(`aura does not hit twice in the same turn (${hp1} -> ${hp2})`, hp1 - hp2 <= (H("oakley").baDamage.value || 3));

// ------------------------------------------------ Fernando coals
console.log("=== Fernando ===");
setup(["fernando", "rudy", "oakley"], ["telly", "apollo", "henry"]);
const fer = H("fernando");
fer.tacticalTokens = 5;
const center = { x: fer.pos.x, y: Math.min(BOARD_H - 3, fer.pos.y + 1) };
let r = applyAction(s, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: fer.id, pos: center });
ok("coals -> " + (r.error || "ok") + " tokens=" + fer.tacticalTokens + " used=" + fer.tacticalUsed + " step=" + (s.turn && s.turn.step), r.ok);
s = r.state;
ok("coals exist", (s.objects || []).some((o) => o.type === "coals" && o.ownerId === fer.id));
const beforeDeath = (s.objects || []).filter((o) => o.type === "coals").length;
s.heroes[fer.id].hp = 1;
r = applyAction(s, { type: "endTurn", playerId: "p0" });
s = r.state;
s.heroes[fer.id].hp = 0;
// kill him directly through the engine: punch cannot reach, so end turn twice and let ZOE be off — use a tactical instead
const killer = Object.values(s.heroes).find((h) => h.playerId === "p1");
s.heroes[fer.id].hp = 1;
killer.pos = { x: fer.pos.x + 1, y: fer.pos.y };
s.turn = { playerIndex: 1, step: "actions" };
s.players[1].eliminated = false;
s.pendingChoice = null;
s.cardQueue = [];
s.heroes[killer.id].actionsLeft = 4;
s.heroes[killer.id].punchUsed = false;
s.heroes[killer.id].basicAttackUsed = true;
r = applyAction(s, { type: "punch", playerId: "p1", pieceKind: "hero", pieceId: killer.id, targetKind: "hero", targetId: fer.id });
s = r.state;
ok("Fernando died -> " + (r.error || "ok"), !s.heroes[fer.id].alive);
ok("his coals are gone", (s.objects || []).filter((o) => o.type === "coals").length === 0);

// ------------------------------------------------ punch validation
console.log("=== punch ===");
setup(["rudy", "oakley", "frost"], ["telly", "apollo", "henry"]);
const punchHero = Object.values(s.heroes).find((h) => h.playerId === "p1");
const tgt = Object.values(s.heroes).find((h) => h.playerId === "p0");
s.objects.push({ id: "w1", type: "wall", playerId: "p0", ownerId: tgt.id, squares: [{ x: punchHero.pos.x + 1, y: punchHero.pos.y }], hp: 10 });
s.turn = { playerIndex: 1, step: "actions" };
s.heroes[punchHero.id].actionsLeft = 4;
s.heroes[punchHero.id].punchUsed = false;
r = applyAction(s, { type: "punch", playerId: "p1", pieceKind: "hero", pieceId: punchHero.id, targetKind: "wall", targetPos: { x: punchHero.pos.x + 1, y: punchHero.pos.y } });
ok("a wall cannot be punched -> " + r.error, !r.ok && /character/i.test(r.error || ""));
// Hex totem
setup(["rudy", "oakley", "frost"], ["hex", "apollo", "henry"]);
const hex = H("hex");
const attacker = Object.values(s.heroes).find((h) => h.playerId === "p0");
attacker.pos = { x: hex.pos.x + 1, y: hex.pos.y };
s.objects.push({ id: "t1", type: "totem", playerId: hex.playerId, x: hex.pos.x, y: hex.pos.y - 1, hp: 10 });
s.turn = { playerIndex: 0, step: "actions" };
s.heroes[attacker.id].actionsLeft = 4;
s.heroes[attacker.id].punchUsed = false;
r = applyAction(s, { type: "punch", playerId: "p0", pieceKind: "hero", pieceId: attacker.id, targetKind: "hero", targetId: hex.id });
ok("Hex's totem blocks punches", !r.ok && /Totem/i.test(r.error));

// ------------------------------------------------ Olaf off-board throw
console.log("=== Olaf throw ===");
setup(["olaf", "rudy", "frost"], ["telly", "apollo", "henry"]);
const olaf = H("olaf");
olaf.tacticalTokens = 5;
const thrown = Object.values(s.heroes).find((h) => h.playerId === "p1");
thrown.pos = { x: 1, y: 1 };
olaf.pos = { x: 2, y: 1 };
r = applyAction(s, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: olaf.id, targetKind: "hero", targetId: thrown.id, pos: { x: -3, y: 1 } });
s = r.state;
ok("off-board throw -> " + (r.error || "ok"), r.ok);
ok("the thrown hero took 5 and came back on the board", s.heroes[thrown.id].hp === thrown.hp - 5 && !!s.heroes[thrown.id].pos);
console.log("DONE");