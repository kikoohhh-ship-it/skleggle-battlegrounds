import { createGame, applyAction } from './base44/shared/skleggle/engine.js';

let s = createGame({ players: [{ name: 'A', color: 'red' }, { name: 'B', color: 'blue' }], zoeCards: 0 });
s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
let hasMW = false;
while (s.phase === 'draft') {
  const cur = s.draft.order[s.draft.pickNo];
  const pick = cur === 'p0' ? (hasMW ? s.draft.pool[0] : 'machine_whisperer') : s.draft.pool.includes('apollo') ? 'apollo' : s.draft.pool[0];
  if (cur === 'p0' && pick === 'machine_whisperer') hasMW = true;
  const r = applyAction(s, { type: 'draftPick', playerId: cur, defId: pick });
  if (!r.ok) throw new Error(r.error);
  s = r.state;
}
while (s.phase === 'placement') {
  const h = s.heroes[s.placement.sequence[s.placement.index]];
  let done = false;
  for (let tries = 0; tries < 400 && !done; tries++) {
    const res = applyAction(s, { type: 'placeHero', playerId: h.playerId, heroId: h.id, x: tries % 24, y: Math.floor(tries / 24) % 16 });
    if (res.ok) { s = res.state; done = true; }
  }
  if (!done) throw new Error('could not place');
}
s = applyAction(s, { type: 'skipDraw', playerId: 'p0' }).state;
const mw = Object.values(s.heroes).find((h) => h.defId === 'machine_whisperer');
mw.ultimateTokens = 9;
mw.tacticalTokens = 9;
// deploy a Sentry 1.0 first, then upgrade it the same turn
let r = applyAction(s, { type: 'tactical', playerId: 'p0', pieceKind: 'hero', pieceId: mw.id });
console.log('tactical', r.ok, r.error);
s = r.state;
r = applyAction(s, { type: 'ultimate', playerId: 'p0', pieceKind: 'hero', pieceId: mw.id });
console.log('ultimate upgrade', r.ok, r.error);
s = r.state;
const sen = Object.values(s.summons).find((m) => m.summonKey === 'sentry_2' && m.alive);
console.log('upgraded sentry', { actions: sen.actions, actionsLeft: sen.actionsLeft, movement: sen.movement });
const mv = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'summon', pieceId: sen.id, path: [{ x: sen.pos.x + 1, y: sen.pos.y }] });
console.log('move', mv.ok, mv.error, mv.state.summons[sen.id] && mv.state.summons[sen.id].actionsLeft);
s = mv.state;
const tgt = Object.values(s.heroes).find((h) => h.playerId === 'p1' && h.alive);
const at = applyAction(s, { type: 'basicAttack', playerId: 'p0', pieceKind: 'summon', pieceId: sen.id, targetKind: 'hero', targetId: tgt.id, targetPos: tgt.pos });
console.log('attack', at.ok, at.error);