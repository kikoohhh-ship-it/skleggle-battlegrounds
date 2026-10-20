// Skleggle Battlegrounds — authoritative rules engine.
// Pure data-in / data-out: createGame(config) builds state, applyAction(state, action)
// validates and applies one action. Runs server-side only.

import { HEROES, ZOMBIE_STATS } from "./heroes.js";
import { CARD_CATALOG, buildDeck, PENDING_DECK_NOTE } from "./cards.js";

export const BOARD_W = 24;
export const BOARD_H = 16;
export const ZONE_COLORS = { 1: "#D32F2F", 6: "#2E7D32", 3: "#0288D1", 4: "#1565C0", 5: "#7B1FA2", 2: "#F9A825" };
const ZONE_LAYOUT = [[1, 6, 3], [4, 5, 2]];
const ZONE_ADJ = { 1: [6, 4], 6: [1, 3, 5], 3: [6, 2], 4: [1, 5], 5: [6, 4, 2], 2: [5, 3] };

export const AMBIGUITIES = [
  "How many cards are drawn per turn and what the play modes are is not specified — the host now picks the draw count at game creation (default 1).",
  "Punch 'within 1 space' includes the character's own square (characters can share squares). Movement is orthogonal (no diagonals); range/pushes count diagonally (Chebyshev). Please confirm.",
  "The respawn square within a rolled zone is not specified — the engine picks a random free square in the rolled zone.",
  "Zombie stats are provisional (HP 15, movement 2, basic attack 3 at range 1, 2 actions). Please confirm.",
  "Valkyrie's ultimate 'fly all heroes within 3 spaces' is implemented as allies only (not enemies, not summons). Please confirm.",
  "Moji's ultimate 'reset all enemies cooldowns' is implemented as setting every enemy hero's tactical and ultimate tokens to 0. Please confirm.",
  "Grigri's wall is a straight line of 3 squares (horizontal or vertical), 10hp per wall, max 3 walls; a destroyed wall removes all 3 squares. Please confirm.",
  "Fernando's 5x5 coals are placed with its nearest square within 1 square of him. Please confirm.",
  "The deck recycling rule is not specified — when the deck runs out, the discard pile is reshuffled into it.",
  "Cooldowns at game start: every hero begins with 1 tactical and 1 ultimate token (from setup) and gains 1 of each per turn, capped at the ability's cooldown cost. Maggie banks ultimate tokens with no cap.",
  "Grigri may act (attack, use abilities) while underground; being underground only grants damage immunity.",
  "Character classes were unreadable on the card images — pending.",
  "The 2026 roster expansion added 37 new heroes (46 in the pool). Stats and card text are live; passives and complex abilities are implemented step by step — using one that is not ready yet is refused with a clear message. Ability names for the new heroes are provisional placeholders (the roster lists descriptions only).",
  "The roster flags Jitter and Emerson's ultimates as copied from Uno, and Oathsmith/Howey duplicate Luminara/Bite Bite's text — kept as written pending designer clarification.",
  "Ambrosia's basic attack is implemented as 5 damage to an enemy; the +2 HP ally-heal alternative is pending.",
  "Buildings now spawn automatically each game: six 3×2 buildings and one 4×5 building at random locations with random orientation; they never overlap and never cover a numbered space."
];

export function zoneAt(x, y) {
  return ZONE_LAYOUT[Math.floor(y / 8)][Math.floor(x / 8)];
}

function numberedSpaces() {
  return [1, 6, 3, 4, 5, 2].map((z) => {
    const zx = z === 1 || z === 4 ? 0 : z === 6 || z === 5 ? 8 : 16;
    const zy = z === 1 || z === 6 || z === 3 ? 0 : 8;
    return { x: zx + 2, y: zy + 2, zone: z };
  });
}

function roll(sides) {
  return 1 + Math.floor(Math.random() * (sides || 6));
}

function clone(o) {
  return JSON.parse(JSON.stringify(o));
}

function log(s, text, playerId) {
  s.log.push({ i: s.log.length, round: s.round, playerId: playerId || null, text });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}

