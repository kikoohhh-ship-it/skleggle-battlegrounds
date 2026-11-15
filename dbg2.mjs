import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";
const P0 = ["rudy", "henry", "maggie"], P1 = ["frost", "moji", "grigri"];
let s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
const step = (a) => { const r = applyAction(s, a); if (!r.ok) throw new Error(JSON.stringify(a)+" -> "+r.error); s = r.state; return r; };
step({ type: "rollFirstDraft", playerId: "p0" });
const pools = { p0: [...P0], p1: [...P1] };
while (s.phase === "draft") { const who = s.draft.order[s.draft.pickNo]; step({ type: "draftPick", playerId: who, defId: pools[who].shift() }); }
const free = [];
for (let x = 0; x < 24; x++) for (let y = 0; y < 16; y++) if (!s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) free.push([x, y]);
let i = 0;
while (s.phase === "placement") { const hh = s.heroes[s.placement.sequence[s.placement.index]]; step({ type: "placeHero", playerId: hh.playerId, x: free[i][0], y: free[i][1] }); i++; }
const h = (d) => Object.values(s.heroes).find((x) => x.alive && x.defId === d);
const cur = () => s.players[s.turn.playerIndex].id;
if (cur() !== "p0") { step({ type: "skipDraw", playerId: cur() }); step({ type: "endTurn", playerId: cur() }); }
step({ type: "skipDraw", playerId: "p0" });
const henry = h("henry"), frost = h("frost");
henry.upgrades.push("greed");
frost.upgrades = ["longshot"];
frost.hp = 1;
frost.pos = { x: henry.pos.x + 1, y: henry.pos.y };
const r1 = applyAction(s, { type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: henry.id, targetKind: "hero", targetId: frost.id });
console.log("attack ok:", r1.ok, r1.error);
s = r1.state;
console.log("pc:", JSON.stringify(s.pendingChoice && { about: s.pendingChoice.meta, options: s.pendingChoice.options, prompt: s.pendingChoice.prompt }));
console.log("discard has longshot:", s.discard.includes("longshot"), "frost upgrades:", JSON.stringify(Object.values(s.heroes).find(x=>x.defId==="frost").upgrades));
const r2 = applyAction(s, { type: "chooseOption", playerId: "p0", choiceKey: "0" });
console.log("choice ok:", r2.ok, r2.error);
console.log("henry upgrades:", JSON.stringify(r2.state.heroes[henry.id].upgrades));
