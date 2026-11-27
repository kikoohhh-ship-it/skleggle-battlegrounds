import { createGame, applyAction } from '/app/base44/shared/skleggle/engine.js';
import { equipPrompt } from '/app/base44/shared/skleggle/upgrades.js';

const K = { log: (s, m) => s.log.push(m) };

function setup(ids) {
  let s = createGame({ players: [{ name: 'A', color: 'Red' }, { name: 'B', color: 'Blue' }], cardsPerTurn: 1, zoeCards: 5 });
  s = applyAction(s, { type: 'rollFirstDraft', playerId: 'p0' }).state;
  for (let i = 0; i < 6; i++) s = applyAction(s, { type: 'draftPick', playerId: s.draft.order[s.draft.pickNo], defId: ids[i] }).state;
  let guard = 0;
  while (s.phase === 'placement' && guard++ < 20) {
    const h = s.heroes[s.placement.sequence[s.placement.index]];
    let spot = null;
    for (let x = 0; x < 24 && !spot; x++) for (let y = 0; y < 16 && !spot; y++) {
      if (!s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) spot = { x, y };
    }
    s = applyAction(s, { type: 'placeHero', playerId: h.playerId, heroId: h.id, x: spot.x, y: spot.y }).state;
  }
  s = applyAction(s, { type: 'skipDraw', playerId: 'p0' }).state;
  s.turn.step = 'actions';
  return s;
}
const hero = (s, def) => Object.values(s.heroes).find((h) => h.defId === def);
// put the named heroes on p0/p1 as the scenario needs and start p0's turn
function stage(s, onP0, onP1) {
  onP0.forEach((id) => { s.heroes[id].playerId = 'p0'; });
  onP1.forEach((id) => { s.heroes[id].playerId = 'p1'; });
  s.turn.playerIndex = 0;
  s.turn.step = 'actions';
  s.players.forEach((p) => { p.eliminated = false; });
  return s;
}
const free = (s) => { for (let x = 0; x < 24; x++) for (let y = 0; y < 16; y++) if (!s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) return { x, y }; };

// 1 — Oakley's own move bites enemies entering his range
{
  let s = setup(['oakley', 'shank', 'camo', 'frost', 'rudy', 'ian']);
  const oak = hero(s, 'oakley');
  const foe = hero(s, 'shank');
  s = stage(s, [oak.id], [foe.id]);
  oak.pos = { x: 6, y: 5 };
  foe.pos = { x: 12, y: 5 };
  oak.actionsLeft = 4;
  oak.flags.oakleyHits = [];
  const before = foe.hp;
  const r = applyAction(s, { type: 'movePath', playerId: 'p0', pieceKind: 'hero', pieceId: oak.id, path: [{ x: 7, y: 5 }, { x: 8, y: 5 }, { x: 9, y: 5 }] });
  const foe2 = r.state.heroes[foe.id];
  console.log('1 Oakley move:', r.ok ? 'ok' : r.error, '| damage dealt:', before - foe2.hp);
}

// 2 — flowers and totems take ZOE damage
{
  let s = setup(['oakley', 'hex', 'camo', 'frost', 'rudy', 'ian']);
  const oak = hero(s, 'oakley');
  const hx = hero(s, 'hex');
  s = stage(s, [oak.id, hx.id], []);
  s.zoeZones = [1];
  s.objects.push({ id: 'o99', type: 'flower', playerId: 'p0', ownerId: oak.id, x: 2, y: 2, hp: 3 });
  s.objects.push({ id: 'o98', type: 'totem', playerId: 'p0', ownerId: hx.id, x: 3, y: 3, hp: 10 });
  const r = applyAction(s, { type: 'endTurn', playerId: 'p0' });
  console.log('2 ZOE on objects:', r.ok ? 'ok' : r.error, '| flower left:', r.state.objects.filter((o) => o.id === 'o99').length, '| totem hp:', (r.state.objects.find((o) => o.id === 'o98') || {}).hp);
}

// 3 — Shank's Life Exchange against Hex's shared pool
{
  let s = setup(['shank', 'camo', 'rudy', 'hex', 'frost', 'ian']);
  const sh = hero(s, 'shank');
  const ally = hero(s, 'camo');
  const hx = hero(s, 'hex');
  s = stage(s, [sh.id, ally.id], [hx.id, hero(s, 'rudy').id, hero(s, 'ian').id]);
  ally.hp = 25;
  hx.maxHp = 120;
  hx.hp = 99;
  sh.ultimateTokens = 10;
  const r = applyAction(s, { type: 'ultimate', playerId: 'p0', pieceKind: 'hero', pieceId: sh.id, allyId: ally.id, targetKind: 'hero', targetId: hx.id });
  console.log('3 shank vs hex pool:', r.ok ? 'ok' : r.error, '| pool:', r.state.heroes[hx.id].hp, '| ally:', r.state.heroes[ally.id].hp);

  // and the plain swap respects max HP
  let s2 = setup(['shank', 'camo', 'rudy', 'frost', 'ian', 'apollo']);
  const sh2 = hero(s2, 'shank');
  const a2 = hero(s2, 'camo');
  const t2 = hero(s2, 'frost');
  s2 = stage(s2, [sh2.id, a2.id], [t2.id]);
  a2.hp = 5; a2.maxHp = 50;
  t2.hp = 55; t2.maxHp = 55;
  sh2.ultimateTokens = 10;
  const r2 = applyAction(s2, { type: 'ultimate', playerId: 'p0', pieceKind: 'hero', pieceId: sh2.id, allyId: a2.id, targetKind: 'hero', targetId: t2.id });
  console.log('3b plain swap capped:', r2.ok ? 'ok' : r2.error, '| ally:', r2.state.heroes[a2.id].hp, '/', r2.state.heroes[a2.id].maxHp, '| target:', r2.state.heroes[t2.id].hp, '/', r2.state.heroes[t2.id].maxHp);
}