function cheb(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

function inBounds(x, y) {
  return x >= 0 && x < BOARD_W && y >= 0 && y < BOARD_H;
}

function buildingAt(s, x, y) {
  return (s.buildings || []).some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

function wallRecordAt(s, x, y) {
  return (s.objects || []).find((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y)) || null;
}

function coalsAt(s, x, y) {
  return (
    (s.objects || []).find(
      (o) => o.type === "coals" && x >= o.x && x < o.x + 5 && y >= o.y && y < o.y + 5
    ) || null
  );
}

function isZoeSquare(s, x, y) {
  return s.zoeZones.includes(zoneAt(x, y));
}

function getPiece(s, kind, id) {
  if (kind === "hero") return s.heroes[id] || null;
  if (kind === "summon") return s.summons[id] || null;
  return null;
}

function allPieces(s) {
  const arr = [];
  for (const h of Object.values(s.heroes)) if (h.alive && h.pos) arr.push(h);
  for (const m of Object.values(s.summons)) if (m.alive && m.pos) arr.push(m);
  return arr;
}

function pieceAt(s, x, y) {
  return allPieces(s).find((p) => p.pos.x === x && p.pos.y === y) || null;
}

function defOf(s, piece) {
  return piece.kind === "summon" ? null : s.catalog.heroes.find((d) => d.id === piece.defId);
}

function effMovement(s, piece) {
  if (piece.kind === "summon") return piece.movement;
  let m = piece.movement;
  const valk = Object.values(s.heroes).find((h) => h.alive && h.defId === "valkyrie" && h.playerId === piece.playerId && h.id !== piece.id);
  if (valk) m += 1;
  return Math.max(1, m);
}

function resolveBA(s, piece) {
  const base = piece.baDamage;
  let v = 0;
  if (base.type === "dice") {
    let sum = 0;
    for (let i = 0; i < base.count; i++) sum += roll();
    v = sum * (base.mult || 1);
  } else {
    v = base.value;
  }
  const buff = (piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0);
  return v + buff;
}

function losBlocked(s, from, to, ignoreTerrain) {
  let x0 = from.x;
  let y0 = from.y;
  const x1 = to.x;
  const y1 = to.y;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    if (x0 === x1 && y0 === y1) break;
    if (!ignoreTerrain && (buildingAt(s, x0, y0) || wallRecordAt(s, x0, y0))) return true;
  }
  return false;
}

function isAliveRef(s, ref) {
  if (!ref) return false;
  if (ref.kind === "wall") {
    const o = s.objects.find((w) => w.id === ref.id);
    return !!o;
  }
  const p = getPiece(s, ref.kind, ref.id);
  return !!(p && p.alive);
}

// ---------------------------------------------------------------- damage

function applyDamage(s, targetRef, amount, sourceType, attackerRef, note) {
  if (amount === null || amount === undefined || isNaN(amount)) return 0;
  if (targetRef.kind === "wall") {
    const o = s.objects.find((w) => w.id === targetRef.id);
    if (!o) return 0;
    o.hp -= amount;
    const name = attackerRef ? pieceName(s, attackerRef) + "'s attack" : "damage";
    if (o.hp <= 0) {
      s.objects = s.objects.filter((w) => w.id !== targetRef.id);
      log(s, `A stone wall crumbles (${name}).`);
    } else {
      log(s, `A stone wall takes ${amount} damage (${o.hp}hp left).`);
    }
    return amount;
  }
  const p = getPiece(s, targetRef.kind, targetRef.id);
  if (!p || !p.alive) return 0;
  if (p.kind === "hero" && p.underground) {
    log(s, `${p.name} is underground and cannot be damaged.`);
    return 0;
  }
  let dmg = amount;
  const def = defOf(s, p);
  if (def && def.id === "maggie" && p.kind === "hero") {
    if (sourceType === "tactical") dmg -= 3;
    if (sourceType === "ultimate") dmg -= 5;
  }
  if (sourceType === "basic" && p.armor) dmg -= p.armor;
  if (dmg < 0) dmg = 0;
  p.hp -= dmg;
  log(s, `${p.name} takes ${dmg} damage (${sourceLabel(sourceType)}${note ? ", " + note : ""}) — ${Math.max(0, p.hp)}hp left.`);
  if (p.hp <= 0) killPiece(s, targetRef, attackerRef, sourceType);
  return dmg;
}

function sourceLabel(t) {
  return {
    basic: "basic attack",
    punch: "punch",
    tactical: "tactical",
    ultimate: "ultimate",
    zoe: "Zone of Extinction",
    push: "push",
    coal: "hot coals",
    penalty: "forgot to draw cards",
    card: "card effect"
  }[t] || t;
}

function pieceName(s, ref) {
  if (ref.kind === "wall") return "stone wall";
  const p = getPiece(s, ref.kind, ref.id);
  return p ? p.name : "unknown";
}

function killPiece(s, ref, attackerRef, sourceType) {
  if (ref.kind === "wall") return;
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive) return;
  p.alive = false;
  p.hp = 0;
  p.pos = null;
  log(s, `${p.name} has been eliminated!`);
  if (p.kind === "summon") {
    return;
  }
  // hero death: upgrades discarded
  if (p.upgrades && p.upgrades.length) {
    p.upgrades.forEach((c) => s.discard.push(c));
    p.upgrades = [];
  }
  // owned summons die with the hero
  Object.values(s.summons).forEach((m) => {
    if (m.alive && m.ownerId === p.id) {
      m.alive = false;
      m.pos = null;
      log(s, `${m.name} (summon) dies with its owner.`);
    }
  });
  // death effects
  const def = defOf(s, p);
  if (def && def.id === "valkyrie") {
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId === p.playerId && h.id !== p.id) {
        h.movement = Math.max(1, h.movement - 1);
      }
    });
    log(s, `Valkyrie's death: her teammates' movement goes down by 1.`);
  }
  // Shank's passive: zombie on enemy hero kill
  if (attackerRef && attackerRef.kind !== "wall") {
    const attacker = getPiece(s, attackerRef.kind, attackerRef.id);
    if (attacker && attacker.playerId !== p.playerId) {
      const shank = Object.values(s.heroes).find(
        (h) => h.alive && h.defId === "shank" && h.playerId === attacker.playerId
      );
      if (shank) spawnZombie(s, shank);
    }
  }
  // player elimination + victory
  const player = s.players.find((pl) => pl.id === p.playerId);
  if (player) {
    const anyAlive = Object.values(s.heroes).some((h) => h.playerId === player.id && h.alive);
    if (!anyAlive && !player.eliminated) {
      player.eliminated = true;
      log(s, `${player.name}'s team has been wiped out. They are eliminated!`);
    }
  }
  checkVictory(s);
  checkTwoTeamZoe(s);
}

function spawnZombie(s, shank) {
  const controllable = Object.values(s.heroes).filter((h) => h.alive && h.playerId === shank.playerId).length +
    Object.values(s.summons).filter((m) => m.alive && m.playerId === shank.playerId).length;
  if (controllable >= 4) {
    log(s, `Shank's team is at the 4-controllable-character cap — no zombie is summoned.`);
    return;
  }
  const spots = [];
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (!dx && !dy) continue;
      const nx = shank.pos.x + dx;
      const ny = shank.pos.y + dy;
      if (inBounds(nx, ny) && !buildingAt(s, nx, ny) && !wallRecordAt(s, nx, ny)) spots.push({ x: nx, y: ny });
    }
  }
  if (!spots.length) {
    log(s, `No free space next to Shank — no zombie is summoned.`);
    return;
  }
  const spot = spots[Math.floor(Math.random() * spots.length)];
  const id = "s" + s.nextId++;
  s.summons[id] = {
    id,
    kind: "summon",
    alive: true,
    name: "Zombie",
    playerId: shank.playerId,
    ownerId: shank.id,
    pos: { x: spot.x, y: spot.y },
    hp: ZOMBIE_STATS.hp,
    maxHp: ZOMBIE_STATS.hp,
    movement: ZOMBIE_STATS.movement,
    range: ZOMBIE_STATS.range,
    baDamage: clone(ZOMBIE_STATS.baDamage),
    actionsLeft: 0,
    movesUsed: 0,
    basicAttackUsed: false,
    zoeStreak: 0,
    effects: [],
    summonedThisTurn: true
  };
  log(s, `Shank summons a Zombie at (${spot.x}, ${spot.y}). (Provisional stats: ${ZOMBIE_STATS.hp}hp, move ${ZOMBIE_STATS.movement}, BA ${ZOMBIE_STATS.baDamage.value}.)`);
}

function checkVictory(s) {
  if (s.phase === "finished") return;
  const alive = s.players.filter((p) => !p.eliminated);
  if (alive.length <= 1) {
    s.phase = "finished";
    s.winner = alive.length ? alive[0].id : null;
    log(s, alive.length ? `${alive[0].name} wins — last team standing!` : "The game ends with no survivors.");
  }
}

function checkTwoTeamZoe(s) {
  const alive = s.players.filter((p) => !p.eliminated);
  if (alive.length !== 2) return;
  const zoneSets = alive.map((p) => {
    const set = [];
    Object.values(s.heroes).forEach((h) => {
      if (h.playerId === p.id && h.alive && h.pos && !set.includes(zoneAt(h.pos.x, h.pos.y))) set.push(zoneAt(h.pos.x, h.pos.y));
    });
    return set;
  });
  if (!zoneSets[0].length || !zoneSets[1].length) return;
  const nonZoe = (z) => !s.zoeZones.includes(z);
  const start = zoneSets[0].filter(nonZoe);
  if (!start.length) return; // already fully separated
  const seen = [];
  const queue = [...start];
  start.forEach((z) => seen.push(z));
  while (queue.length) {
    const z = queue.pop();
    if (zoneSets[1].includes(z)) return; // connected through free zones
    ZONE_ADJ[z].forEach((n) => {
      if (nonZoe(n) && !seen.includes(n)) {
        seen.push(n);
        queue.push(n);
      }
    });
  }
  for (let z = 1; z <= 6; z++) if (!s.zoeZones.includes(z)) s.zoeZones.push(z);
  log(s, "Only two teams remain and they are separated by Zones of Extinction — the ENTIRE board becomes a Zone of Extinction!");
}

