import { createGame, applyAction, zoneAt } from "./base44/shared/skleggle/engine.js";

const ok = (c, m) => console.log((c ? "PASS " : "FAIL ") + m);

function newGame() {
  let st = createGame({ players: [{ name: "A", color: "#f00" }, { name: "B", color: "#0f0" }], cardsPerTurn: 1, zoeCards: 0 });
  const apply = (a) => {
    const r = applyAction(st, a);
    if (!r.ok) throw new Error(a.type + ": " + r.error);
    st = r.state;
  };
  apply({ type: "rollFirstDraft" });
  while (st.phase === "draft") {
    apply({ type: "draftPick", playerId: st.draft.order[st.draft.pickNo], defId: st.draft.pool[0] });
  }
  const used = new Set();
  const free = () => {
    for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
      const key = x + "," + y;
      if (used.has(key)) continue;
      if (st.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) continue;
      if (st.objects.some((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y))) continue;
      used.add(key);
      return { x, y };
    }
    return null;
  };
  while (st.phase === "placement") {
    const hid = st.placement.sequence[st.placement.index];
    const p = free();
    apply({ type: "placeHero", playerId: st.heroes[hid].playerId, heroId: hid, x: p.x, y: p.y });
  }
  return { get st() { return st; }, set st(v) { st = v; }, apply };
}

const cur = (st) => st.players[st.turn.playerIndex];

// ---------------------------------------------------------------- Round Em Up
{
  const g = newGame();
  let st = g.st;
  const h = Object.values(st.heroes).find((x) => x.alive);
  h.effects = [{ kind: "zoneLock", zone: 1, fromHealZone: true }];
  st.deck = ["round_em_up"];
  st.turn.step = "draw";
  g.st = st;
  g.apply({ type: "drawCards", playerId: cur(st).id });
  st = g.st;
  const pieces = Object.values(st.heroes).filter((p) => p.alive && p.pos);
  const lockZone = (pieces[0].effects || []).find((e) => e.kind === "zoneLock")?.zone;
  ok(pieces.every((p) => zoneAt(p.pos.x, p.pos.y) === lockZone), `every hero stands in the rolled zone ${lockZone}`);
  ok(pieces.every((p) => !(p.effects || []).some((e) => e.fromHealZone)), "the old healing-zone lock was overridden");
  ok(new Set(pieces.map((p) => p.pos.x + "," + p.pos.y)).size === pieces.length, "each hero has their own square");
  ok(pieces.every((p) => (p.effects || []).some((e) => e.kind === "zoneLock" && e.zone === lockZone)), "every hero is locked into that zone");
}

// ---------------------------------------------------------------- Too Cool for School (punch)
{
  const g = newGame();
  let st = g.st;
  const attacker = Object.values(st.heroes).find((h) => h.alive);
  const target = Object.values(st.heroes).find((h) => h.alive && h.playerId !== attacker.playerId);
  st.turn.step = "actions";
  attacker.upgrades = ["too_cool"];
  attacker.ultimateTokens = 0;
  attacker.actionsLeft = 4;
  attacker.punchUsed = false;
  target.pos = { x: attacker.pos.x + 1, y: attacker.pos.y };
  target.hp = 30;
  g.st = st;
  g.apply({ type: "punch", playerId: attacker.playerId, pieceKind: "hero", pieceId: attacker.id, targetKind: "hero", targetId: target.id });
  st = g.st;
  const after = st.heroes[attacker.id];
  ok(after.ultimateTokens === 1, `punching granted an ultimate token (${after.ultimateTokens})`);
  after.flags.extraPunch = 1;
  g.st = st;
  g.apply({ type: "punch", playerId: attacker.playerId, pieceKind: "hero", pieceId: attacker.id, targetKind: "hero", targetId: target.id });
  st = g.st;
  ok(st.heroes[attacker.id].ultimateTokens === 1, "the same enemy only pays out once per turn");
}

// ---------------------------------------------------------------- Zone of Healing window
{
  const g = newGame();
  let st = g.st;
  st.deck = ["zone_of_healing"];
  st.turn.step = "draw";
  g.st = st;
  g.apply({ type: "drawCards", playerId: cur(st).id });
  st = g.st;
  const zone = st.objects.find((o) => o.type === "healing_zone");
  ok(!!zone, "the healing zone object exists");
  ok(zone.healsUntil === cur(st).id, "its healing window ends at the drawer's next turn");
  ok(!zone.healingOver, "the window starts open");

  const drawer = cur(st).id;
  for (let i = 0; i < st.players.length; i++) {
    g.st = st;
    g.apply({ type: "endTurn", playerId: cur(st).id });
    st = g.st;
    g.st = st;
    g.apply({ type: "skipDraw", playerId: cur(st).id });
    st = g.st;
  }
  const z2 = st.objects.find((o) => o.type === "healing_zone");
  ok(z2.healingOver === true, "the window closed once the drawer's next turn began");
  ok(cur(st).id === drawer, "we are back on the drawer's turn");

  // walking in after the window must not heal or lock
  const walker = Object.values(st.heroes).find((h) => h.alive && h.playerId === drawer);
  const inside = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) if (zoneAt(x, y) === z2.zone) inside.push({ x, y });
  const spot = inside.find((s) => !st.buildings.some((b) => s.x >= b.x && s.x < b.x + b.w && s.y >= b.y && s.y < b.y + b.h));
  const outside = [];
  for (let y = 0; y < 16; y++) for (let x = 0; x < 24; x++) {
    if (zoneAt(x, y) === z2.zone) continue;
    if (Math.abs(x - spot.x) + Math.abs(y - spot.y) !== 1) continue;
    if (st.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) continue;
    if (st.objects.some((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y))) continue;
    outside.push({ x, y });
  }
  if (!outside.length) {
    console.log("SKIP no square outside the zone touches it");
  } else {
    const w = st.heroes[walker.id];
    w.pos = outside[0];
    w.hp = 10;
    w.effects = [];
    w.actionsLeft = 4;
    w.movement = Math.max(2, w.movement);
    const before = w.hp;
    st.turn.step = "actions";
    g.st = st;
    g.apply({ type: "movePath", playerId: drawer, pieceKind: "hero", pieceId: w.id, path: [spot] });
    st = g.st;
    const after = st.heroes[w.id];
    ok(after.hp === before, `no healing after the window (${after.hp} hp)`);
    ok(!(after.effects || []).some((e) => e.kind === "zoneLock"), "no lock after the window");
  }
}
console.log("done");