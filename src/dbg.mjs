import { createGame, applyAction, BOARD_W, BOARD_H } from "/app/base44/shared/skleggle/engine.js";
let s;
const step = (a) => { const r = applyAction(s, a); if (!r.ok) { console.log("FAIL:", JSON.stringify(a).slice(0,100), "->", r.error); process.exit(1);} s = r.state; return r; };
const H = (id) => Object.values(s.heroes).find((h) => h.defId === id);
const cur = () => s.players[s.turn.playerIndex].id;
function setup(p0Pool, p1Pool) {
  for (let t = 0; t < 80; t++) {
    s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
    if (!s.buildings.some((b) => b.x < 8 && b.y < 8)) break;
  }
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...p0Pool], p1: [...p1Pool] };
  let guard = 0;
  while (s.phase === "draft" && guard++ < 20) {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
  const spots = [[2,2],[2,3],[2,4],[3,2],[3,3],[3,4]];
  let i = 0;
  while (s.phase === "placement") {
    const hero = s.heroes[s.placement.sequence[s.placement.index]];
    step({ type: "placeHero", playerId: hero.playerId, x: spots[i][0], y: spots[i][1] });
    i++;
  }
  if (cur() !== "p0") { step({ type: "drawCards", playerId: cur() }); step({ type: "endTurn", playerId: cur() }); }
  step({ type: "drawCards", playerId: cur() });
}
const blocked = (x, y) => s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
function bfs(from, to) {
  const key = (x, y) => x + "," + y;
  const prev = { [key(from.x, from.y)]: null };
  const q = [from];
  while (q.length) {
    const c = q.shift();
    if (c.x === to.x && c.y === to.y) {
      const path = [];
      let k = key(c.x, c.y);
      while (prev[k]) {
        const [x, y] = k.split(",").map(Number);
        path.unshift({ x, y });
        k = prev[k];
      }
      return path;
    }
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = c.x + dx; const ny = c.y + dy; const k = key(nx, ny);
      if (prev[k] !== undefined) return;
      if (nx < 0 || ny < 0 || nx >= BOARD_W || ny >= BOARD_H || blocked(nx, ny)) return;
      prev[k] = key(c.x, c.y);
      q.push({ x: nx, y: ny });
    });
  }
  return null;
}
const walkTo = (heroId, target) => {
  let path = bfs(H(heroId).pos, target);
  while (path && path.length > H(heroId).movement) {
    path = path.slice(0, H(heroId).movement);
    step({ type: "movePath", playerId: H(heroId).playerId, pieceKind: "hero", pieceId: H(heroId).id, path });
    path = bfs(H(heroId).pos, target);
  }
  if (!path) { console.log("NO PATH for", heroId, "from", H(heroId).pos, "to", target, "| buildings:", JSON.stringify(s.buildings)); process.exit(2); }
  step({ type: "movePath", playerId: H(heroId).playerId, pieceKind: "hero", pieceId: H(heroId).id, path });
};
for (let attempt = 0; attempt < 200; attempt++) {
  setup(["rudy","henry","krabulon"], ["ambrosia","crazy_eyes","blood_moon"]);
  for (let i = 0; i < 4; i++) {
    step({ type: "endTurn", playerId: "p0" });
    step({ type: "drawCards", playerId: cur() });
    step({ type: "endTurn", playerId: cur() });
  }
  step({ type: "drawCards", playerId: cur() });
  step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
  walkTo("henry", { x: H("ambrosia").pos.x, y: H("ambrosia").pos.y + 1 });
  const r = applyAction(s, { type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: H("henry").id, targetKind: "hero", targetId: H("ambrosia").id });
  if (!r.ok) { console.log("BA failed:", r.error); process.exit(3); }
  s = r.state;
  const cePos = { ...H("crazy_eyes").pos };
  step({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: H("krabulon").id, pos: cePos });
  step({ type: "chooseOption", playerId: "p0", choiceKey: "pull" });
  step({ type: "endTurn", playerId: "p0" });
  step({ type: "drawCards", playerId: cur() });
  if (cur() !== "p1") { console.log("NOT P1 TURN — draft order issue"); process.exit(4); }
  step({ type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: H("ambrosia").id, targetKind: "hero", targetId: H("henry").id });
  walkTo("crazy_eyes", { x: H("henry").pos.x, y: H("henry").pos.y });
}
console.log("200 attempts, no failures");