function onEnterSquare(s, piece) {
  if (isZoeSquare(s, piece.pos.x, piece.pos.y) && !(piece.kind === "hero" && piece.underground)) {
    applyDamage(s, { kind: piece.kind, id: piece.id }, 5, "zoe", null, "entering the zone");
  }
  const c = coalsAt(s, piece.pos.x, piece.pos.y);
  if (c && c.playerId !== piece.playerId && !(piece.kind === "hero" && piece.underground)) {
    applyDamage(s, { kind: piece.kind, id: piece.id }, 4, "coal", null, "stepping into hot coals");
  }
}

function respawn(s, piece) {
  const z = roll();
  const squares = [];
  for (let x = 0; x < BOARD_W; x++) {
    for (let y = 0; y < BOARD_H; y++) {
      if (zoneAt(x, y) !== z) continue;
      if (!buildingAt(s, x, y) && !wallRecordAt(s, x, y)) squares.push({ x, y });
    }
  }
  if (!squares.length) {
    log(s, `${piece.name} could not respawn in zone ${z} (no free square).`);
    return;
  }
  const spot = squares[Math.floor(Math.random() * squares.length)];
  piece.pos = { x: spot.x, y: spot.y };
  log(s, `${piece.name} respawns at (${spot.x}, ${spot.y}) in zone ${z} (dice roll).`);
  onEnterSquare(s, piece);
}

function pushPiece(s, ref, dx, dy, distance) {
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive) return;
  for (let i = 0; i < distance; i++) {
    const nx = p.pos.x + dx;
    const ny = p.pos.y + dy;
    if (!inBounds(nx, ny)) {
      applyDamage(s, ref, 5, "push", null, "pushed off the board");
      if (isAliveRef(s, ref)) {
        respawn(s, p);
      }
      return;
    }
    if (buildingAt(s, nx, ny) || wallRecordAt(s, nx, ny)) {
      applyDamage(s, ref, 3, "push", null, "pushed into an obstacle");
      return;
    }
    p.pos.x = nx;
    p.pos.y = ny;
    onEnterSquare(s, p);
    if (!isAliveRef(s, ref)) return;
  }
}

// ---------------------------------------------------------------- game creation

function randomBuildings(numbered) {
  const specs = [];
  for (let i = 0; i < 6; i++) specs.push(Math.random() < 0.5 ? { w: 3, h: 2 } : { w: 2, h: 3 });
  specs.push(Math.random() < 0.5 ? { w: 4, h: 5 } : { w: 5, h: 4 });
  const placed = [];
  for (const spec of specs) {
    for (let tries = 0; tries < 500; tries++) {
      const x = Math.floor(Math.random() * (BOARD_W - spec.w + 1));
      const y = Math.floor(Math.random() * (BOARD_H - spec.h + 1));
      const coversNumbered = numbered.some((n) => n.x >= x && n.x < x + spec.w && n.y >= y && n.y < y + spec.h);
      const overlaps = placed.some((o) => x < o.x + o.w && o.x < x + spec.w && y < o.y + o.h && o.y < y + spec.h);
      if (!coversNumbered && !overlaps) {
        placed.push({ x, y, w: spec.w, h: spec.h });
        break;
      }
    }
  }
  return placed;
}

export function createGame(config) {
  const playersIn = (config.players || []).filter((p) => p && p.name && p.color);
  if (playersIn.length < 2 || playersIn.length > 8) throw new Error("A game needs 2 to 8 players with a name and a color.");
  const colors = playersIn.map((p) => p.color);
  if (new Set(colors).size !== colors.length) throw new Error("Each player needs a unique team color.");

  const numbered = numberedSpaces();
  const buildings = randomBuildings(numbered);

  const state = {
    version: 1,
    phase: "draft",
    round: 1,
    nextId: 1,
    players: playersIn.map((p, i) => ({ id: "p" + i, index: i, name: p.name, color: p.color, eliminated: false })),
    heroes: {},
    summons: {},
    objects: [],
    buildings,
    numberedSpaces: numbered,
    zoeZones: [],
    deck: buildDeck(config.zoeCards),
    discard: [],
    cardsPerTurn: Math.max(1, Math.min(3, config.cardsPerTurn || 1)),
    catalog: { heroes: HEROES, cards: CARD_CATALOG },
    draft: { order: null, pickNo: 0, pool: HEROES.map((h) => h.id), picks: [] },
    placement: null,
    turn: null,
    turnCount: 0,
    log: [],
    winner: null,
    pendingChoice: null,
    ambiguities: AMBIGUITIES,
    notes: [PENDING_DECK_NOTE, ZOMBIE_STATS.note]
  };
  log(state, `A new game begins with ${state.players.length} teams. Buildings spawned at random: ${buildings.length} (six 3×2 + one 4×5). Deck shuffled.`);
  if (config.zoeCards === 0) log(state, "The host removed the Zone of Extinction cards from the deck for this game.");
  log(state, "Roll the dice to decide who drafts first (or the host can set the first drafter).");
  return state;
}

// ---------------------------------------------------------------- draft phase

function serpentineOrder(count, players) {
  const order = [];
  for (let r = 0; r < count; r++) {
    const seq = [];
    for (let i = 0; i < players; i++) seq.push(i);
    if (r % 2 === 1) seq.reverse();
    order.push(...seq);
  }
  return order;
}

function rollFirstDraft(s, action) {
  if (s.phase !== "draft") return "The draft already happened.";
  if (s.draft.order) return "The draft order is already set.";
  const rolls = s.players.map((p) => ({ p, r: roll() }));
  rolls.forEach((x) => log(s, `${x.p.name} rolls a ${x.r} for first draft pick.`));
  let best = null;
  rolls.forEach((x) => {
    if (!best || x.r > best.r) best = x;
  });
  const winners = rolls.filter((x) => x.r === best.r);
  if (winners.length > 1) {
    log(s, "Tie! Rolling again for the tied players.");
    // deterministic retry: re-roll once for tied players
    let top = null;
    winners.forEach((x) => {
      const r2 = roll();
      log(s, `${x.p.name} rolls a ${r2} in the tiebreak.`);
      if (!top || r2 > top.r2) top = { p: x.p, r2 };
    });
    best = { p: top.p, r: top.r2 };
  }
  const rotated = [];
  for (let i = 0; i < s.players.length; i++) rotated.push(s.players[(best.p.index + i) % s.players.length]);
  s.draft.order = serpentineOrder(3, s.players.length).map((i) => rotated[i].id);
  s.draft.firstPlayerId = best.p.id;
  log(s, `${best.p.name} drafts first! Draft order (serpentine): ${s.draft.order.map((id) => s.players.find((p) => p.id === id).name).join(" → ")}.`);
  return null;
}

