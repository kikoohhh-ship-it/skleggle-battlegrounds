import { createGame, applyAction } from './base44/shared/skleggle/engine.js';

// two players: p0 drafts Irina (summons an Attack Dog), p1 drafts Apollo
let s = createGame({ players: [{ name: 'A', color: 'red' }, { name: 'B', color: 'blue' }], zoeCards: 0 });
s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
while (s.phase === 'draft') {
  const cur = s.draft.order[s.draft.pickNo];
  const hasIrina = Object.values(s.heroes).some((h) => h.playerId === 'p0');
  const pick = cur === 'p0' ? (hasIrina ? s.draft.pool[0] : 'irina') : s.draft.pool.includes('apollo') ? 'apollo' : s.draft.pool[0];
  s = applyAction(s, { type: 'draftPick', playerId: cur, defId: pick }).state;
}
while (s.phase === 'placement') {
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  const pos = hero.playerId === 'p0' ? { x: 2, y: 2 } : { x: 20, y: 13 };
  const r = applyAction(s, { type: 'placeHero', playerId: hero.playerId, heroId: hero.id, ...pos });
  if (!r.ok) throw new Error(r.error);
  s = r.state;
}
if (s.players[s.turn.playerIndex].id !== 'p0') s = applyAction(s, { type: 'endTurn', playerId: s.players[s.turn.playerIndex].id }).state;

const irina = Object.values(s.heroes).find((h) => h.defId === 'irina' && h.playerId === 'p0');
// Irina needs her tactical token + actions
irina.tacticalTokens = 3;
irina.actionsLeft = 4;
s = applyAction(s, { type: 'skipDraw', playerId: 'p0' }).state;
let r = applyAction(s, {
  type: 'tactical', playerId: 'p0', pieceKind: 'hero', pieceId: irina.id,
  targetKind: 'hero', targetId: irina.id
});
if (!r.ok) throw new Error('tactical failed: ' + r.error);
s = r.state;
const dog = Object.values(s.summons).find((m) => m.summonKey === 'attack_dog');
console.log('dog:', { actions: dog.actions, actionsLeft: dog.actionsLeft, movesUsed: dog.movesUsed, movement: dog.movement });

const walk = (n) => Array.from({ length: n }, (_, i) => ({ x: dog.pos.x + i + 1, y: dog.pos.y }));
// first move: 9 spaces is one move action
const start = { ...dog.pos };
const path9 = Array.from({ length: 9 }, (_, i) => ({ x: start.x + i + 1, y: start.y }));
r = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'summon', pieceId: dog.id, path: path9 });
console.log('move 9:', r.ok ? 'ok' : r.error);
if (!r.ok) process.exit(1);
s = r.state;
const d2 = s.summons[dog.id];
console.log('after move:', { actionsLeft: d2.actionsLeft, movesUsed: d2.movesUsed, pos: d2.pos });
// second move must be refused
const path2 = [{ x: d2.pos.x + 1, y: d2.pos.y }];
r = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'summon', pieceId: dog.id, path: path2 });
console.log('second move:', r.ok ? 'ALLOWED (bug)' : 'refused: ' + r.error);
if (r.ok) process.exit(1);
// the dog may still attack once — target must be in range; move Apollo next to it
s.heroes[Object.values(s.heroes).find((h) => h.playerId === 'p1').id].pos = { x: d2.pos.x + 1, y: d2.pos.y };
r = applyAction(s, { type: 'basicAttack', playerId: 'p0', pieceKind: 'summon', pieceId: dog.id, targetKind: 'hero', targetId: Object.values(s.heroes).find((h) => h.playerId === 'p1').id });
console.log('dog attack:', r.ok ? 'ok' : r.error);
if (!r.ok) process.exit(1);
s = r.state;
const d3 = s.summons[dog.id];
console.log('after attack:', { actionsLeft: d3.actionsLeft, basicAttackUsed: d3.basicAttackUsed, movesUsed: d3.movesUsed });
// attack again refused
r = applyAction(s, { type: 'basicAttack', playerId: 'p0', pieceKind: 'summon', pieceId: dog.id, targetKind: 'hero', targetId: Object.values(s.heroes).find((h) => h.playerId === 'p1').id });
console.log('second attack:', r.ok ? 'ALLOWED (bug)' : 'refused: ' + r.error);
if (r.ok) process.exit(1);
// next turn the dog is fresh again: one move + one attack
s = applyAction(s, { type: 'endTurn', playerId: 'p0' }).state;
s = applyAction(s, { type: 'endTurn', playerId: 'p1' }).state;
const d4 = s.summons[dog.id];
console.log('next own turn:', { actionsLeft: d4.actionsLeft, movesUsed: d4.movesUsed, basicAttackUsed: d4.basicAttackUsed });
if (d4.movesUsed !== 0 || d4.basicAttackUsed) process.exit(1);
const p3 = [{ x: d4.pos.x + 1, y: d4.pos.y }];
r = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'summon', pieceId: dog.id, path: p3 });
console.log('next turn move:', r.ok ? 'ok' : r.error);
if (!r.ok) process.exit(1);
console.log('ALL SUMMON ACTION CHECKS PASSED');