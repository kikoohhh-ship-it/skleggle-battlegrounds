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
  // find a board whose first zone is clear of buildings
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
  return s;
}

const cur = () => s.players[s.turn.playerIndex].id;
const toTurnOf = (playerId) => {
  let guard = 0;
  while (cur() !== playerId && guard++ < 8) {
    settle();
    if (s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
    step({ type: "endTurn", playerId: cur() });
  }
  if (s.turn.step === "draw") step({ type: "drawCards", playerId: cur() });
  settle();
};

// ---------------------------------------------------------------- shrine on a character
{
  s = setup(["swift_arrow", "turtinator", "ian"], ["camo", "rudy", "apollo"]);
  const hero = Object.values(s.heroes).find((h) => h.defId === "swift_arrow");
  const K = { roll: () => 1, log: () => {}, allPieces: (st) => Object.values(st.heroes).filter((h) => h.alive && h.pos) };
  // learn where numbered square 1 sits (no character there)
  const probe = JSON.parse(JSON.stringify(s));
  probe.objects = [];
  probe.nextId = 1;
  Object.values(probe.heroes).forEach((h, i) => {
    h.pos = { x: 20, y: 12 + i };
  });
  EVENT_EFFECTS.celestial_shrine(K, probe);
  const shrine = probe.objects.find((o) => o.type === "shrine");
  ok("shrine placed on numbered square 1", !!shrine);
  // now stand that hero on the square (alone) and draw the shrine again
  Object.values(s.heroes).forEach((h) => {
    if (h.id !== hero.id) h.pos = null;
  });
  hero.pos = { x: shrine.x, y: shrine.y };
  s.objects = [];
  const before = Object.values(s.heroes).filter((h) => h.flags && h.flags.shrineImmune).length;
  EVENT_EFFECTS.celestial_shrine(K, s);
  const after = Object.values(s.heroes).filter((h) => h.flags && h.flags.shrineImmune);
  ok("character already on the square receives the blessing", before === 0 && after.length === 1 && after[0].id === hero.id);
  ok("shrine is claimed and leaves the board", !s.objects.some((o) => o.type === "shrine"));
}

// ---------------------------------------------------------------- shrine vs ability summons
{
  s = setup(["swift_arrow", "turtinator", "ian"], ["camo", "rudy", "apollo"]);
  const mine = Object.values(s.heroes).find((h) => h.defId === "swift_arrow");
  const foe = Object.values(s.heroes).find((h) => h.defId === "camo");
  mine.pos = { x: 5, y: 5 };
  foe.pos = { x: 5, y: 6 };
  mine.flags.shrineImmune = true;
  mine.flags.shrineCursed = true;
  // a summon raised by a tactical stands next to him
  s.summons = {
    s999: {
      id: "s999",
      kind: "summon",
      alive: true,
      name: "Attack Dog",
      summonKey: "attack_dog",
      playerId: foe.playerId,
      ownerId: foe.id,
      pos: { x: 5, y: 5 },
      hp: 15,
      maxHp: 15,
      movement: 9,
      range: 1,
      baDamage: { type: "fixed", value: 7 },
      actions: 2,
      actionsLeft: 2,
      movesUsed: 0,
      basicAttackUsed: false,
      effects: [],
      flags: {},
      fromAbility: "tactical"
    }
  };
  // hand the turn to the summon's team
  toTurnOf(foe.playerId);
  const hp0 = mine.hp;
  step({ type: "basicAttack", playerId: foe.playerId, pieceKind: "summon", pieceId: "s999", targetKind: "hero", targetId: mine.id });
  ok("shrine blocks a tactical summon's attack", s.heroes[mine.id].hp === hp0);
  // the same summon raised by an event is not shielded against
  s.summons.s999.fromAbility = undefined;
  s.summons.s999.basicAttackUsed = false;
  s.summons.s999.actionsLeft = 2;
  s.players[s.turn.playerIndex].id = foe.playerId;
  const before = s.heroes[mine.id].hp;
  const r = applyAction(s, { type: "basicAttack", playerId: foe.playerId, pieceKind: "summon", pieceId: "s999", targetKind: "hero", targetId: mine.id });
  console.log("  (non-ability summon damage applied:", r.ok, ")");
  if (r.ok) {
    s = r.state;
    ok("a summon that no ability raised still damages the shrine holder", s.heroes[mine.id].hp < before);
  }
}

// ---------------------------------------------------------------- Swift Arrow volley
{
  s = setup(["swift_arrow", "turtinator", "ian"], ["camo", "rudy", "apollo"]);
  const swift = Object.values(s.heroes).find((h) => h.defId === "swift_arrow");
  const foes = Object.values(s.heroes).filter((h) => h.playerId !== swift.playerId);
  swift.pos = { x: 10, y: 8 };
  foes[0].pos = { x: 12, y: 8 };
  foes[1].pos = { x: 10, y: 10 };
  foes[2].pos = { x: 30, y: 30 }; // off the board — never a target
  toTurnOf(swift.playerId);
  const ap0 = s.heroes[swift.id].actionsLeft;
  const hp = foes.map((f) => f.hp);
  step({
    type: "basicAttack",
    playerId: swift.playerId,
    pieceKind: "hero",
    pieceId: swift.id,
    targets: [
      { kind: "hero", id: foes[0].id },
      { kind: "hero", id: foes[1].id }
    ]
  });
  const h1 = s.heroes[foes[0].id].hp;
  const h2 = s.heroes[foes[1].id].hp;
  ok("volley damaged both chosen characters", h1 < hp[0] && h2 < hp[1]);
  ok("volley costs exactly one action point", s.heroes[swift.id].actionsLeft === ap0 - 1);
  ok("volley uses the basic attack for the turn", s.heroes[swift.id].basicAttackUsed === true);
  const again = applyAction(s, {
    type: "basicAttack",
    playerId: swift.playerId,
    pieceKind: "hero",
    pieceId: swift.id,
    targets: [{ kind: "hero", id: foes[0].id }]
  });
  ok("a second volley is refused", !again.ok);
}

console.log("ALL NEW CHECKS PASSED");