function draftPick(s, action) {
  if (s.phase !== "draft") return "The draft already happened.";
  if (!s.draft.order) return "Roll to decide the first drafter first.";
  if (s.draft.pickNo >= s.draft.order.length) return "The draft is complete.";
  const currentId = s.draft.order[s.draft.pickNo];
  if (action.playerId !== currentId) return `It is ${s.players.find((p) => p.id === currentId).name}'s draft pick.`;
  const def = s.catalog.heroes.find((h) => h.id === action.defId);
  if (!def) return "That hero does not exist.";
  const player = s.players.find((p) => p.id === action.playerId);
  const ownDefs = Object.values(s.heroes).filter((h) => h.playerId === player.id).map((h) => h.defId);
  if (ownDefs.includes(def.id)) return "You already have that hero on your team.";
  const poolIdx = s.draft.pool.indexOf(def.id);
  if (poolIdx === -1) {
    log(s, `The 9-hero pool is exhausted — ${player.name} drafts a duplicate ${def.name} (allowed across teams only).`);
  } else {
    s.draft.pool.splice(poolIdx, 1);
  }
  const hero = instantiateHero(s, def, player.id);
  player.heroIds = player.heroIds || [];
  player.heroIds.push(hero.id);
  s.draft.picks.push(hero.id);
  s.draft.pickNo++;
  log(s, `${player.name} drafts ${def.name}.`);
  if (s.draft.pickNo >= s.draft.order.length) {
    s.phase = "placement";
    s.placement = { sequence: [...s.draft.picks], index: 0 };
    log(s, "Draft complete! Place your heroes on the board in the same draft order (not on buildings).");
  }
  return null;
}

function instantiateHero(s, def, playerId) {
  const id = "h" + s.nextId++;
  const hero = {
    id,
    kind: "hero",
    alive: true,
    defId: def.id,
    playerId,
    name: def.name,
    pos: null,
    hp: def.hp,
    maxHp: def.hp,
    movement: def.movement,
    baDamage: clone(def.baDamage),
    range: def.range,
    armor: def.armor || 0,
    tacticalTokens: 1,
    ultimateTokens: 1,
    actionsLeft: 0,
    movesUsed: 0,
    basicAttackUsed: false,
    punchUsed: false,
    baTargets: [],
    itemUsed: false,
    tacticalUsed: false,
    ultimateUsed: false,
    effects: [],
    zoeStreak: 0,
    underground: false,
    upgrades: [],
    itemId: null,
    flags: {}
  };
  s.heroes[id] = hero;
  return hero;
}

function placeHero(s, action) {
  if (s.phase !== "placement") return "Heroes are not being placed right now.";
  const hero = s.heroes[s.placement.sequence[s.placement.index]];
  if (!hero) return "Nothing left to place.";
  if (action.playerId !== hero.playerId) return `It is ${s.players.find((p) => p.id === hero.playerId).name}'s turn to place a hero.`;
  const { x, y } = action;
  if (!inBounds(x, y)) return "That square is off the board.";
  if (buildingAt(s, x, y)) return "You cannot place a hero on a building.";
  hero.pos = { x, y };
  s.placement.index++;
  log(s, `${s.players.find((p) => p.id === hero.playerId).name} places ${hero.name} at (${x}, ${y}).`);
  if (s.placement.index >= s.placement.sequence.length) beginPlay(s);
  return null;
}

function beginPlay(s) {
  s.phase = "playing";
  const first = s.players.find((p) => p.id === s.draft.firstPlayerId) || s.players[0];
  log(s, "All heroes are placed. The battle begins!");
  startTurn(s, first.index);
}

// ---------------------------------------------------------------- turns

function startTurn(s, playerIndex) {
  const player = s.players[playerIndex];
  s.turn = { playerIndex, step: "draw" };
  s.turnCount++;
  if (playerIndex === 0) s.round = Math.floor((s.turnCount - 1) / s.players.length) + 1;
  log(s, `— ${player.name}'s turn (round ${s.round}) —`, player.id);
  Object.values(s.heroes).forEach((h) => {
    if (h.playerId !== player.id || !h.alive) return;
    const def = defOf(s, h);
    if (h.tacticalTokens < def.tactical.cooldown) h.tacticalTokens++;
    const ultCap = def.ultimate.cap === null ? 999 : def.ultimate.cooldown;
    if (h.ultimateTokens < ultCap) h.ultimateTokens++;
    h.actionsLeft = 4;
    h.movesUsed = 0;
    h.basicAttackUsed = false;
    h.punchUsed = false;
    h.baTargets = [];
    h.itemUsed = false;
    h.tacticalUsed = false;
    h.ultimateUsed = false;
    h.effects = (h.effects || []).filter((e) => !(e.untilOwnTurnStartOf === player.id));
  });
  Object.values(s.summons).forEach((m) => {
    if (m.playerId !== player.id || !m.alive) return;
    m.actionsLeft = 2;
    m.movesUsed = 0;
    m.basicAttackUsed = false;
    m.summonedThisTurn = false;
    m.effects = (m.effects || []).filter((e) => !(e.untilOwnTurnStartOf === player.id));
  });
  // hot coals: enemies standing in Fernando's coals take -4 at their turn start
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
    if (!p.alive || p.playerId !== player.id || !p.pos) return;
    if (p.underground) return;
    const c = coalsAt(s, p.pos.x, p.pos.y);
    if (c && c.playerId !== p.playerId) {
      applyDamage(s, { kind: p.kind, id: p.id }, 4, "coal", null, "starting the turn in hot coals");
    }
  });
}

function guardPlayingTurn(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  if (s.turn.step !== "actions") return "Draw your cards (or skip) before taking actions.";
  const current = s.players[s.turn.playerIndex];
  if (action.playerId !== current.id) return `It is ${current.name}'s turn.`;
  return null;
}

function guardOwnPiece(s, action) {
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  if (!piece || !piece.alive) return "That character is not on the board.";
  if (piece.playerId !== action.playerId) return "That character is not on your team.";
  if (piece.kind === "summon" && piece.summonedThisTurn) return "Summons cannot act the turn they are summoned.";
  return null;
}

// ---------------------------------------------------------------- cards

function drawCardFromDeck(s) {
  if (!s.deck.length && s.discard.length) {
    s.deck = s.discard;
    s.discard = [];
    for (let i = s.deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const t = s.deck[i];
      s.deck[i] = s.deck[j];
      s.deck[j] = t;
    }
    log(s, "The deck ran out — the discard pile is reshuffled into a new deck.");
  }
  if (!s.deck.length) return null;
  return s.deck.pop();
}

