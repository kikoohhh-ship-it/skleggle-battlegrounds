import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";
import { totemGuarding } from "./base44/shared/skleggle/board.js";

let fails = 0;
const ok = (label, cond, extra = "") => { console.log((cond ? "PASS " : "FAIL ") + label + (cond ? "" : " " + extra)); if (!cond) fails++; };
const settle = (r) => {
  let s = r.state || r;
  let guard = 0;
  while (s && s.pendingChoice && guard++ < 50) {
    const pc = s.pendingChoice;
    if (pc.type === "options") {
      const opt = pc.options.find((o) => o.key === "discard") || pc.options.find((o) => o.key === "allow") || pc.options[0];
      const res = applyAction(s, { type: "chooseOption", playerId: pc.playerId, choiceKey: opt.key });
      if (!res.ok) { console.log("settle error", res.error); break; }
      s = res.state;
    } else if (pc.type === "umDraw") {
      const res = applyAction(s, { type: "chooseDrawnCard", playerId: pc.playerId, cardId: pc.cards[0], choice: "discard" });
      if (!res.ok) { console.log("settle error", res.error); break; }
      s = res.state;
    } else { console.log("unknown pending", pc.type); break; }
  }
  return s;
};
const act = (s, a) => { const r = applyAction(s, a); if (r && r.state) r.state = settle(r); return r; };

function setup() {
  let s = createGame({ players: [{ name: "A", color: "red" }, { name: "B", color: "blue" }], zoeCards: 0 });
  s = act(s, { type: "rollFirstDraft", playerId: "p0" }).state;
  let pick = 0;
  while (s.phase === "draft") {
    const cur = s.draft.order[s.draft.pickNo];
    let defId;
    if (cur === "p0") {
      defId = s.draft.pool.includes(pick === 0 ? "hex" : "camo") ? (pick === 0 ? "hex" : "camo") : s.draft.pool[0];
      pick++;
    } else defId = s.draft.pool.find((d) => d !== "hex" && d !== "camo");
    const r = act(s, { type: "draftPick", playerId: cur, defId });
    if (!r.ok) throw new Error(r.error);
    s = r.state;
  }
  while (s.phase === "placement") {
    const h = s.heroes[s.placement.sequence[s.placement.index]];
    let done = false;
    for (let t = 0; t < 500 && !done; t++) {
      const r = act(s, { type: "placeHero", playerId: h.playerId, heroId: h.id, x: t % 24, y: Math.floor(t / 24) % 16 });
      if (r.ok) { s = r.state; done = true; }
    }
    if (!done) throw new Error("placement failed");
  }
  s = act(s, { type: "skipDraw", playerId: "p0" }).state;
  s.buildings = [];
  s.objects = [];
  return s;
}

const pieces = (s) => ({
  hex: Object.values(s.heroes).find((h) => h.defId === "hex"),
  mate: Object.values(s.heroes).find((h) => h.defId === "camo"),
  foe: Object.values(s.heroes).find((h) => h.playerId === "p1")
});

// ---------- 1. Hex's own totem protects only Hex ----------
{
  const s = setup();
  const { hex, mate, foe } = pieces(s);
  hex.pos = { x: 5, y: 5 }; mate.pos = { x: 4, y: 6 }; foe.pos = { x: 4, y: 5 };
  hex.tacticalTokens = 9; hex.tacticalUsed = false; hex.actionsLeft = 4;
  s.turn.playerIndex = 0;
  let r = act(s, { type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: hex.id, pos: { x: 5, y: 6 } });
  ok("Hex places a totem", r.ok, r.error);
  let st = r.state;
  const totem = st.objects.find((o) => o.type === "totem");
  ok("totem owned by Hex", totem && totem.ownerId === hex.id);
  ok("Hex is guarded", !!totemGuarding(st, st.heroes[hex.id]));
  ok("teammate is NOT guarded", !totemGuarding(st, st.heroes[mate.id]));

  st = act(st, { type: "endTurn", playerId: "p0" }).state;
  const f = st.heroes[foe.id];
  f.pos = { x: 4, y: 5 }; f.actionsLeft = 4; f.basicAttackUsed = false; f.tacticalUsed = false; f.ultimateUsed = false;
  let a = act(st, { type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: foe.id, targetKind: "hero", targetId: mate.id, targetPos: st.heroes[mate.id].pos });
  ok("enemy CAN basic attack Hex's teammate", a.ok, a.error);
  const a2 = act(st, { type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: foe.id, targetKind: "hero", targetId: hex.id, targetPos: st.heroes[hex.id].pos });
  ok("enemy CANNOT basic attack Hex while totem stands", !a2.ok && /Totem must be destroyed first/.test(a2.error || ""), a2.error);
  console.log("dbg", JSON.stringify(st.heroes[foe.id].pos), JSON.stringify(st.heroes[hex.id].pos), st.heroes[foe.id].actionsLeft, st.heroes[foe.id].punchUsed, st.turn.playerIndex);
  const p = act(st, { type: "punch", playerId: "p1", pieceKind: "hero", pieceId: foe.id, targetKind: "hero", targetId: hex.id });
  ok("enemy CANNOT punch Hex while totem stands", !p.ok && /Totem must be destroyed first/.test(p.error || ""), p.error);
  const pm = act(st, { type: "punch", playerId: "p1", pieceKind: "hero", pieceId: foe.id, targetKind: "hero", targetId: mate.id });
  ok("enemy CAN punch Hex's teammate", pm.ok, pm.error);
}

