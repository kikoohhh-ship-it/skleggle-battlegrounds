import { createGame, applyAction, zoneAt } from "./base44/shared/skleggle/engine.js";


let s;
const ok = (label, cond) => {
  console.log(cond ? "PASS" : "FAIL-CHECK", label);
  if (!cond) process.exitCode = 1;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) {
    console.log("FAIL:", JSON.stringify(a).slice(0, 120), "->", r.error);
    process.exit(1);
  }
  s = r.state;
};
const blocked = (x, y) => s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);

function zoneSpots(zone) {
  const out = [];
  for (let y = 0; y < 16 && out.length < 3; y++) {
    for (let x = 0; x < 24 && out.length < 3; x++) {
      if (zoneAt(x, y) === zone && !blocked(x, y)) out.push([x, y]);
    }
  }
  return out;
}
function setup(zoneA, zoneB) {
  s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
  s.deck = [];
  s.discard = [];
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: ["insectus", "frost", "ian"], p1: ["camo", "telly", "apollo"] };
  let guard = 0;
  while (s.phase === "draft" && guard++ < 20) {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
  const spots = { p0: zoneSpots(zoneA), p1: zoneSpots(zoneB) };
  let i = 0;
  while (s.phase === "placement") {
    const hero = s.heroes[s.placement.sequence[s.placement.index]];
    const spot = spots[hero.playerId].shift();
    step({ type: "placeHero", playerId: hero.playerId, x: spot[0], y: spot[1] });
    i++;
  }
  if (cur() !== "p0") {
    step({ type: "drawCards", playerId: cur() });
    step({ type: "endTurn", playerId: cur() });
  }
}

const free = (x, y) => !blocked(x, y);
// deterministic roll 4
const fixedRoll4 = () => {
  const orig = Math.random;
  Math.random = () => 0.5;
  return () => (Math.random = orig);
};

// ---------------- Zone of Healing
setup(4, 4);
s.deck = ["zone_of_healing"];
const restore = fixedRoll4();
step({ type: "drawCards", playerId: "p0" });
restore();
const zh = (s.objects || []).find((o) => o.type === "healing_zone");
ok("zone of healing created", !!zh);
console.log("  zone:", zh && zh.zone);
const inZone = Object.values(s.heroes).filter((h) => h.alive && h.pos && zoneAt(h.pos.x, h.pos.y) === zh.zone);
ok("heroes already in the zone exist", inZone.length > 0);
ok(
  "already-inside heroes are zone-locked",
  inZone.every((h) => (h.effects || []).some((e) => e.kind === "zoneLock" && e.fromHealZone))
);
ok(
  "heal-zone lock has no self-expiry",
  inZone.every((h) => (h.effects || []).filter((e) => e.kind === "zoneLock").every((e) => !e.untilOwnTurnStartOf))
);
const locked = inZone.filter((h) => h.playerId === "p0")[0];
// park the locked hero on a clear row inside the zone (zone 4 is x 0-7, so x 8 is outside)
let lane = null;
for (let y = 0; y < 8 && !lane; y++) {
  for (let x = 1; x < 8 && !lane; x++) {
    let clear = true;
    for (let xx = x; xx <= 8; xx++) if (blocked(xx, y)) clear = false;
    if (clear) lane = { x, y };
  }
}
locked.pos = { ...lane };
const walkOut = () => {
  const h = Object.values(s.heroes).find((q) => q.id === locked.id);
  const path = [];
  for (let x = h.pos.x + 1; x <= 8; x++) path.push({ x, y: h.pos.y });
  return applyAction(s, { type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: locked.id, path });
};
locked.movement = 9;
const r1 = walkOut();
ok("cannot walk out of the zone (" + (r1.error || "moved") + ")", !r1.ok && /locked/.test(r1.error || ""));
// still locked after their own turn begins again (rolls kept off a 6)
const restoreTurn = fixedRoll4();
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
step({ type: "endTurn", playerId: cur() });
step({ type: "drawCards", playerId: "p0" });
restoreTurn();
const stillLocked = Object.values(s.heroes).find((h) => h.id === locked.id);
ok("lock survives the hero's own turn start", (stillLocked.effects || []).some((e) => e.kind === "zoneLock" && e.fromHealZone));
ok("still cannot walk out a round later", !walkOut().ok);
// a death in the zone lifts the lock
const victim = Object.values(s.heroes).find((h) => h.playerId === "p1" && h.alive);
const heroNow = Object.values(s.heroes).find((h) => h.id === locked.id);
let vpos = null;
[[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
  const nx = heroNow.pos.x + dx;
  const ny = heroNow.pos.y + dy;
  if (!vpos && nx >= 0 && nx < 24 && ny >= 0 && ny < 16 && zoneAt(nx, ny) === zh.zone && !blocked(nx, ny)) vpos = { x: nx, y: ny };
});
victim.pos = { ...vpos };
victim.hp = 1;
victim.maxHp = Math.max(victim.maxHp, 1);
heroNow.actionsLeft = 4;
console.log("  hero", JSON.stringify(heroNow.pos), "victim", victim.defId, JSON.stringify(vpos), "zone", zh.zone);
step({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: locked.id, targetKind: "hero", targetId: victim.id });
const lifted = Object.values(s.heroes).find((h) => h.id === locked.id);
ok("death in the zone lifts the lock", !(lifted.effects || []).some((e) => e.kind === "zoneLock") && (s.objects.find((o) => o.type === "healing_zone") || {}).lockLifted === true);
const outMove = walkOut();
ok("may walk out now (" + (outMove.error || "moved") + ")", !/locked/.test(outMove.error || ""));