function resolveCard(s, cardId, contextText) {
  const card = s.catalog.cards[cardId];
  if (!card) return;
  if (card.type === "event" && card.id === "zoe") {
    const d = roll();
    log(s, `${contextText} draws "${card.name}" — it takes effect immediately! (dice roll: ${d})`);
    if (s.zoeZones.length >= 6) {
      log(s, "All 6 zones are already Zones of Extinction.");
    } else {
      let z = d;
      let guard = 0;
      while (s.zoeZones.includes(z) && guard < 60) {
        const r = roll();
        log(s, `Zone ${z} is already a ZOE — rerolling... (${r})`);
        z = r;
        guard++;
      }
      if (!s.zoeZones.includes(z)) {
        s.zoeZones.push(z);
        log(s, `Zone ${z} becomes a ZONE OF EXTINCTION! Anyone entering it takes -5hp; ending consecutive turns in it takes -5, -10, -20...`);
        checkTwoTeamZoe(s);
      }
    }
    s.discard.push(cardId);
    return;
  }
  log(s, `${contextText} draws "${card.name}" — its effect is pending the full deck definition from the designer.`);
  s.discard.push(cardId);
}

function doDrawCards(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  if (s.turn.step !== "draw") return "You already handled the draw step.";
  if (s.players[s.turn.playerIndex].id !== action.playerId) return "It is not your turn.";
  const name = s.players[s.turn.playerIndex].name;
  for (let i = 0; i < s.cardsPerTurn; i++) {
    const cardId = drawCardFromDeck(s);
    if (!cardId) {
      log(s, "The deck and discard pile are both empty — nothing to draw.");
      break;
    }
    resolveCard(s, cardId, name);
  }
  s.turn.step = "actions";
  return null;
}

function doSkipDraw(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  if (s.turn.step !== "draw") return "You already handled the draw step.";
  const player = s.players[s.turn.playerIndex];
  if (action.playerId !== player.id) return "It is not your turn.";
  log(s, `${player.name} skips drawing cards — all their heroes and summons take -3hp.`);
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
    if (p.alive && p.playerId === player.id) applyDamage(s, { kind: p.kind, id: p.id }, 3, "penalty", null);
  });
  s.turn.step = "actions";
  return null;
}

function doChooseDrawnCard(s, action) {
  const pc = s.pendingChoice;
  if (!pc) return "There is no card choice pending.";
  if (pc.type !== "umDraw") return "Unknown pending choice.";
  if (action.playerId !== pc.playerId) return "This choice belongs to another player.";
  const idx = pc.cards.indexOf(action.cardId);
  if (idx === -1) return "That card is not part of this choice.";
  const card = s.catalog.cards[action.cardId];
  if (action.choice === "activate") {
    resolveCard(s, action.cardId, s.players.find((p) => p.id === pc.playerId).name);
  } else {
    s.discard.push(action.cardId);
    log(s, `${s.players.find((p) => p.id === pc.playerId).name} discards "${card ? card.name : action.cardId}".`);
  }
  pc.cards.splice(idx, 1);
  if (!pc.cards.length) s.pendingChoice = null;
  return null;
}

// ---------------------------------------------------------------- movement

function stepBlocked(s, x, y, underground) {
  if (underground) return false;
  return buildingAt(s, x, y) || !!wallRecordAt(s, x, y);
}

function doMovePath(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  const path = action.path || [];
  if (!path.length) return "No path given.";
  if (piece.actionsLeft < 1) return "No action points left to move.";
  const budget = effMovement(s, piece);
  if (path.length > budget) return `A move action covers up to ${budget} square${budget === 1 ? "" : "s"}.`;
  const underground = !!action.underground && piece.kind === "hero" && piece.defId === "grigri";
  let cx = piece.pos.x;
  let cy = piece.pos.y;
  for (const step of path) {
    const dx = step.x - cx;
    const dy = step.y - cy;
    if (Math.abs(dx) + Math.abs(dy) !== 1) return "Movement must be one orthogonal square at a time.";
    if (!inBounds(step.x, step.y)) return "That square is off the board.";
    if (stepBlocked(s, step.x, step.y, underground)) return "A building or wall blocks that square.";
    cx = step.x;
    cy = step.y;
  }
  if (underground) piece.underground = true;
  else if (piece.underground) piece.underground = false;
  for (const step of path) {
    piece.pos.x = step.x;
    piece.pos.y = step.y;
    onEnterSquare(s, piece);
    if (!piece.alive) break;
  }
  // one move action = one action point, repeatable while action points remain
  piece.actionsLeft--;
  piece.movesUsed = 0;
  if (piece.alive) {
    const via = underground ? " (underground)" : "";
    log(s, `${piece.name} moves to (${piece.pos.x}, ${piece.pos.y})${via}.`);
  }
  return null;
}

// ---------------------------------------------------------------- attacks

function enemyRef(s, action) {
  if (action.targetKind === "wall") {
    const wall = wallRecordAt(s, action.targetPos.x, action.targetPos.y);
    if (!wall) return { error: "No wall there." };
    return { ref: { kind: "wall", id: wall.id } };
  }
  const target = getPiece(s, action.targetKind, action.targetId);
  if (!target || !target.alive) return { error: "That target is not on the board." };
  return { ref: { kind: action.targetKind, id: action.targetId }, target };
}

function doBasicAttack(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  const isRamses = piece.kind === "hero" && piece.defId === "ramses";
  if (!isRamses) {
    if (piece.actionsLeft < 1) return "No actions left.";
    if (piece.basicAttackUsed) return "This character already used their basic attack this turn.";
  }
  const t = enemyRef(s, action);
  if (t.error) return t.error;
  if (t.target && t.target.playerId === piece.playerId) return "You cannot attack your own team.";
  if (t.target && t.target.kind === "hero" && t.target.underground) return "That target is underground and cannot be attacked.";
  if (cheb(piece.pos, t.target ? t.target.pos : action.targetPos) > piece.range) return "Target is out of range.";
  const moji = piece.kind === "hero" && piece.defId === "moji";
  const losTarget = t.target ? t.target.pos : action.targetPos;
  if (!moji && losBlocked(s, piece.pos, losTarget, false)) return "No line of sight to the target.";
  const dmg = resolveBA(s, piece);
  if (isRamses) {
    const key = action.targetKind === "wall" ? "wall:" + action.targetPos.x + "," + action.targetPos.y : action.targetKind + ":" + action.targetId;
    if (piece.baTargets.includes(key)) return "Ramses cannot damage the same target twice in one turn with basic attacks.";
    piece.baTargets.push(key);
  }
  if (!isRamses) {
    piece.basicAttackUsed = true;
    piece.actionsLeft--;
  }
  const dmgNote = piece.baDamage.type === "dice" ? ` (rolled)` : "";
  applyDamage(s, t.ref, dmg, "basic", { kind: piece.kind, id: piece.id }, `${piece.name}'s basic attack${dmgNote}`);
  return null;
}

