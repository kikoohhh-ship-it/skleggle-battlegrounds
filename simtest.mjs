import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
const step = (a) => {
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

function setup(p0Pool, p1Pool, spots) {
  s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
  let guard = 0;
  while (s.phase === "draft" && guard++ < 20) {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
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

// ================================================================= game 1
console.log("=== GAME 1: insectus/frost/ian vs camo/hex/telly ===");
setup(["insectus", "frost", "ian"], ["camo", "hex", "telly"],
  [[2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [4, 3]]);

// insectus metamorphosis -> choose +2 BA
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("insectus").id });
ok("insectus pending options", s.pendingChoice && s.pendingChoice.type === "options");
step({ type: "chooseOption", playerId: "p0", choiceKey: "ba" });
ok("insectus +2 BA permanent", H("insectus").effects.some((e) => e.kind === "ba" && e.value === 2));
ok("insectus tokens consumed", H("insectus").tacticalTokens === 0 && H("insectus").tacticalUsed);

// frost blizzard buddy
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("frost").id });
ok("blizzard buddy summoned", Object.values(s.summons).some((m) => m.name === "Blizzard Buddy"));

// ian moves adjacent to camo and punches (3 dmg, shockwave hits hex within 2)
const camoPos = H("camo").pos;
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: camoPos.x, y: camoPos.y + 1 }] });
step({ type: "punch", playerId: "p0", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: H("camo").id });
ok("camo punched 47hp", H("camo").hp === 47);
ok("hex shockwaved 47hp", H("hex").hp === 47);
ok("camo invis debt 3", (H("camo").flags.invisDebt || 0) === 3);

// krabulon water wave — not drafted in this game; use frost ult? keep simple: insectus basic attack camo for damage
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("insectus").id, targetKind: "hero", targetId: H("camo").id });
console.log("  camo hp after insectus BA (6+2=8 -> 39):", H("camo").hp, "debt:", H("camo").flags.invisDebt);
step({ type: "endTurn", playerId: "p0" });

// p1: camo vanish (needs 12 debt — only 11 so far, expect disabled)
step({ type: "drawCards", playerId: cur() });
ok("camo charges 0", (H("camo").flags.invisCharges || 0) === 0);
expectFail({ type: "extra", playerId: "p1", pieceKind: "hero", pieceId: H("camo").id, key: "camoVanish" });

// hex totem + possession of ian
step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("hex").id, pos: { x: H("hex").pos.x, y: H("hex").pos.y + 1 } });
ok("totem placed", s.objects.some((o) => o.type === "totem"));
step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("hex").id, targetKind: "hero", targetId: H("ian").id });
ok("possession active", s.turn.possession && s.turn.possession.heroId === H("ian").id && s.turn.possession.actionsLeft === 4);

// possessed ian moves and attacks frost (his own team — allowed while possessed)
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, path: [{ x: H("ian").pos.x, y: H("ian").pos.y }] });
step({ type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, targetKind: "hero", targetId: H("frost").id });
ok("possessed attack hit frost 45hp", H("frost").hp === 55 - 10);
ok("possession 2 left", s.turn.possession.actionsLeft === 2);
// possessed ian uses his own tactical (Sprint) without spending his tokens
const ianTok = H("ian").tacticalTokens;
step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("ian").id, pos: { x: H("ian").pos.x + 5, y: H("ian").pos.y } });
ok("possessed sprint, tokens unspent", H("ian").tacticalTokens === ianTok && H("ian").tacticalUsed);
ok("possession 1 left", s.turn.possession.actionsLeft === 1);
step({ type: "endTurn", playerId: "p1" });
ok("possession cleared on end turn", !s.turn.possession);

// telly turn: short hop + warp beam on frost
step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("telly").id, pos: { x: 20, y: 13 } });
  ok("telly hopped", H("telly").pos.x === 20 && H("telly").pos.y === 13);
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("telly").id, targetKind: "hero", targetId: H("frost").id });
  ok("frost warped adjacent to telly", Math.max(Math.abs(H("frost").pos.x - 20), Math.abs(H("frost").pos.y - 13)) <= 1);
  ok("frost took 5 warp damage", H("frost").hp === 45 - 5);
  step({ type: "endTurn", playerId: "p1" });
}

console.log("GAME 1 OK");

// ================================================================= game 2
console.log("=== GAME 2: rudy/henry/krabulon vs ambrosia/crazy_eyes/blood_moon ===");
setup(["rudy", "henry", "krabulon"], ["ambrosia", "crazy_eyes", "blood_moon"],
  [[2, 2], [3, 2], [4, 2], [2, 3], [3, 3], [4, 3]]);

// rudy bulwark on himself
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("rudy").id, targetKind: "hero", targetId: H("rudy").id });
ok("rudy shielded", H("rudy").effects.some((e) => e.kind === "baImmune"));

// henry marks ambrosia and attacks her (+2 mark, +3/5 big game hunter)
const ambPos = { ...H("ambrosia").pos };
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
ok("marked", H("henry").flags.markedId === H("ambrosia").id);
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, path: [{ x: ambPos.x, y: ambPos.y - 1 }] });
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
console.log("  ambrosia hp after henry BA (7+2 mark+3 bgh=12 -> 38):", H("ambrosia").hp);
ok("mark+big game bonus applied", H("ambrosia").hp === 50 - 12);

// punching rudy is refused
expectFail({ type: "punch", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("rudy").id });
step({ type: "endTurn", playerId: "p0" });

// p1: ambrosia blade bind on henry, then henry cannot BA ambrosia's team
step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("ambrosia").id, targetKind: "hero", targetId: H("henry").id });
  ok("blade bound", H("henry").effects.some((e) => e.kind === "banBA"));
  step({ type: "endTurn", playerId: "p1" });
}

// p0: henry tries to BA crazy eyes -> refused (blade bound)
step({ type: "drawCards", playerId: cur() });
expectFail({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("crazy_eyes").id });

// krabulon whirlpool: damage + pull
step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("krabulon").id, pos: { x: H("crazy_eyes").pos.x, y: H("crazy_eyes").pos.y } });
console.log("  crazy_eyes after water wave:", H("crazy_eyes").hp, "at", JSON.stringify(H("crazy_eyes").pos));

// p1: crazy eyes curse + frenzy; blood moon grave pull + cursed ground + lifesteal check
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
if (cur() === "p1") {
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("crazy_eyes").id, targetKind: "hero", targetId: H("henry").id });
  ok("henry cursed", H("henry").effects.some((e) => e.kind === "curse"));
  ok("curse initial 5 dmg", H("henry").hp === 38 - 5);
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("crazy_eyes").id });
  ok("frenzy active", H("crazy_eyes").flags.frenzy && H("crazy_eyes").effects.some((e) => e.kind === "moveMult"));
  step({ type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: H("blood_moon").id, targetKind: "hero", targetId: H("krabulon").id });
  ok("cursed ground on krabulon", H("krabulon").effects.some((e) => e.kind === "cursedGround"));
  step({ type: "endTurn", playerId: "p1" });
}

// p0: krabulon moves — cursed ground charges 3/square
step({ type: "drawCards", playerId: cur() });
const kHp = H("krabulon").hp;
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: H("krabulon").id, path: [{ x: H("krabulon").pos.x + 1, y: H("krabulon").pos.y }] });
ok("cursed ground 3 dmg per square", H("krabulon").hp === kHp - 3);

// ambrosia heal ally (extra action)
const ceHp = H("crazy_eyes").hp;
step({ type: "extra", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, key: "ambrosiaHeal" });
console.log("GAME 2 OK (heal-extra belongs to ambrosia only; expected rejection above if any)");