// ---------- 2. Inspector's copied totem protects only the Inspector ----------
{
  const s = setup();
  const { hex, mate, foe } = pieces(s);
  let st = s;
  const inspId = "h99";
  st.heroes[inspId] = { ...JSON.parse(JSON.stringify(st.heroes[foe.id])), id: inspId, defId: "the_inspector", name: "The Inspector", playerId: "p1", pos: { x: 4, y: 5 } };
  hex.pos = { x: 5, y: 5 }; mate.pos = { x: 6, y: 5 };
  st.turn.playerIndex = 0;
  st = act(st, { type: "endTurn", playerId: "p0" }).state;
  const I = st.heroes[inspId];
  I.pos = { x: 4, y: 5 }; I.actionsLeft = 4; I.basicAttackUsed = false; I.tacticalUsed = false; I.tacticalTokens = 9;
  let a = act(st, { type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: inspId, targetKind: "hero", targetId: hex.id, targetPos: st.heroes[hex.id].pos });
  ok("Inspector attacks Hex", a.ok, a.error);
  st = a.state;
  const I2 = st.heroes[inspId];
  ok("Inspector remembers Hex's tactical", I2.flags.lastAttacked && I2.flags.lastAttacked.defId === "hex", JSON.stringify(I2.flags.lastAttacked));
  const r2 = act(st, { type: "tactical", playerId: "p1", pieceKind: "hero", pieceId: inspId, pos: { x: 4, y: 6 } });
  ok("Inspector's Copycat places a totem", r2.ok, r2.error);
  st = r2.state;
  const t2 = st.objects.find((o) => o.type === "totem");
  ok("copycat totem owned by Inspector", t2 && t2.ownerId === inspId, JSON.stringify(t2));
  ok("Inspector is guarded by his totem", !!totemGuarding(st, st.heroes[inspId]));
  ok("Inspector's teammate is NOT guarded", !totemGuarding(st, st.heroes[foe.id]));
  st = act(st, { type: "endTurn", playerId: "p1" }).state;
  const m2 = st.heroes[mate.id];
  m2.pos = { x: 5, y: 5 }; m2.actionsLeft = 4; m2.basicAttackUsed = false; m2.tacticalUsed = false;
  st.heroes[inspId].pos = { x: 4, y: 5 };
  const atkInsp = act(st, { type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: mate.id, targetKind: "hero", targetId: inspId, targetPos: st.heroes[inspId].pos });
  ok("enemy CANNOT basic attack the Inspector while his totem stands", !atkInsp.ok && /Totem must be destroyed first/.test(atkInsp.error || ""), atkInsp.error);
  const other = st.heroes[foe.id];
  other.pos = { x: 6, y: 5 };
  const atkOther = act(st, { type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: mate.id, targetKind: "hero", targetId: foe.id, targetPos: other.pos });
  ok("enemy CAN basic attack the Inspector's teammate", atkOther.ok, atkOther.error);
}

console.log(fails ? `${fails} FAILED` : "ALL DONE");
process.exit(fails ? 1 : 0);