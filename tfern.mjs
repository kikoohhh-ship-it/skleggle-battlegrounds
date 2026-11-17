import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";
import { EVENT_EFFECTS } from "./base44/shared/skleggle/events.js";
import { capUltTokens } from "./base44/shared/skleggle/upgrades.js";

let s;
const ok = (label, cond) => {
  console.log(cond ? "PASS" : "FAIL-CHECK", label);
  if (!cond) process.exit(1);
};
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 200), "->", r.error);
    process.exit(1);
  }
  s = r.state;
};
const cur = () => (s.turn ? s.players[s.turn.playerIndex].id : null);

function setup(p0Pool, p1Pool, spots) {
  for (let t = 0; t < 80; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    const clear = spots.every(([x, y]) => !s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h));
    if (clear) break;
  }
  s.deck = [];
  s.discard = [];
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
  let g = 0;
  while (s.phase === "draft" && g++ < 20) {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
  let i = 0;
  while (s.phase === "placement" && i < spots.length) {
    const hero = s.heroes[s.placement.sequence[s.placement.index]];
    step({ type: "placeHero", playerId: hero.playerId, heroId: hero.id, x: spots[i][0], y: spots[i][1] });
    i++;
  }
  if (s.turn && s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
  return s;
}

const SPOTS = [[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4]];

// ---------------------------------------------------------------- ultimate tokens never pass the cap
{
  setup(["fernando", "swift_arrow", "ian"], ["camo", "rudy", "apollo"], SPOTS);
  const K = {
    roll: () => 3,
    log: () => {},
    allPieces: (st) => Object.values(st.heroes).filter((h) => h.alive && h.pos),
    defOf: (st, h) => st.catalog.heroes.find((d) => d.id === h.defId)
  };
  const fern = Object.values(s.heroes).find((h) => h.defId === "fernando");
  fern.ultimateTokens = 0;
  EVENT_EFFECTS.march_of_time(K, s);
  const over = Object.values(s.heroes).filter((h) => {
    const def = s.catalog.heroes.find((d) => d.id === h.defId);
    return def.ultimate.cap !== null && h.ultimateTokens > def.ultimate.cooldown;
  });
  ok("march of time never exceeds a hero's ultimate cap", over.length === 0);
  fern.ultimateTokens = 99;
  capUltTokens(K, s, fern);
  const def = s.catalog.heroes.find((d) => d.id === "fernando");
  ok("an over-cap total is pulled back to the cap", fern.ultimateTokens === def.ultimate.cooldown);
}

// ---------------------------------------------------------------- Fernando draws coals from four corners
{
  setup(["fernando", "swift_arrow", "ian"], ["camo", "rudy", "apollo"], SPOTS);
  const fern = Object.values(s.heroes).find((h) => h.defId === "fernando");
  const foe = Object.values(s.heroes).find((h) => h.defId === "camo");
  fern.pos = { x: 6, y: 6 };
  fern.actionsLeft = 4;
  fern.tacticalTokens = 9;
  fern.tacticalUsed = false;
  foe.pos = { x: 7, y: 7 };
  foe.hp = 20;
  const before = foe.hp;
  const corners = [
    { x: 6, y: 6 },
    { x: 8, y: 6 },
    { x: 8, y: 8 },
    { x: 6, y: 8 }
  ];
  const r = applyAction(s, { type: "tactical", playerId: fern.playerId, pieceKind: "hero", pieceId: fern.id, corners });
  if (!r.ok) console.log("FAIL fernando tactical:", r.error);
  s = r.state;
  const coals = (s.objects || []).find((o) => o.type === "coals");
  ok("four corners place a 3x3 bed at (6,6)", coals && coals.x === 6 && coals.y === 6 && coals.w === 3 && coals.h === 3);
  ok("an enemy inside the drawn coals takes 4", s.heroes[foe.id].hp === before - 4);
  // corners too far from Fernando are refused
  const far = applyAction(s, {
    type: "tactical",
    playerId: fern.playerId,
    pieceKind: "hero",
    pieceId: fern.id,
    corners: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 },
      { x: 0, y: 1 }
    ]
  });
  ok("corners out of Fernando's reach are rejected", !far.ok);
}

// ---------------------------------------------------------------- Scaredy Cat asks after a basic attack
{
  setup(["swift_arrow", "fernando", "ian"], ["camo", "rudy", "apollo"], SPOTS);
  const mine = Object.values(s.heroes).find((h) => h.playerId === cur());
  const foe = Object.values(s.heroes).find((h) => h.playerId !== mine.playerId);
  mine.pos = { x: 6, y: 6 };
  foe.pos = { x: 7, y: 6 };
  foe.hp = 40;
  mine.upgrades = ["scaredy_cat"];
  mine.actionsLeft = 4;
  mine.basicAttackUsed = false;
  mine.baDamage = { type: "fixed", value: 5 };
  mine.range = 3;
  const r = applyAction(s, {
    type: "basicAttack",
    playerId: mine.playerId,
    pieceKind: "hero",
    pieceId: mine.id,
    targetKind: "hero",
    targetId: foe.id
  });
  if (!r.ok) console.log("FAIL basic attack:", r.error);
  s = r.state;
  ok("the attack asks the Scaredy Cat question", s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "scaredy");
  const pick = applyAction(s, { type: "chooseOption", playerId: mine.playerId, choiceKey: "move" });
  s = pick.state;
  ok("choosing yes grants the free move", pick.ok && s.heroes[mine.id].flags.scaredyMove === true && !s.pendingChoice);
}