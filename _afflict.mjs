import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";
import { EVENT_EFFECTS } from "./base44/shared/skleggle/events.js";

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

function setup(p0Pool, p1Pool) {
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
  s.deck = [];
  s.discard = [];
  return s;
}

const cur = () => s.players[s.turn.playerIndex].id;
const toTurnOf = (playerId) => {
  let guard = 0;
  while (cur() !== playerId && guard++ < 8) {
    settle();
    if (s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
    settle();
    step({ type: "endTurn", playerId: cur() });
  }
  if (s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
  settle();
};
const byDef = (id) => Object.values(s.heroes).find((h) => h.defId === id);

// deterministic dice: every roll comes up 1
const realRandom = Math.random;
Math.random = () => 0;

// ---------------------------------------------------------------- Meteor Shower
{
  setup(["crazy_eyes", "oakley", "ian"], ["monk_clazo", "rudy", "apollo"]);
  const clazo = byDef("monk_clazo");
  const rudy = byDef("rudy");
  const hp = { clazo: clazo.hp, rudy: rudy.hp };
  toTurnOf(clazo.playerId);
  s.turn.step = "draw";
  s.deck = ["meteor_shower"];
  step({ type: "drawCards", playerId: cur() });
  settle();
  ok("Meteor Shower spares the immune character", s.heroes[clazo.id].hp === hp.clazo);
  ok("Meteor Shower still hits everyone else", s.heroes[rudy.id].hp === hp.rudy - 5);
}

// ---------------------------------------------------------------- Gas Leak
{
  setup(["crazy_eyes", "oakley", "ian"], ["monk_clazo", "rudy", "apollo"]);
  const clazo = byDef("monk_clazo");
  const rudy = byDef("rudy");
  const hp = { clazo: clazo.hp, rudy: rudy.hp };
  toTurnOf(clazo.playerId);
  s.turn.step = "draw";
  s.deck = ["gas_leak"];
  step({ type: "drawCards", playerId: cur() });
  settle();
  ok("Gas Leak spares the immune character", s.heroes[clazo.id].hp === hp.clazo);
  ok("Gas Leak still damages everyone else", s.heroes[rudy.id].hp === hp.rudy - 5);
}

// ---------------------------------------------------------------- Thunderstorm
{
  setup(["crazy_eyes", "oakley", "ian"], ["monk_clazo", "rudy", "apollo"]);
  const clazo = byDef("monk_clazo");
  const rudy = byDef("rudy");
  const hp = { clazo: clazo.hp, rudy: rudy.hp };
  toTurnOf(clazo.playerId);
  s.turn.step = "draw";
  s.deck = ["thunderstorm"];
  step({ type: "drawCards", playerId: cur() });
  settle();
  ok("Thunderstorm spares the immune character", s.heroes[clazo.id].hp === hp.clazo);
  ok("Thunderstorm still hits everyone else", s.heroes[rudy.id].hp === hp.rudy - 5);
  ok(
    "Thunderstorm's movement lock skips the immune character",
    !(s.heroes[clazo.id].effects || []).some((e) => e.kind === "moveMult") &&
      (s.heroes[rudy.id].effects || []).some((e) => e.kind === "moveMult")
  );
}

// ---------------------------------------------------------------- Poop Your Pants
{
  setup(["crazy_eyes", "oakley", "ian"], ["monk_clazo", "rudy", "apollo"]);
  const clazo = byDef("monk_clazo");
  toTurnOf(clazo.playerId);
  const before = s.heroes[clazo.id].actionsLeft;
  EVENT_EFFECTS.poop_your_pants({}, s);
  const pc = s.pendingChoice;
  ok("Poop Your Pants asks its question", !!pc);
  step({ type: "chooseOption", playerId: pc.playerId, choiceKey: clazo.id });
  ok("Poop Your Pants cannot cost the immune character actions", s.heroes[clazo.id].actionsLeft === before);
}

// ---------------------------------------------------------------- Lightning Strike
{
  setup(["crazy_eyes", "oakley", "ian"], ["monk_clazo", "rudy", "apollo"]);
  const clazo = byDef("monk_clazo");
  const hp = clazo.hp;
  toTurnOf(clazo.playerId === "p0" ? "p1" : "p0");
  EVENT_EFFECTS.lightning_strike({}, s);
  const pc = s.pendingChoice;
  ok("Lightning Strike asks for a target", !!pc);
  step({ type: "chooseOption", playerId: pc.playerId, choiceKey: clazo.id });
  ok("Lightning Strike cannot hurt the immune character", s.heroes[clazo.id].hp === hp);
  ok("Lightning Strike does not stop them equipping", !s.heroes[clazo.id].flags.noEquip);
}

// ---------------------------------------------------------------- targeted abilities refuse an immune target
{
  setup(["ambrosia", "ian", "oakley"], ["monk_clazo", "rudy", "apollo"]);
  const amb = byDef("ambrosia");
  const clazo = byDef("monk_clazo");
  toTurnOf(amb.playerId);
  s.heroes[amb.id].tacticalTokens = 9;
  s.heroes[amb.id].actionsLeft = 4;
  const r = applyAction(s, { type: "tactical", playerId: amb.playerId, pieceKind: "hero", pieceId: amb.id, targetKind: "hero", targetId: clazo.id });
  ok("Blade Bind refuses an immune target", !r.ok && /immune to negative afflictions/.test(r.error));
}

// ---------------------------------------------------------------- Flashbang skips the immune character
{
  setup(["the_inspector", "ian", "oakley"], ["monk_clazo", "rudy", "apollo"]);
  const insp = byDef("the_inspector");
  const clazo = byDef("monk_clazo");
  const rudy = byDef("rudy");
  toTurnOf(insp.playerId);
  s.heroes[insp.id].ultimateTokens = 9;
  s.heroes[insp.id].actionsLeft = 4;
  step({ type: "ultimate", playerId: insp.playerId, pieceKind: "hero", pieceId: insp.id, pos: { x: clazo.pos.x, y: clazo.pos.y } });
  settle();
  ok(
    "Flashbang silences everyone but the immune character",
    !(s.heroes[clazo.id].effects || []).some((e) => e.kind === "abilityLock") &&
      (s.heroes[rudy.id].effects || []).some((e) => e.kind === "abilityLock")
  );
}

// ---------------------------------------------------------------- Pollen Burst spares the immune character
{
  setup(["oakley", "ian", "ambrosia"], ["monk_clazo", "rudy", "apollo"]);
  const oak = byDef("oakley");
  const clazo = byDef("monk_clazo");
  const rudy = byDef("rudy");
  toTurnOf(oak.playerId);
  s.heroes[oak.id].ultimateTokens = 9;
  s.heroes[oak.id].actionsLeft = 4;
  s.objects.push({ id: "oFlower", type: "flower", playerId: oak.playerId, ownerId: oak.id, x: 0, y: 0, hp: 3 });
  clazo.pos = { x: oak.pos.x + 2, y: oak.pos.y };
  rudy.pos = { x: oak.pos.x + 3, y: oak.pos.y };
  const hp = { clazo: clazo.hp, rudy: rudy.hp };
  step({ type: "ultimate", playerId: oak.playerId, pieceKind: "hero", pieceId: oak.id });
  settle();
  ok("Pollen Burst spares the immune character", s.heroes[clazo.id].hp === hp.clazo);
  ok("Pollen Burst still hits everyone else", s.heroes[rudy.id].hp === hp.rudy - 9);
}

// ---------------------------------------------------------------- Stun Gun + Better Luck Next Time
{
  setup(["ian", "oakley", "ambrosia"], ["monk_clazo", "rudy", "apollo"]);
  const ianId = byDef("ian").id;
  const clazoId = byDef("monk_clazo").id;
  const rudyId = byDef("rudy").id;
  toTurnOf(byDef("ian").playerId);
  s.heroes[ianId].pos = { x: 5, y: 5 };
  s.heroes[clazoId].pos = { x: 6, y: 5 };
  s.heroes[rudyId].pos = { x: 5, y: 6 };
  s.heroes[ianId].flags.stunGun = true;
  s.heroes[ianId].upgrades = ["better_luck_next_time"];
  s.heroes[clazoId].ultimateTokens = 3;
  s.heroes[rudyId].ultimateTokens = 3;
  s.heroes[ianId].actionsLeft = 4;
  step({ type: "basicAttack", playerId: s.players[s.turn.playerIndex].id, pieceKind: "hero", pieceId: ianId, targetKind: "hero", targetId: clazoId });
  settle();
  ok("Stun Gun cannot stun the immune character", !(s.heroes[clazoId].effects || []).some((e) => e.kind === "stun"));
  ok("Stun Gun keeps its charge against an immune target", s.heroes[ianId].flags.stunGun === true);
  ok("Better Luck Next Time cannot strip an immune character's token", s.heroes[clazoId].ultimateTokens === 3);
  s.heroes[ianId].basicAttackUsed = false;
  s.heroes[ianId].actionsLeft = 4;
  step({ type: "basicAttack", playerId: s.players[s.turn.playerIndex].id, pieceKind: "hero", pieceId: ianId, targetKind: "hero", targetId: rudyId });
  settle();
  ok("Stun Gun still stuns everyone else", (s.heroes[rudyId].effects || []).some((e) => e.kind === "stun"));
  ok("Better Luck Next Time still strips everyone else's token", s.heroes[rudyId].ultimateTokens === 2);
}

Math.random = realRandom;
console.log("ALL AFFLICTION CHECKS PASSED");