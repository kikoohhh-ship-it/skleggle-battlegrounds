import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s = createGame({ players: [{ name: "A", color: "red" }, { name: "B", color: "blue" }], zoeCards: 0 });
s = applyAction(s, { type: "rollFirstDraft", playerId: "p0" }).state;
let guard = 0;
while (s.phase === "draft" && guard++ < 40) {
  const cur = s.draft.order[s.draft.pickNo];
  const picked = Object.values(s.heroes).filter((h) => h.playerId === cur).map((h) => h.defId);
  let pick = s.draft.pool[0];
  if (cur === "p0" && !picked.includes("ramses") && s.draft.pool.includes("ramses")) pick = "ramses";
  if (cur === "p1" && !picked.includes("apollo") && s.draft.pool.includes("apollo")) pick = "apollo";
  s = applyAction(s, { type: "draftPick", playerId: cur, defId: pick }).state;
}
while (s.phase === "placement") {
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  const pos = hero.playerId === "p0" ? { x: 2, y: 2 } : { x: 8, y: 8 };
  s = applyAction(s, { type: "placeHero", playerId: hero.playerId, heroId: hero.id, ...pos }).state;
}
s.turn = { playerIndex: s.players.findIndex((p) => p.id === "p0"), step: "actions" };
const ramPiece = Object.values(s.heroes).find((h) => h.defId === "ramses");
ramPiece.actionsLeft = 4;
ramPiece.basicAttackUsed = false;
s.deck = [];
s.discard = [];
s.buildings = [];
const ram = Object.values(s.heroes).find((h) => h.defId === "ramses");
const ap = Object.values(s.heroes).find((h) => h.playerId !== "p0");
ap.pos = { x: 5, y: 2 };
const hp0 = ap.hp;
const ba0 = ram.baDamage.value;
const r = applyAction(s, {
  type: "movePath",
  playerId: "p0",
  pieceKind: "hero",
  pieceId: ram.id,
  path: [{ x: 3, y: 2 }, { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }]
});
if (!r.ok) console.log("ERR", r.error);
const r2 = r.state.heroes[ram.id];
const a2 = r.state.heroes[ap.id];
console.log("apollo hp", hp0, "->", a2.hp, "| ramses ba", ba0, "->", r2.baDamage.value, "| actions", r2.actionsLeft);
console.log(a2.hp < hp0 && r2.baDamage.value > ba0 ? "PASS" : "FAIL");