function doPunch(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  if (action.pieceKind === "summon") return "Summons cannot punch.";
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  if (piece.actionsLeft < 1) return "No actions left.";
  if (piece.punchUsed) return "This character already used their punch this turn.";
  const t = enemyRef(s, action);
  if (t.error) return t.error;
  if (t.target && t.target.playerId === piece.playerId) return "You cannot punch your own team.";
  if (t.target && cheb(piece.pos, t.target.pos) > 1) return "You must be within 1 space to punch (sharing a square is allowed).";
  if (t.target && t.target.kind === "hero" && t.target.underground) return "That target is underground and cannot be punched.";
  piece.punchUsed = true;
  piece.actionsLeft--;
  applyDamage(s, t.ref, 3, "punch", { kind: piece.kind, id: piece.id }, `${piece.name}'s punch`);
  return null;
}

// ---------------------------------------------------------------- tacticals & ultimates

function guardAbility(s, action, kind) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  if (action.pieceKind === "summon") return "Summons have no abilities.";
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  const ab = kind === "tactical" ? def.tactical : def.ultimate;
  if (piece.actionsLeft < 1) return "No actions left.";
  if (kind === "tactical" && piece.tacticalUsed) return "This character already used their tactical this turn.";
  if (kind === "ultimate" && piece.ultimateUsed) return "This character already used their ultimate this turn.";
  const tokens = kind === "tactical" ? piece.tacticalTokens : piece.ultimateTokens;
  const cost = ab.cooldown;
  const isMaggieUlt = kind === "ultimate" && def.id === "maggie";
  if (!isMaggieUlt && tokens < cost) return `Not enough tokens: needs ${cost}, has ${tokens}. (Cooldown ${cost}.)`;
  if (isMaggieUlt && tokens < 1) return "Maggie has no ultimate tokens yet.";
  return null;
}

function consumeAbility(s, action, kind) {
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  if (kind === "tactical") {
    piece.tacticalTokens -= def.tactical.cooldown;
  } else {
    piece.ultimateTokens = def.ultimate.cap === null ? 0 : piece.ultimateTokens - def.ultimate.cooldown;
  }
  if (kind === "tactical") piece.tacticalUsed = true;
  else piece.ultimateUsed = true;
  piece.actionsLeft--;
}

function validateTargetEnemy(s, piece, action, maxRange, kind) {
  const t = enemyRef(s, action);
  if (t.error) return t;
  if (!t.target) return { error: "You must target a character, not a wall." };
  if (t.target.playerId === piece.playerId) return { error: "You cannot target your own team." };
  if (t.target.kind === "hero" && t.target.underground) return { error: "That target is underground." };
  if (cheb(piece.pos, t.target.pos) > maxRange) return { error: `Target is out of range (${maxRange}R).` };
  const moji = piece.defId === "moji";
  if (!moji && losBlocked(s, piece.pos, t.target.pos, false)) return { error: "No line of sight to the target." };
  return t;
}

function doTactical(s, action) {
  const g = guardAbility(s, action, "tactical");
  if (g) return g;
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  const ref = { kind: "hero", id: piece.id };

  if (def.id === "upgrade_master") {
    const drawn = [];
    for (let i = 0; i < 3; i++) {
      const c = drawCardFromDeck(s);
      if (!c) break;
      drawn.push(c);
    }
    if (!drawn.length) return "The deck is empty.";
    consumeAbility(s, action, "tactical");
    s.pendingChoice = { type: "umDraw", playerId: action.playerId, heroId: piece.id, cards: drawn };
    log(s, `${piece.name} uses Gambler's Fortune and draws ${drawn.length} card(s) — choosing what to activate.`);
    return null;
  }
  if (def.id === "monk_clazo") {
    const t = validateTargetEnemy(s, piece, action, 8, "tactical");
    if (t.error) return t.error;
    const dx = Math.sign(t.target.pos.x - piece.pos.x);
    const dy = Math.sign(t.target.pos.y - piece.pos.y);
    consumeAbility(s, action, "tactical");
    log(s, `${piece.name} uses Deep Breath on ${t.target.name}!`);
    applyDamage(s, t.ref, 3, "tactical", ref, "Deep Breath");
    if (isAliveRef(s, t.ref)) pushPiece(s, t.ref, dx, dy, 5);
    return null;
  }
  if (def.id === "shank") {
    const t = validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    consumeAbility(s, action, "tactical");
    log(s, `${piece.name} fires a Poison Dart at ${t.target.name}!`);
    applyDamage(s, t.ref, 4, "tactical", ref, "Poison Dart");
    if (isAliveRef(s, t.ref)) {
      const r = roll();
      log(s, `Poison roll: ${r}${r >= 4 ? " — the poison spreads!" : " — the poison fades."}`);
      if (r >= 4) applyDamage(s, t.ref, 3, "tactical", ref, "lingering poison");
    }
    return null;
  }
  if (def.id === "ramses") {
    consumeAbility(s, action, "tactical");
    piece.baDamage.value += 2;
    log(s, `${piece.name} uses Bucking Bronco — basic attack damage is now ${piece.baDamage.value}!`);
    return null;
  }
  if (def.id === "valkyrie") {
    if (!action.pos || !inBounds(action.pos.x, action.pos.y)) return "Choose a valid landing square.";
    if (buildingAt(s, action.pos.x, action.pos.y)) return "You cannot land on a building.";
    consumeAbility(s, action, "tactical");
    const from = { x: piece.pos.x, y: piece.pos.y };
    piece.pos = { x: action.pos.x, y: action.pos.y };
    log(s, `${piece.name} uses Aerial Ascension and flies from (${from.x}, ${from.y}) to (${piece.pos.x}, ${piece.pos.y}).`);
    onEnterSquare(s, piece);
    return null;
  }
  if (def.id === "maggie") {
    consumeAbility(s, action, "tactical");
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId === piece.playerId) {
        h.effects = h.effects || [];
        h.effects.push({ kind: "ba", value: 3, untilOwnTurnStartOf: piece.playerId });
      }
    });
    log(s, `${piece.name} uses Titanium Blitz — her whole team does +3 basic attack damage this turn.`);
    return null;
  }
  if (def.id === "fernando") {
    const pos = action.pos;
    if (!pos) return "Choose where to place the hot coals.";
    if (pos.x < 0 || pos.y < 0 || pos.x + 5 > BOARD_W || pos.y + 5 > BOARD_H) return "The 5x5 coals must fit on the board.";
    let nearest = 99;
    for (let x = pos.x; x < pos.x + 5; x++) {
      for (let y = pos.y; y < pos.y + 5; y++) {
        nearest = Math.min(nearest, cheb({ x, y }, piece.pos));
      }
    }
    if (nearest > 1) return "The coals must be placed within 1 square of Fernando.";
    consumeAbility(s, action, "tactical");
    s.objects = s.objects.filter((o) => !(o.type === "coals" && o.playerId === piece.playerId));
    s.objects.push({ id: "o" + s.nextId++, type: "coals", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, size: 5 });
    log(s, `${piece.name} places a 5x5 bed of hot coals at (${pos.x}, ${pos.y})!`);
    allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && p.pos.x >= pos.x && p.pos.x < pos.x + 5 && p.pos.y >= pos.y && p.pos.y < pos.y + 5) {
        applyDamage(s, { kind: p.kind, id: p.id }, 4, "tactical", ref, "caught in the new coals");
      }
    });
    return null;
  }
  if (def.id === "moji") {
    const t = validateTargetEnemy(s, piece, action, 12, "tactical");
    if (t.error) return t.error;
    consumeAbility(s, action, "tactical");
    log(s, `${piece.name} uses Long Shot on ${t.target.name}!`);
    applyDamage(s, t.ref, 12, "tactical", ref, "Long Shot");
    return null;
  }
  if (def.id === "grigri") {
    const pos = action.pos;
    const orientation = action.orientation === "vertical" ? "vertical" : "horizontal";
    if (!pos) return "Choose where to place the wall.";
    const squares =
      orientation === "horizontal"
        ? [0, 1, 2].map((i) => ({ x: pos.x + i, y: pos.y }))
        : [0, 1, 2].map((i) => ({ x: pos.x, y: pos.y + i }));
    if (squares.some((q) => !inBounds(q.x, q.y))) return "The wall must fit on the board.";
    if (squares.some((q) => buildingAt(s, q.x, q.y))) return "The wall cannot overlap a building.";
    if (squares.some((q) => pieceAt(s, q.x, q.y))) return "The wall cannot overlap a character.";
    if (squares.some((q) => wallRecordAt(s, q.x, q.y))) return "The wall cannot overlap another wall.";
    if (squares.some((q) => cheb(q, piece.pos) > 10)) return "The wall must be placed within 10 spaces.";
    const walls = s.objects.filter((o) => o.type === "wall" && o.playerId === piece.playerId);
    if (walls.length >= 3) s.objects = s.objects.filter((o) => o.id !== walls[0].id);
    consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "wall", playerId: piece.playerId, ownerId: piece.id, squares, hp: 10 });
    log(s, `${piece.name} raises a stone wall at (${pos.x}, ${pos.y}) ${orientation}ly (10hp).`);
    return null;
  }
  return applyDamageEffect(s, action, "tactical");
}

