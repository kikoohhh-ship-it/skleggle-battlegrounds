import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
let gA = 0;
const settleLast = () => {
  while (s.pendingChoice && s.pendingChoice.type === "options" && gA++ < 40) {
    const pc = s.pendingChoice;
    const r = applyAction(s, { type: "chooseOption", playerId: pc.playerId, choiceKey: pc.options[pc.options.length - 1].key });
    if (!r.ok) break;
    s = r.state;
  }
};
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) { console.log("FAIL:", JSON.stringify(a).slice(0, 140), "->", r.error); process.exit(1); }
  s = r.state;
  return r.state;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);

s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
step({ type: "rollFirstDraft", playerId: "p0" });
const pools = { p0: ["traitor_joe", "henry", "krabulon"], p1: ["ambrosia", "crazy_eyes", "blood_moon"] };
let g = 0;
while (s.phase === "draft" && g++ < 20) {
  const who = s.draft.order[s.draft.pickNo];
  step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
}
const free = [];
for (let x = 0; x < 24; x++) for (let y = 0; y < 16; y++) if (!s.buildings.some((bb) => x >= bb.x && x < bb.x + bb.w && y >= bb.y && y < bb.y + bb.h)) free.push([x, y]);
const spots = free.filter(([x, y]) => x < 8).concat(free.filter(([x, y]) => x >= 8));
let i = 0;
while (s.phase === "placement") {
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  step({ type: "placeHero", playerId: hero.playerId, x: spots[i][0], y: spots[i][1] });
  i++;
}
if (s.players[s.turn.playerIndex].id !== "p0") { step({ type: "drawCards", playerId: s.players[s.turn.playerIndex].id }); settleLast(); step({ type: "endTurn", playerId: s.players[s.turn.playerIndex].id }); settleLast(); }

s.deck = s.deck.filter((c) => c !== "dig_deeper");
s.deck.push("dig_deeper");
step({ type: "drawCards", playerId: "p0" });
const eq = s.pendingChoice && s.pendingChoice.options.find((o) => o.label.startsWith("Traitor Joe"));
step({ type: "chooseOption", playerId: "p0", choiceKey: eq.key });
settleLast();
console.log("pending after draw:", s.pendingChoice && s.pendingChoice.prompt);
console.log("joe upgrades:", JSON.stringify(H("traitor_joe").upgrades));
// finish p0 turn, p1 turn, back to p0
step({ type: "endTurn", playerId: "p0" });
settleLast();
step({ type: "drawCards", playerId: "p1" });
settleLast();
step({ type: "endTurn", playerId: "p1" });
settleLast();
step({ type: "drawCards", playerId: "p0" });
settleLast();
console.log("joe actionsLeft:", H("traitor_joe").actionsLeft);