// 4 — a fresh zombie cannot act on the turn it rises
{
  let s = setup(['shank', 'camo', 'rudy', 'frost', 'ian', 'apollo']);
  const sh = hero(s, 'shank');
  const victim = hero(s, 'frost');
  s = stage(s, [sh.id], [victim.id]);
  Object.values(s.heroes).forEach((h) => { if (h.playerId === 'p1' && h.id !== victim.id) { h.alive = false; h.hp = 0; h.pos = null; } });
  Object.values(s.heroes).forEach((h) => { if (h.playerId === 'p0' && h.id !== sh.id) { h.alive = false; h.hp = 0; h.pos = null; } });
  sh.pos = { x: victim.pos.x + 1, y: victim.pos.y };
  sh.baDamage = { type: 'fixed', value: 999 };
  sh.actionsLeft = 4; sh.basicAttackUsed = false;
  const r = applyAction(s, { type: 'basicAttack', playerId: 'p0', pieceKind: 'hero', pieceId: sh.id, targetKind: 'hero', targetId: victim.id });
  const z = r.state.heroes[victim.id];
  const mv = applyAction(r.state, { type: 'movePath', playerId: 'p0', pieceKind: 'hero', pieceId: z.id, path: [{ x: z.pos.x + 1, y: z.pos.y }] });
  console.log('4 zombie:', r.ok ? 'ok' : r.error, '| owner:', z.playerId, '| actionsLeft:', z.actionsLeft, '| move same turn:', mv.ok ? 'ALLOWED' : mv.error);
}

// 5 — the Inspector's Flashbang destroys related summons and created objects
{
  let s = setup(['the_inspector', 'camo', 'rudy', 'grigri', 'frost', 'ian']);
  const ins = hero(s, 'the_inspector');
  const grigri = hero(s, 'grigri');
  s = stage(s, [ins.id], [grigri.id]);
  const spot = free(s);
  ins.pos = { x: spot.x, y: spot.y };
  grigri.pos = { x: spot.x + 3, y: spot.y };
  ins.ultimateTokens = 10; ins.actionsLeft = 4; ins.ultimateUsed = false;
  s.objects.push({ id: 'ow1', type: 'wall', playerId: 'p1', ownerId: grigri.id, squares: [{ x: spot.x + 6, y: spot.y + 6 }], hp: 10 });
  s.objects.push({ id: 'ow2', type: 'wall', playerId: 'p0', ownerId: ins.id, squares: [{ x: spot.x + 9, y: spot.y + 9 }], hp: 10 });
  s.summons['sm1'] = { id: 'sm1', kind: 'summon', alive: true, name: 'Attack Dog', summonKey: 'attack_dog', playerId: 'p1', ownerId: grigri.id, pos: { x: spot.x + 8, y: spot.y + 8 }, hp: 15, maxHp: 15, movement: 9, range: 1, baDamage: { type: 'fixed', value: 7 }, effects: [], flags: {} };
  const r = applyAction(s, { type: 'ultimate', playerId: 'p0', pieceKind: 'hero', pieceId: ins.id, pos: { x: spot.x + 3, y: spot.y } });
  console.log('5 flashbang:', r.ok ? 'ok' : r.error, '| enemy walls left:', r.state.objects.filter((o) => o.id === 'ow1').length, '| own wall kept:', r.state.objects.filter((o) => o.id === 'ow2').length, '| dog alive:', (r.state.summons.sm1 || {}).alive);
}

// 6 — Upgrade Master's team-wide choice in the equip prompt
{
  let s = setup(['upgrade_master', 'camo', 'rudy', 'frost', 'ian', 'apollo']);
  const um = hero(s, 'upgrade_master');
  const mate = hero(s, 'camo');
  s = stage(s, [um.id, mate.id], []);
  equipPrompt(K, s, 'p0', 'punch_buggy');
  console.log('6 options:', JSON.stringify(s.pendingChoice.options.map((o) => o.key + ' :: ' + o.label)));
  let r = applyAction(s, { type: 'chooseOption', playerId: 'p0', choiceKey: um.id + '|team' });
  console.log('6a team applied:', r.ok ? 'ok' : r.error, '| um teamUpgrade:', r.state.heroes[um.id].flags.teamUpgrade, '| mate has card:', (r.state.heroes[mate.id].upgrades || []).includes('punch_buggy'));

  // a starred upgrade is never offered team-wide
  const starred = Object.keys(r.state.catalog.cards).find((id) => r.state.catalog.cards[id].starred && r.state.catalog.cards[id].type === 'upgrade');
  equipPrompt(K, r.state, 'p0', starred);
  console.log('6b starred', starred, 'options:', JSON.stringify(r.state.pendingChoice.options.map((o) => o.key)));

  // a different upgrade shared later switches the team copy
  const s3 = r.state;
  s3.pendingChoice = null;
  equipPrompt(K, s3, 'p0', 'far_sighted');
  const r3 = applyAction(s3, { type: 'chooseOption', playerId: 'p0', choiceKey: um.id + '|team' });
  console.log('6c switched:', r3.ok ? 'ok' : r3.error, '| teamUpgrade:', r3.state.heroes[um.id].flags.teamUpgrade, '| mate old:', (r3.state.heroes[mate.id].upgrades || []).includes('punch_buggy'), '| mate new:', (r3.state.heroes[mate.id].upgrades || []).includes('far_sighted'));
}