function doUltimate(s, action) {
  const g = guardAbility(s, action, "ultimate");
  if (g) return g;
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  const ref = { kind: "hero", id: piece.id };

  if (def.id === "upgrade_master") {
    const starred = [...s.deck, ...s.discard].find((c) => {
      const card = s.catalog.cards[c];
      return card && card.type === "upgrade" && card.starred;
    });
    if (!starred) return "There are no starred upgrades in the deck yet (full deck pending from the designer).";
    return "Starred upgrades are not implemented yet (full deck pending from the designer).";
  }
  if (def.id === "monk_clazo") {
    consumeAbility(s, action, "ultimate");
    log(s, `${piece.name} unleashes BAD KARMA! All enemy heroes take damage equal to their own basic attack.`);
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId !== piece.playerId) {
        const dmg = resolveBA(s, h);
        applyDamage(s, { kind: "hero", id: h.id }, dmg, "ultimate", ref, "Bad Karma");
      }
    });
    return null;
  }
  if (def.id === "shank") {
    const ally = getPiece(s, "hero", action.allyId);
    if (!ally || !ally.alive || ally.playerId !== piece.playerId) return "Choose one of your own heroes to swap.";
    const t = validateTargetEnemy(s, piece, action, 999, "ultimate");
    if (t.error) return t.error;
    if (!t.target || t.target.kind !== "hero") return "You must target an enemy hero.";
    consumeAbility(s, action, "ultimate");
    const a = ally.hp;
    const b = t.target.hp;
    ally.hp = b;
    t.target.hp = a;
    log(s, `${piece.name} uses LIFE EXCHANGE — ${ally.name} and ${t.target.name} swap health (${a}hp ⇄ ${b}hp)!`);
    if (ally.hp <= 0) killPiece(s, { kind: "hero", id: ally.id }, ref, "ultimate");
    if (t.target.hp <= 0) killPiece(s, { kind: "hero", id: t.target.id }, ref, "ultimate");
    return null;
  }
  if (def.id === "ramses") {
    consumeAbility(s, action, "ultimate");
    piece.movement += 1;
    log(s, `${piece.name} uses RAMping Up — movement permanently increased to ${piece.movement}!`);
    return null;
  }
  if (def.id === "valkyrie") {
    if (!action.pos || !inBounds(action.pos.x, action.pos.y)) return "Choose a valid landing square.";
    if (buildingAt(s, action.pos.x, action.pos.y)) return "You cannot land on a building.";
    const from = { x: piece.pos.x, y: piece.pos.y };
    const allies = Object.values(s.heroes).filter(
      (h) => h.alive && h.playerId === piece.playerId && h.id !== piece.id && cheb(h.pos, from) <= 3
    );
    consumeAbility(s, action, "ultimate");
    piece.pos = { x: action.pos.x, y: action.pos.y };
    log(s, `${piece.name} uses AIR TAXI — she flies to (${piece.pos.x}, ${piece.pos.y})${allies.length ? ` taking ${allies.length} teammate(s) within 3 spaces along!` : " (no allies were within 3 spaces)."}`);
    onEnterSquare(s, piece);
    allies.forEach((a) => {
      const spots = [];
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const nx = piece.pos.x + dx;
          const ny = piece.pos.y + dy;
          if ((dx || dy) && inBounds(nx, ny) && !buildingAt(s, nx, ny) && !wallRecordAt(s, nx, ny)) spots.push({ x: nx, y: ny });
        }
      }
      if (!spots.length) {
        log(s, `${a.name} has no free landing square and stays behind.`);
        return;
      }
      const spot = spots[Math.floor(Math.random() * spots.length)];
      a.pos = { x: spot.x, y: spot.y };
      log(s, `${a.name} lands at (${spot.x}, ${spot.y}).`);
      onEnterSquare(s, a);
    });
    return null;
  }
  if (def.id === "maggie") {
    const t = validateTargetEnemy(s, piece, action, 10, "ultimate");
    if (t.error) return t.error;
    const tokens = piece.ultimateTokens;
    consumeAbility(s, action, "ultimate");
    const dmg = tokens * 4;
    log(s, `${piece.name} uses METAL GAMBIT RETALIATION with ${tokens} ultimate token${tokens === 1 ? "" : "s"} — ${dmg} damage!`);
    applyDamage(s, t.ref, dmg, "ultimate", ref, "Metal Gambit Retaliation");
    return null;
  }
  if (def.id === "fernando") {
    consumeAbility(s, action, "ultimate");
    log(s, `${piece.name} unleashes a FIRESTORM — all enemies within 3 spaces take 15 damage!`);
    allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && cheb(p.pos, piece.pos) <= 3) {
        applyDamage(s, { kind: p.kind, id: p.id }, 15, "ultimate", ref, "Firestorm");
      }
    });
    return null;
  }
  if (def.id === "moji") {
    consumeAbility(s, action, "ultimate");
    log(s, `${piece.name} uses CHRONO COLLAPSE — all enemies' cooldowns reset to 0 tokens!`);
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId !== piece.playerId) {
        h.tacticalTokens = 0;
        h.ultimateTokens = 0;
      }
    });
    return null;
  }
  if (def.id === "grigri") {
    consumeAbility(s, action, "ultimate");
    log(s, `${piece.name} sends a ripple of EARTHSHATTER 8 spaces in every direction!`);
    allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId) return;
      if (cheb(p.pos, piece.pos) > 8) return;
      const dx = Math.sign(p.pos.x - piece.pos.x);
      const dy = Math.sign(p.pos.y - piece.pos.y);
      applyDamage(s, { kind: p.kind, id: p.id }, 8, "ultimate", ref, "Earthshatter");
      if (isAliveRef(s, { kind: p.kind, id: p.id })) pushPiece(s, { kind: p.kind, id: p.id }, dx, dy, 3);
    });
    return null;
  }
  return applyDamageEffect(s, action, "ultimate");
}