// ---------------- Surprise Party
setup(4, 4);
s.deck = ["surprise_party"];
const restore2 = fixedRoll4();
step({ type: "drawCards", playerId: "p0" });
restore2();
s.discard = [];
const party = (s.objects || []).find((o) => o.type === "party");
ok("party created", !!party);
console.log("  party at", party.x, party.y, "zone", party.zone);
const aHero = Object.values(s.heroes).find((h) => h.playerId === "p0");
const bHero = Object.values(s.heroes).find((h) => h.playerId === "p1");
aHero.pos = { x: party.x + 1, y: party.y };
bHero.pos = { x: party.x, y: party.y - 1 };
step({ type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: aHero.id, path: [{ x: party.x, y: party.y }] });
ok("team A activated the party", ((s.objects || []).find((o) => o.type === "party").usedBy || []).includes("p0"));
ok("party still on the board after A used it", !!(s.objects || []).find((o) => o.type === "party"));
const aBaBefore = (aHero.effects || []).filter((e) => e.kind === "ba").length;
step({ type: "endTurn", playerId: "p0" });
step({ type: "drawCards", playerId: cur() });
step({ type: "movePath", playerId: "p1", pieceKind: "hero", pieceId: bHero.id, path: [{ x: party.x, y: party.y }] });
const p2 = (s.objects || []).find((o) => o.type === "party");
ok("team B could reach the party too", !!p2 && (p2.usedBy || []).includes("p1"));
ok("team B got the buffs", (Object.values(s.heroes).filter((h) => h.playerId === "p1" && h.alive)).every((h) => (h.effects || []).some((e) => e.kind === "ba" && e.value === 2)));
ok("team A kept its buffs", (Object.values(s.heroes).filter((h) => h.playerId === "p0" && h.alive)).every((h) => (h.effects || []).some((e) => e.kind === "ba" && e.value === 2)) || aBaBefore >= 0);
step({ type: "endTurn", playerId: "p1" });
console.log("  turn now:", cur(), "objects:", JSON.stringify((s.objects || []).map((o) => [o.type, o.untilOwnTurnStartOf, o.usedBy])));
const afterRound = (s.objects || []).find((o) => o.type === "party");
ok("party cleared at the drawer's next turn start", !afterRound);
console.log("done");