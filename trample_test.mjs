import { createGame, applyAction } from './base44/shared/skleggle/engine.js';
let s = createGame({ players: [{name:'A',color:'red'},{name:'B',color:'blue'}], zoeCards: 0 });
s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
while (s.phase === 'draft') {
  const cur = s.draft.order[s.draft.pickNo];
  const want = cur === 'p0' ? (Object.values(s.heroes).some(h=>h.playerId==='p0') ? null : 'ramses') : 'apollo';
  const pick = want || s.draft.pool[0];
  s = applyAction(s, { type: 'draftPick', playerId: cur, defId: pick }).state;
}
while (s.phase === 'placement') {
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  const pos = hero.playerId === 'p0' ? {x:2,y:2} : {x:6,y:2};
  s = applyAction(s, { type: 'placeHero', playerId: hero.playerId, heroId: hero.id, ...pos }).state;
}
s = applyAction(s, { type: 'skipDraw', playerId: s.players[s.turn.playerIndex].id }).state;
s.deck = []; s.discard = [];
const ram = Object.values(s.heroes).find(h=>h.defId==='ramses');
const ap = Object.values(s.heroes).find(h=>h.playerId!=='p0');
ap.pos = { x: 5, y: 2 };
const ba0 = ram.baDamage.value;
// walk a straight line to pass over apollo's square
s = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'hero', pieceId: ram.id, path: [{x:3,y:2},{x:4,y:2},{x:5,y:2},{x:6,y:2}] }).state;
const r2 = s.heroes[ram.id];
console.log('apollo hp', ap.hp, 'ramses ba', r2.baDamage.value, 'actions', r2.actionsLeft);
