import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";
import { extraActions } from "./base44/shared/skleggle/upgrades.js";

let s;
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) { console.log("FAIL:", JSON.stringify(a).slice(0, 120), "->", r.error); process.exit(1); }
  s = r.state;
  return r.state;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);

function setup(a, b) {
  s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...a], p1: [...b] };
  let g = 0;
  while (s.phase === "draft" && g++ < 20) {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
  // place with explicit spots avoiding buildings
  let i = 0;
  const spots = [[1, 1], [1, 5], [5, 1], [5, 5], [1, 9], [5, 9]];
  while (s.phase === "placement") {
    const hero = s.heroes[s.placement.sequence[s.placement.index]];
    let idx = 0;
    for (; idx < spots.length; idx++) {
      const [x, y] = spots[idx];
      if (!s.buildings.some((bb) => x >= bb.x && x < bb.x + bb.w && y >= bb.y && y < bb.y + bb.h)) break;
    }
    const [x, y] = spots[i % spots.length];
    step({ type: "placeHero", playerId: hero.playerId, x, y });
    i++;
  }
  if (s.players[s.turn.playerIndex].id !== "p0") { step({ type: "drawCards", playerId: s.players[s.turn.playerIndex].id }); step({ type: "endTurn", playerId: s.players[s.turn.playerIndex].id }); }
  step({ type: "drawCards", playerId: "p0" });
}

// ---- Rival
setup(["rudy", "henry", "krabulon"], ["ambrosia", "crazy_eyes", "blood_moon"]);
const rudy = H("rudy");
const amb = H("ambrosia");
rudy.upgrades.push("rival");
rudy.flags.rivalId = amb.id;
// put them next to each other
rudy.pos = { x: 3, y: 3 };
amb.pos = { x: 3, y: 4 };
const before = amb.hp;
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: rudy.id, targetKind: "hero", targetId: amb.id });
const rivalDmg = before - H("ambrosia").hp;
// baseline without rival
const R2 = structuredClone(s);
s = structuredClone(R2);
H("rudy").upgrades = [];
H("rudy").basicAttackUsed = false;
H("rudy").actionsLeft = 4;
const before2 = H("ambrosia").hp;
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("rudy").id, targetKind: "hero", targetId: H("ambrosia").id });
const plainDmg = before2 - H("ambrosia").hp;
console.log("RIVAL dmg:", rivalDmg, "plain:", plainDmg, rivalDmg === plainDmg + 3 ? "PASS" : "FAIL");

// ---- Dig Deeper
s = structuredClone(R2);
const rudy2 = H("rudy");
rudy2.upgrades = ["dig_deeper"];
console.log("extraActions:", extraActions(rudy2));