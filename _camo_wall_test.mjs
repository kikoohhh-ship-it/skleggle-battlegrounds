import { createGame, applyAction } from "./engine/skleggle/engine.js";
import { cornerGap, losBlocked } from "./engine/skleggle/board.js";

let pass = 0, fail = 0;
const ok = (name, cond, extra) => { if (cond) { pass++; console.log("PASS ", name); } else { fail++; console.log("FAIL ", name, extra ?? ""); } };

// --- 1. cornerGap with walls
const s = createGame({ players: [{ name: "A", color: "#f00" }, { name: "B", color: "#00f" }], zoeCards: 0 });
s.buildings = [];
s.objects = [{ id: "w1", type: "wall", squares: [{ x: 5, y: 4 }, { x: 4, y: 5 }] }];
ok("diagonal walls close the corner", cornerGap(s, 4, 4, 5, 5) === true);
ok("unrelated diagonal not blocked", cornerGap(s, 1, 1, 2, 2) === false);
ok("los blocked through wall corner", losBlocked(s, { x: 4, y: 4 }, { x: 5, y: 5 }, false) === true);
ok("los open without walls", losBlocked(s, { x: 10, y: 10 }, { x: 11, y: 11 }, false) === false);

// --- 2. Camo tactical blocked pull must not consume
const g = createGame({ players: [{ name: "A", color: "#f00" }, { name: "B", color: "#00f" }], zoeCards: 0 });
g.buildings = [];
g.objects = [];
g.phase = "playing";
g.draft.firstPlayerId = "p0";
g.turn = { playerIndex: 0, step: "actions" };
g.turnCount = 1;
const mk = (id, defId, playerId, x, y, extra = {}) => {
  g.heroes[id] = {
    id, kind: "hero", alive: true, defId, playerId, name: defId, pos: { x, y },
    hp: 20, maxHp: 20, movement: 5, range: 10, armor: 0, baDamage: { type: "fixed", value: 3 },
    tacticalTokens: 2, ultimateTokens: 1, actionsLeft: 4, movesUsed: 0,
    basicAttackUsed: false, punchUsed: false, baTargets: [], itemUsed: false,
    tacticalUsed: false, ultimateUsed: false, effects: [], zoeStreak: 0, underground: false,
    upgrades: [], items: [], itemId: null, dmgFrom: {}, flags: {}, ...extra
  };
};
mk("h1", "camo", "p0", 6, 6);
mk("h2", "hex", "p1", 9, 6);
g.players[0].heroIds = ["h1"];
g.players[1].heroIds = ["h2"];
g.deck = []; g.discard = [];
// a wall right between them at (7,6) and (8,6)
g.objects = [{ id: "w2", type: "wall", squares: [{ x: 7, y: 6 }, { x: 8, y: 6 }] }];
let r = applyAction(g, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: "h1", targetKind: "hero", targetId: "h2" });
ok("blocked Tongue Grab is rejected", r.ok === false, r.error);
ok("camo keeps his tactical", r.ok === false && g.heroes.h1.tacticalUsed === false && g.heroes.h1.tacticalTokens === 2 && g.heroes.h1.actionsLeft === 4, JSON.stringify({ used: r.state?.heroes.h1.tacticalUsed, tok: r.state?.heroes.h1.tacticalTokens, act: r.state?.heroes.h1.actionsLeft }));

// now clear the wall: pull should work and consume
const g2 = JSON.parse(JSON.stringify(g));
g2.objects = [];
r = applyAction(g2, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: "h1", targetKind: "hero", targetId: "h2" });
ok("open Tongue Grab works", r.ok === true, r.error);
ok("camo spends his tactical when it works", r.ok && r.state.heroes.h1.tacticalUsed === true && r.state.heroes.h1.tacticalTokens === 0);

// adjacent target → no movement, tactical not spent
const g3 = JSON.parse(JSON.stringify(g));
g3.objects = [];
g3.heroes.h2.pos = { x: 7, y: 6 };
r = applyAction(g3, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: "h1", targetKind: "hero", targetId: "h2" });
ok("adjacent target does not cost the tactical", r.ok === false && r.state.heroes.h1.tacticalUsed === false, r.error);

// --- 3. movement blocked diagonally between walls
const m = JSON.parse(JSON.stringify(g));
m.objects = [{ id: "w3", type: "wall", squares: [{ x: 7, y: 6 }, { x: 6, y: 7 }] }];
m.heroes.h1.pos = { x: 6, y: 6 };
m.heroes.h2.pos = { x: 12, y: 6 };
r = applyAction(m, { type: "movePath", playerId: "p0", pieceKind: "hero", pieceId: "h1", path: [{ x: 7, y: 7 }] });
ok("cannot move diagonally between connected walls", r.ok === false, r.error);

console.log(fail ? `FAIL: ${fail}` : "ALL PASS");
process.exit(fail ? 1 : 0);