function doFernandoBurn(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, "hero", action.pieceId);
  if (piece.defId !== "fernando") return "Only Fernando can burn down a building.";
  if (piece.flags.buildingBurned) return "Fernando has already burned a building this game.";
  const { x, y } = action;
  const b = (s.buildings || []).find(
    (b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h
  );
  if (!b) return "There is no building there.";
  const idx = s.buildings.indexOf(b);
  s.buildings.splice(idx, 1);
  piece.flags.buildingBurned = true;
  log(s, `${piece.name} BURNS DOWN the building at (${b.x}, ${b.y})! It is removed from the board.`);
  return null;
}

function doEndTurn(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  const player = s.players[s.turn.playerIndex];
  if (action.playerId !== player.id) return "It is not your turn.";
  if (s.turn.step === "draw") {
    log(s, `${player.name} ends their turn without drawing cards — all their heroes and summons take -3hp!`);
    Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
      if (p.alive && p.playerId === player.id) applyDamage(s, { kind: p.kind, id: p.id }, 3, "penalty", null);
    });
  }
  // Grigri underground roll
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.playerId === player.id && h.defId === "grigri" && h.underground) {
      const r = roll();
      if (r >= 5) {
        log(s, `${h.name} rolls a ${r} — she stays underground until her next turn and cannot be damaged.`);
      } else {
        h.underground = false;
        log(s, `${h.name} rolls a ${r} — she surfaces.`);
      }
    }
  });
  // ZOE end-of-turn damage
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
    if (!p.alive || p.playerId !== player.id || !p.pos) return;
    if (p.kind === "hero" && p.underground) return;
    if (isZoeSquare(s, p.pos.x, p.pos.y)) {
      const dmg = 5 * Math.pow(2, p.zoeStreak || 0);
      applyDamage(s, { kind: p.kind, id: p.id }, dmg, "zoe", null, `ending turn ${((p.zoeStreak || 0) + 1)} in a ZOE`);
      if (isAliveRef(s, { kind: p.kind, id: p.id })) p.zoeStreak = (p.zoeStreak || 0) + 1;
    } else {
      p.zoeStreak = 0;
    }
  });
  // advance to the next player who is still in the game
  let idx = s.turn.playerIndex;
  let guard = 0;
  do {
    idx = (idx + 1) % s.players.length;
    guard++;
  } while (s.players[idx].eliminated && guard < 20);
  startTurn(s, idx);
  return null;
}

// Generic data-driven effect: a pure damage ability (fixed amount, a multiple
// of the user's basic attack, or a dice multiple), optional splash radius.

function applyDamageEffect(s, action, kind) {
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  const ab = kind === "tactical" ? def.tactical : def.ultimate;
  const eff = ab && ab.effect;
  if (!eff || eff.type !== "damage") {
    return `This hero's ${kind} is not implemented yet — the card text is live and the effect is coming in a step-by-step rollout.`;
  }
  const t = validateTargetEnemy(s, piece, action, eff.range, kind);
  if (t.error) return t.error;
  consumeAbility(s, action, kind);
  let dmg;
  if (eff.amount != null) dmg = eff.amount;
  else if (eff.baMult) dmg = resolveBA(s, piece) * eff.baMult;
  else if (eff.diceMult) dmg = eff.diceMult * roll();
  else return "This ability is misconfigured.";
  const ref = { kind: "hero", id: piece.id };
  const center = { x: t.target.pos.x, y: t.target.pos.y };
  log(s, `${piece.name} uses ${ab.name} on ${t.target.name}!`);
  applyDamage(s, t.ref, dmg, kind, ref, ab.name);
  if (eff.splash) {
    allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && p.id !== t.target.id && cheb(p.pos, center) <= eff.splash) {
        applyDamage(s, { kind: p.kind, id: p.id }, dmg, kind, ref, ab.name + " splash");
      }
    });
  }
  return null;
}

// ---------------------------------------------------------------- dispatch

const PENDING_ALLOWED = { chooseDrawnCard: doChooseDrawnCard };

export function applyAction(state, action) {
  const s = clone(state);
  try {
    if (!action || !action.type) return { ok: false, error: "No action given.", state };
    if (s.pendingChoice && !PENDING_ALLOWED[action.type]) {
      return { ok: false, error: "A card choice must be resolved first.", state };
    }
    let err = null;
    switch (action.type) {
      case "rollFirstDraft":
        err = rollFirstDraft(s, action);
        break;
      case "draftPick":
        err = draftPick(s, action);
        break;
      case "placeHero":
        err = placeHero(s, action);
        break;
      case "drawCards":
        err = doDrawCards(s, action);
        break;
      case "skipDraw":
        err = doSkipDraw(s, action);
        break;
      case "movePath":
        err = doMovePath(s, action);
        break;
      case "basicAttack":
        err = doBasicAttack(s, action);
        break;
      case "punch":
        err = doPunch(s, action);
        break;
      case "tactical":
        err = doTactical(s, action);
        break;
      case "ultimate":
        err = doUltimate(s, action);
        break;
      case "fernandoBurn":
        err = doFernandoBurn(s, action);
        break;
      case "endTurn":
        err = doEndTurn(s, action);
        break;
      case "chooseDrawnCard":
        err = doChooseDrawnCard(s, action);
        break;
      case "useItem":
        err = "No disposable items exist yet — the full deck is pending from the designer.";
        break;
      default:
        err = "Unknown action type: " + action.type;
    }
    if (err) return { ok: false, error: err, state };
    return { ok: true, state: s };
  } catch (e) {
    return { ok: false, error: (e && e.message) || String(e), state };
  }
}