import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

let s;
const step = (a) => {
  const r = applyAction(s, a);
  if (!r.ok) { console.log("FAIL:", JSON.stringify(a).slice(0, 160), "->", r.error); process.exit(1); }
  s = r.state;
};
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;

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
const spots = free.filter(([x]) => x < 8).concat(free.filter(([x]) => x >= 8));
let i = 0;
while (s.phase === "placement") {
  const h = s.heroes[s.placement.sequence[s.placement.index]];
  step({ type: "placeHero", playerId: h.playerId, x: spots[i][0], y: spots[i][1] });
  i++;
}
const clearChoices = () => {
  let n = 0;
  while (s.pendingChoice && n++ < 30) {
    const pc = s.pendingChoice;
    const opt = pc.options.find((o) => /Leave|Keep|Done|Send|^skip$/i.test(o.label)) || pc.options[pc.options.length - 1];
    step({ type: "chooseOption", playerId: pc.playerId, choiceKey: opt.key });
  }
};
clearChoices();

const henry = H("henry");
henry.upgrades = ["rival"];
henry.flags.rivalId = H("ambrosia").id;
console.log("rival set on henry ->", henry.flags.rivalId === H("ambrosia").id);

if (cur() !== "p0") { step({ type: "drawCards", playerId: cur() }); clearChoices(); step({ type: "endTurn", playerId: cur() }); }
clearChoices();
const joe = H("traitor_joe");
joe.upgrades = ["juggernaut"];
console.log("before: joe", joe.upgrades, "krab", H("krabulon").upgrades);
step({ type: "endTurn", playerId: "p0" });
clearChoices();
step({ type: "drawCards", playerId: cur() });
clearChoices();
step({ type: "endTurn", playerId: cur() });
console.log("quartermaster prompt:", s.pendingChoice && s.pendingChoice.prompt);
step({ type: "chooseOption", playerId: s.pendingChoice.playerId, choiceKey: "move" });
console.log("pick options:", s.pendingChoice.options.map((o) => o.label));
const cardOpt = s.pendingChoice.options.find((o) => o.label.includes("Traitor Joe"));
step({ type: "chooseOption", playerId: "p0", choiceKey: cardOpt.key });
console.log("target prompt:", s.pendingChoice.prompt, "->", s.pendingChoice.options.map((o) => o.label));
const tgt = s.pendingChoice.options.find((o) => o.label === "Krabulon");
step({ type: "chooseOption", playerId: "p0", choiceKey: tgt.key });
console.log("after move: joe", H("traitor_joe").upgrades, "krab", H("krabulon").upgrades);
step({ type: "chooseOption", playerId: "p0", choiceKey: "done" });
step({ type: "drawCards", playerId: "p0" });
clearChoices();
step({ type: "endTurn", playerId: "p0" });
clearChoices();
console.log("after turn end: joe", H("traitor_joe").upgrades, "krab", H("krabulon").upgrades);

s.deck = s.deck.filter((c) => c !== "gas_leak");
s.deck.push("gas_leak");
step({ type: "drawCards", playerId: cur() });
clearChoices();
console.log("gas objects:", JSON.stringify((s.objects || []).filter((o) => o.type === "gas")));
step({ type: "endTurn", playerId: cur() });
clearChoices();
s.deck = s.deck.filter((c) => c !== "inequivalent_exchange");
s.deck.push("inequivalent_exchange");
step({ type: "drawCards", playerId: cur() });
clearChoices();
console.log("announcement:", JSON.stringify(s.announcement));
console.log("gas after a turn:", JSON.stringify((s.objects || []).filter((o) => o.type === "gas")));