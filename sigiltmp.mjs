import { createGame, applyAction } from '/app/base44/shared/skleggle/engine.js';

const s0 = createGame({ players: [{ name: 'A', color: 'Red' }, { name: 'B', color: 'Blue' }], cardsPerTurn: 1, zoeCards: 5 });
let s = s0;
s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
for (let i = 0; i < 6; i++) s = applyAction(s, { type: 'draftPick', playerId: s.draft.order[s.draft.pickNo], defId: s.draft.pool[0] }).state;
let guard = 0;
while (s.phase === 'placement' && guard++ < 20) {
  const h = s.heroes[s.placement.sequence[s.placement.index]];
  let placed = null;
  for (let x = 0; x < 24 && !placed; x++) for (let y = 0; y < 16 && !placed; y++) {
    if (!s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) placed = { x, y };
  }
  s = applyAction(s, { type: 'placeHero', playerId: h.playerId, heroId: h.id, x: placed.x, y: placed.y }).state;
}
s = applyAction(s, { type: 'skipDraw', playerId: 'p0' }).state;
const hero = Object.values(s.heroes).find((h) => h.playerId === 'p0');
const enemy = Object.values(s.heroes).find((h) => h.playerId === 'p1');
hero.items = ['sigil_of_death'];
const r = applyAction(s, { type: 'useItem', playerId: 'p0', pieceKind: 'hero', pieceId: hero.id, itemId: 'sigil_of_death', targetId: 'hero:' + enemy.id });
console.log('sigil use:', r.ok ? 'ok' : r.error);
const eff = (r.state.heroes[enemy.id].effects || []).find((e) => e.kind === 'vuln');
console.log('vuln effect:', JSON.stringify(eff), '| marked hero player:', enemy.playerId);

// end turn twice so the marked team's turn begins
const e1 = applyAction(r.state, { type: 'endTurn', playerId: 'p0' });
console.log('endTurn:', e1.ok ? 'ok' : e1.error, '| turn player:', e1.state.turn && e1.state.players[e1.state.turn.playerIndex].id);
const e2 = applyAction(e1.state, { type: 'skipDraw', playerId: 'p1' });
const st = e2.state;
console.log('after marked team turn starts, effect still there?', JSON.stringify((st.heroes[enemy.id].effects || []).find((e) => e.kind === 'vuln')));