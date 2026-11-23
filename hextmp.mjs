import { createGame, applyAction } from '/app/base44/shared/skleggle/engine.js';

function setup(ids) {
  let s = createGame({ players: [{ name: 'A', color: 'Red' }, { name: 'B', color: 'Blue' }], cardsPerTurn: 1, zoeCards: 5 });
  s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
  for (let i = 0; i < 6; i++) s = applyAction(s, { type: 'draftPick', playerId: s.draft.order[s.draft.pickNo], defId: ids ? ids[i] : s.draft.pool[0] }).state;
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
  s.turn.step = 'actions';
  return s;
}

// Hex possession across the whole board with no line of sight
let s = setup(['hex', 'camo', 'rudy', 'frost', 'irina', 'apollo']);
const hex = Object.values(s.heroes).find((h) => h.defId === 'hex');
const far = Object.values(s.heroes).find((h) => h.playerId !== hex.playerId);
hex.pos = { x: 1, y: 1 };
far.pos = { x: 22, y: 14 };
hex.ultimateTokens = 10; hex.actionsLeft = 4;
const r = applyAction(s, { type: 'ultimate', playerId: 'p0', pieceKind: 'hero', pieceId: hex.id, targetKind: 'hero', targetId: far.id });
console.log('hex ultimate at 25 spaces through the board:', r.ok ? 'ok' : r.error, '| possession:', JSON.stringify(r.state.turn.possession));

// a team wipe still resolves cleanly now that the two-team ZOE rule is gone
let s2 = setup();
const victim = Object.values(s2.heroes).find((h) => h.playerId === 'p1');
const attacker = Object.values(s2.heroes).find((h) => h.playerId === 'p0');
Object.values(s2.heroes).forEach((h) => { if (h.playerId === 'p1' && h.id !== victim.id) { h.alive = false; h.hp = 0; h.pos = null; } });
attacker.pos = { x: victim.pos.x + 1, y: victim.pos.y };
attacker.baDamage = { type: 'fixed', value: 999 };
attacker.actionsLeft = 4; attacker.basicAttackUsed = false;
const r2 = applyAction(s2, { type: 'basicAttack', playerId: 'p0', pieceKind: 'hero', pieceId: attacker.id, targetKind: 'hero', targetId: victim.id });
console.log('team wipe:', r2.ok ? 'ok' : r2.error, '| phase:', r2.state.phase, '| winner:', r2.state.winner, '| zoe:', JSON.stringify(r2.state.zoeZones));