// Skleggle — abilities for the 2026 roster expansion, updated per the
// designer's 2026-10 feedback. Every handler receives (tk, s, action, piece,
// def) where tk is the engine toolkit, and returns an error string on failure
// or null on success. Handlers validate their own inputs before consuming.

import { SUMMONS } from "./heroes.js";
import { cornerGap } from "./board.js";
import { applyEventChoice, applyLuckyDayChoice, continueLuckyDay } from "./events.js";
import { applyEquipChoice, applyEquipSwapChoice, applyIrinaStealChoice, giveUpgrade, cardName, applyRivalChoice, applyGreedChoice, applyItemTargetChoice, applyOrcsHireChoice, applyQuartermasterChoice, baBonus, nextInspiration, itemReady, markItemUsed } from "./upgrades.js";

const self = (p) => ({ kind: p.kind, id: p.id });

function teamHeroes(s, playerId, excludeId) {
  return Object.values(s.heroes).filter((h) => h.alive && h.playerId === playerId && h.id !== excludeId);
}
function countNamedSummons(s, ownerId, name) {
  return Object.values(s.summons).filter((m) => m.alive && m.ownerId === ownerId && m.name === name).length;
}
function summonAdj(tk, s, hero, key) {
  const spot = tk.randomFreeNear(s, hero.pos, 1);
  if (!spot) return null;
  return tk.summonUnit(s, hero, key, spot);
}
function zoneOptions() {
  return [1, 2, 3, 4, 5, 6].map((z) => ({ key: "z" + z, label: "Zone " + z }));
}

// ---------------------------------------------------------------- buildings (The Architect)
function buildingIndexAt(s, pos) {
  return (s.buildings || []).findIndex(
    (b) => pos.x >= b.x && pos.x < b.x + b.w && pos.y >= b.y && pos.y < b.y + b.h
  );
}
function buildingDist(b, pos) {
  const dx = Math.max(b.x - pos.x, 0, pos.x - (b.x + b.w - 1));
  const dy = Math.max(b.y - pos.y, 0, pos.y - (b.y + b.h - 1));
  return Math.max(dx, dy);
}
function freeSpotBesideBuilding(tk, s, pos, b) {
  for (let r = 1; r <= 4; r++) {
    for (let x = pos.x - r; x <= pos.x + r; x++) {
      for (let y = pos.y - r; y <= pos.y + r; y++) {
        if (Math.max(Math.abs(x - pos.x), Math.abs(y - pos.y)) !== r) continue;
        if (!tk.inBounds(x, y)) continue;
        if (x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h) continue;
        if (tk.buildingAt(s, x, y) || tk.wallRecordAt(s, x, y)) continue;
        return { x, y };
      }
    }
  }
  return null;
}
function freeNearBuilding(tk, s, b) {
  const spots = [];
  for (let x = b.x - 1; x <= b.x + b.w; x++) {
    for (let y = b.y - 1; y <= b.y + b.h; y++) {
      const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
      if (inside || !tk.inBounds(x, y)) continue;
      if (tk.buildingAt(s, x, y) || tk.wallRecordAt(s, x, y)) continue;
      spots.push({ x, y });
    }
  }
  return spots.length ? spots[Math.floor(Math.random() * spots.length)] : null;
}

// ---------------------------------------------------------------- tacticals

const assignGuardian = (tk, s, action, piece) => {
  if (countNamedSummons(s, piece.id, "Celestial Guardian") >= 3) return "There are already 3 Celestial Guardians.";
  const t = tk.validateTargetAlly(s, piece, action, 999, true);
  if (t.error) return t.error;
  const spot = tk.randomFreeNear(s, t.target.pos, 1);
  if (!spot) return "No free square next to that hero.";
  tk.consumeAbility(s, action, "tactical");
  const m = tk.summonUnit(s, piece, "celestial_guardian", spot);
  // the guardian has no movement of its own — it is carried along by its ward
  m.followId = t.target.id;
  m.movement = 0;
  t.target.flags.guardianId = m.id;
  tk.log(s, `${piece.name} summons a Celestial Guardian at (${spot.x}, ${spot.y}) and assigns it to ${t.target.name} — it absorbs their damage (8 HP) and attacks for 4 within 6 spaces.`);
  return null;
};

const flail = (tk, s, action, piece) => {
  tk.consumeAbility(s, action, "tactical");
  const dmg = Math.floor(tk.resolveBA(s, piece) / 2);
  tk.log(s, `${piece.name} flails wildly — ${dmg} damage to everyone within 2 spaces!`);
  tk.allPieces(s).forEach((p) => {
    if (p.playerId !== piece.playerId && tk.cheb(p.pos, piece.pos) <= 2) tk.applyDamage(s, self(p), dmg, "tactical", self(piece), "Flail");
  });
  return null;
};

const eventCancelInfo = () =>
  "Event Cancel is reactive: whenever an event card is drawn and this hero's tactical is ready, you will be asked automatically whether to cancel it.";

// dry run of the engine's pull: does Camo's Tongue Grab actually drag the
// target at least one square closer? A blocked pull must not cost the tactical.
function pullWouldMove(tk, s, piece, target) {
  if (!target || !target.pos) return false;
  if (target.flags && target.flags.shrineImmune) return false;
  const dest = piece.pos;
  const lock = (target.effects || []).find((e) => e.kind === "zoneLock");
  let x = target.pos.x;
  let y = target.pos.y;
  for (let i = 0; i < 99; i++) {
    if (tk.cheb({ x, y }, dest) <= 1) return i > 0;
    const dx = dest.x - x;
    const dy = dest.y - y;
    const step = Math.abs(dx) >= Math.abs(dy) ? { x: x + Math.sign(dx), y } : { x, y: y + Math.sign(dy) };
    if (lock && tk.inBounds(step.x, step.y) && tk.zoneAt(step.x, step.y) !== lock.zone) return i > 0;
    if (!tk.inBounds(step.x, step.y) || tk.buildingAt(s, step.x, step.y) || tk.wallRecordAt(s, step.x, step.y)) return i > 0;
    if (cornerGap(s, x, y, step.x, step.y)) return i > 0;
    x = step.x;
    y = step.y;
  }
  return true;
}

export const NEW_TACTICALS = {
  camo: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    if (!pullWouldMove(tk, s, piece, t.target)) {
      return `${t.target.name} cannot be pulled any closer — Tongue Grab has no effect, so it was not used.`;
    }
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} shoots out his Tongue Grab and pulls ${t.target.name} in!`);
    tk.pullToward(s, t.ref, piece.pos, 99);
    return null;
  },
  ian: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square in a straight or diagonal line (up to 10 spaces).";
    const dx = pos.x - piece.pos.x;
    const dy = pos.y - piece.pos.y;
    const straight = dx === 0 || dy === 0;
    const diag = Math.abs(dx) === Math.abs(dy);
    if ((!straight && !diag) || Math.max(Math.abs(dx), Math.abs(dy)) < 1) return "Sprint runs in one straight or diagonal line.";
    let dist = Math.max(Math.abs(dx), Math.abs(dy));
    if (dist > 10) return "Sprint runs at most 10 spaces.";
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    const lock = (piece.effects || []).find((e) => e.kind === "zoneLock");
    // a building or the board edge stops him early — he runs as far as he can
    let clear = 0;
    for (let i = 1; i <= 10; i++) {
      const q = { x: piece.pos.x + sx * i, y: piece.pos.y + sy * i };
      if (!tk.inBounds(q.x, q.y)) break;
      if (lock && tk.zoneAt(q.x, q.y) !== lock.zone) break;
      if (tk.buildingAt(s, q.x, q.y) || tk.wallRecordAt(s, q.x, q.y)) break;
      const prev = i === 1 ? piece.pos : { x: piece.pos.x + sx * (i - 1), y: piece.pos.y + sy * (i - 1) };
      if (cornerGap(s, prev.x, prev.y, q.x, q.y)) break;
      clear++;
    }
    if (dist > clear) dist = clear;
    if (dist < 1) return "A building or the board edge blocks the sprint immediately.";
    tk.consumeAbility(s, action, "tactical");
    for (let i = 1; i <= dist; i++) {
      piece.pos.x += sx;
      piece.pos.y += sy;
      tk.onEnter(s, piece);
      if (!piece.alive) break;
    }
    if (piece.alive) tk.log(s, `${piece.name} sprints ${dist} space${dist === 1 ? "" : "s"}${dist < 10 && dist === clear && clear < 10 ? " (stopped by an obstacle)" : ""} to (${piece.pos.x}, ${piece.pos.y})!`);
    return null;
  },
  crazy_eyes: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 1, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} casts Curse of Wasting on ${t.target.name}!`);
    tk.applyDamage(s, t.ref, 5, "tactical", self(piece), "Curse of Wasting");
    if (tk.isAliveRef(s, t.ref) && t.target.kind === "hero") {
      tk.addEffect(s, t.target, { kind: "curse", dmg: 2 });
      tk.log(s, `${t.target.name} is cursed — 2 damage at the start of their turns for the rest of the game.`);
    }
    return null;
  },
  rudy: (tk, s, action, piece) => {
    const t = tk.validateTargetAlly(s, piece, action, 999, true);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.addEffect(s, t.target, { kind: "baImmune", untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} raises a Bulwark over ${t.target.name} — enemy basic attacks are blocked until Rudy's next turn.`);
    return null;
  },
  the_inspector: (tk, s, action, piece) => {
    const last = piece.flags.lastAttacked;
    if (!last) return "Copycat needs a previous attack — basic attack someone first.";
    // Slip is a reaction, not an action: attacking Apollo arms Copycat to dodge
    // an attack against the Inspector before his next turn.
    if (last.defId === "apollo") return "Copycat: Slip is a reaction — you'll be offered the dodge when someone attacks you before your next turn.";
    if (last.defId === "uno") return "Copycat: Event Cancel is a reaction — you'll be offered the cancel whenever an event is drawn while Copycat is ready.";
    const copiedDef = s.catalog.heroes.find((d) => d.id === last.defId);
    if (!copiedDef) return "The copied hero is unknown.";
    // tacticals that are aimed at a teammate are aimed at the Inspector himself
    const ALLY_AIMED = ["rudy", "major_dan", "old_man_jenkins", "luminara", "oathsmith"];
    // a target the Inspector picks himself wins; otherwise repeat the remembered one
    const picked = action.targetKind === "hero" && action.targetId ? action.targetId : null;
    const targetId = picked || (ALLY_AIMED.includes(copiedDef.id) ? piece.id : last.targetId);
    const act2 = { ...action, targetKind: "hero", targetId, pieceKind: "hero", pieceId: piece.id };
    const err = tk.runTactical(s, act2, piece, copiedDef);
    if (err) return `Copycat could not repeat ${last.name}'s tactical: ${err}`;
    tk.log(s, `${piece.name} uses Copycat — repeating ${last.name}'s ${copiedDef.tactical.name}!`);
    return null;
  },
  major_dan: (tk, s, action, piece) => {
    const t = tk.validateTargetAlly(s, piece, action, 999, true);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.addEffect(s, t.target, { kind: "splitShield", sourceId: piece.id, untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} shields ${t.target.name} — they take half basic attack damage and the attacker takes the rest.`);
    return null;
  },
  frost: (tk, s, action, piece) => {
    if (countNamedSummons(s, piece.id, "Blizzard Buddy") >= 3) return "Frost already has 3 Blizzard Buddies.";
    tk.consumeAbility(s, action, "tactical");
    const m = summonAdj(tk, s, piece, "blizzard_buddy");
    if (!m) {
      tk.log(s, "No free square next to Frost — no buddy appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Blizzard Buddy at (${m.pos.x}, ${m.pos.y}) — 7 HP, moves 5, attacks for 4 within 1 space.`);
    return null;
  },
  irina: (tk, s, action, piece) => {
    if (countNamedSummons(s, piece.id, "Attack Dog") >= 2) return "Irina already has 2 Attack Dogs.";
    tk.consumeAbility(s, action, "tactical");
    const m = summonAdj(tk, s, piece, "attack_dog");
    if (!m) {
      tk.log(s, "No free square next to Irina — no dog appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons an Attack Dog at (${m.pos.x}, ${m.pos.y}) — 15 HP, moves 9, attacks for 7 within 1 space.`);
    return null;
  },
  swift_arrow: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    const dmg = tk.resolveBA(s, piece) * 3;
    tk.log(s, `${piece.name} fires a TRIPLE SHOT at ${t.target.name} — ${dmg} damage!`);
    tk.applyDamage(s, t.ref, dmg, "tactical", self(piece), "Triple Shot");
    return null;
  },
  old_man_jenkins: (tk, s, action, piece) => {
    const t = tk.validateTargetAlly(s, piece, action, 999, true);
    if (t.error) return t.error;
    // the vegetable occupies that hero's item slot
    if (t.target.itemId) return `${t.target.name}'s item slot is already full.`;
    tk.consumeAbility(s, action, "tactical");
    t.target.itemId = "vegetable";
    t.target.flags.vegetable = (t.target.flags.vegetable || 0) + 1;
    tk.log(s, `${piece.name} hands ${t.target.name} a Fresh Vegetable — it fills an item slot; use "Eat Vegetable" to heal 4 HP whenever they choose.`);
    return null;
  },
  doppelganger: (tk, s, action, piece) => {
    if (countNamedSummons(s, piece.id, "Clone") >= 3) return "There are already 3 Clones.";
    tk.consumeAbility(s, action, "tactical");
    const m = summonAdj(tk, s, piece, "clone");
    if (!m) {
      tk.log(s, "No free square next to her — no clone appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Clone at (${m.pos.x}, ${m.pos.y}).`);
    return null;
  },
  telly: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square to hop to.";
    if (tk.cheb(pos, piece.pos) > 7) return "Short Hop reaches up to 7 spaces.";
    if (tk.buildingAt(s, pos.x, pos.y)) return "You cannot land on a building.";
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} takes a Short Hop to (${pos.x}, ${pos.y}).`);
    tk.teleportTo(s, piece, pos);
    return null;
  },
  krabulon: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick the center square of the 3×3 water wave (within 10 spaces).";
    if (tk.cheb(pos, piece.pos) > 10) return "Water Wave reaches up to 10 spaces.";
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} sends a Water Wave crashing at (${pos.x}, ${pos.y})!`);
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Water Wave: which way does it shove everyone inside?",
      options: [
        { key: "pushN", label: "Push North (↑)" },
        { key: "pushS", label: "Push South (↓)" },
        { key: "pushE", label: "Push East (→)" },
        { key: "pushW", label: "Push West (←)" },
        { key: "pull", label: "Pull toward Krabulon" }
      ],
      meta: { about: "krabWave", heroId: piece.id, pos: { x: pos.x, y: pos.y } }
    });
    return null;
  },
  c137: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick the square the grenade lands on (4R).";
    if (tk.cheb(pos, piece.pos) > 4) return "The grenade reaches up to 4 spaces.";
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} lobs a Grenade at (${pos.x}, ${pos.y}) — 13 damage to everyone within 2 spaces!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && tk.cheb(p.pos, pos) <= 2) {
        tk.applyDamage(s, self(p), 13, "tactical", self(piece), "Grenade");
      }
    });
    return null;
  },
  machine_whisperer: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square within 1 space of the Machine Whisperer to deploy the sentry.";
    if (!tk.inBounds(pos.x, pos.y)) return "That square is off the board.";
    if (tk.cheb(pos, piece.pos) > 1) return "The sentry must be deployed within 1 space of the Machine Whisperer.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot deploy the sentry on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    const old = Object.values(s.summons).find((m) => m.alive && m.ownerId === piece.id && m.summonKey === "sentry_1");
    if (old) {
      old.alive = false;
      old.pos = null;
      tk.log(s, "The old sentry is packed up.");
    }
    tk.summonUnit(s, piece, "sentry_1", pos);
    tk.log(s, `${piece.name} deploys a Sentry 1.0 at (${pos.x}, ${pos.y}) — 15 HP, one attack a turn for 7 at range 10.`);
    return null;
  },
  oakley: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square within 1 space of Oakley to plant the flower.";
    if (!tk.inBounds(pos.x, pos.y)) return "That square is off the board.";
    if (tk.cheb(pos, piece.pos) > 1) return "The flower must be planted within 1 space of Oakley.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot plant a flower on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "flower", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, hp: 3 });
    tk.log(s, `${piece.name} plants a flower at (${pos.x}, ${pos.y}) — his team heals +1 HP per flower at the start of their turns.`);
    return null;
  },
  hex: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square for the totem.";
    if (tk.cheb(pos, piece.pos) > 1) return "The totem must be placed within 1 space of Hex.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot place the totem on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "totem", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, hp: 10 });
    tk.log(s, `${piece.name} places a Totem at (${pos.x}, ${pos.y}) — enemies must destroy it before basic attacking ${piece.name}. Neither team can attack their own totem.`);
    return null;
  },
  senshi: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick the center square of the smoke bomb.";
    if (tk.cheb(pos, piece.pos) > 5) return "Smoke Bomb reaches up to 5 spaces.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "smoke", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, size: 3, untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} drops a Smoke Bomb at (${pos.x}, ${pos.y}) — attacks on characters inside may miss until his next turn.`);
    return null;
  },
  ambrosia: (tk, s, action, piece) => {
    // Blade Bind needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 999, "tactical", true);
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Blade Bind needs an enemy hero.";
    const enemyHeroes = Object.values(s.heroes).filter((h) => h.alive && h.playerId === t.target.playerId);
    if (enemyHeroes.length <= 1) return "Blade Bind does not work while the enemy team has only one hero left.";
    tk.consumeAbility(s, action, "tactical");
    tk.addEffect(s, t.target, { kind: "banBA", vsPlayerId: piece.playerId, untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} binds ${t.target.name}'s blade — they cannot basic attack her team until after her next turn (they can still be attacked normally).`);
    return null;
  },
  insectus: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Metamorphosis: choose a permanent buff",
      options: [
        { key: "hp", label: "+5 max HP" },
        { key: "ba", label: "+2 basic attack damage" },
        { key: "range", label: "+1 basic attack range" },
        { key: "move", label: "+1 movement" }
      ],
      meta: { about: "insectus", kind: "tactical", heroId: piece.id, mult: 1 }
    });
    return null;
  },
  henry: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 999, "tactical");
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Mark Target needs an enemy hero.";
    tk.consumeAbility(s, action, "tactical");
    piece.flags.markedId = t.target.id;
    tk.log(s, `${piece.name} marks ${t.target.name} — they now carry the MARK badge, and his team's basic attacks deal +2 damage to them until the mark changes.`);
    return null;
  },
  lord_of_extinction: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Zone Lock: choose a zone — enemy heroes there cannot leave for 1 turn (not even with abilities)",
      options: zoneOptions(),
      meta: { about: "zoneLock", kind: "tactical", heroId: piece.id }
    });
    return null;
  },
  luminara: assignGuardian,
  oathsmith: assignGuardian,
  max_fenrir: (tk, s, action, piece) => {
    const enemies = tk.allPieces(s).filter((p) => p.playerId !== piece.playerId);
    if (!enemies.length) return "No enemy to dash to.";
    let best = enemies[0];
    enemies.forEach((e) => {
      if (tk.cheb(e.pos, piece.pos) < tk.cheb(best.pos, piece.pos)) best = e;
    });
    tk.consumeAbility(s, action, "tactical");
    const spot = tk.randomFreeNear(s, best.pos, 1);
    if (spot) {
      tk.teleportTo(s, piece, spot);
      tk.log(s, `${piece.name} uses Wolf Dash — he closes in on ${best.name}!`);
    } else {
      tk.log(s, `${piece.name} dashes — but there is no free square next to ${best.name}.`);
    }
    tk.applyDamage(s, self(best), 10, "tactical", self(piece), "Wolf Dash");
    return null;
  },
  bite_bite: flail,
  howey: flail,
  traitor_joe: (tk, s, action, piece) => {
    const allies = teamHeroes(s, piece.playerId, piece.id).filter((a) => a.hp > 1);
    tk.consumeAbility(s, action, "tactical");
    if (!allies.length) {
      tk.log(s, "No teammate has HP to spare — the Siphon fizzles.");
      return null;
    }
    piece.flags.siphonedIds = [];
    const options = [];
    allies.forEach((x) =>
      [1, 2, 3].forEach((n) => {
        if (x.hp - 1 >= n) options.push({ key: x.id + ":" + n, label: `${x.name} — ${n} HP` });
      })
    );
    options.push({ key: "done", label: "Done siphoning" });
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Siphon: steal HP from teammates (you heal double what you steal). Pick as many times as you like.",
      options,
      meta: { about: "siphon", heroId: piece.id }
    });
    return null;
  },
  lantern_keeper: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square for the lantern.";
    if (tk.cheb(pos, piece.pos) > 1) return "The lantern must be placed within 1 space.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot place the lantern on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "lantern", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, hp: 7 });
    tk.log(s, `${piece.name} places a Lantern at (${pos.x}, ${pos.y}) — allies within 2 spaces gain +3 basic attack range (the amber ring shows who is buffed).`);
    return null;
  },
  olaf: (tk, s, action, piece) => {
    const t = tk.validateTargetAny(s, piece, action, 1);
    if (t.error) return t.error;
    const offBoard = action.offBoard || (action.pos && !tk.inBounds(action.pos.x, action.pos.y));
    if (offBoard) {
      const edge = Math.min(t.target.pos.x + 1, t.target.pos.y + 1, tk.BOARD_W - t.target.pos.x, tk.BOARD_H - t.target.pos.y);
      if (edge > 10) return "They must be within 10 spaces of the board edge to be thrown off it.";
      tk.consumeAbility(s, action, "tactical");
      tk.log(s, `${piece.name} hurls ${t.target.name} clean off the board!`);
      tk.applyDamage(s, t.ref, 5, "tactical", self(piece), "thrown off the board");
      if (tk.isAliveRef(s, t.ref)) tk.respawn(s, t.target);
      return null;
    }
    const pos = action.pos;
    if (!pos) return "Pick where to throw them (up to 10 spaces) — or use the off-board throw.";
    if (tk.cheb(pos, piece.pos) > 10) return "Throw reaches up to 10 spaces.";
    tk.consumeAbility(s, action, "tactical");
    const blockedLanding = tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y);
    if (blockedLanding) {
      tk.log(s, `${piece.name} hurls ${t.target.name} into an obstacle at (${pos.x}, ${pos.y}) — 10 damage!`);
      tk.applyDamage(s, t.ref, 10, "tactical", self(piece), "thrown into an obstacle");
      if (tk.isAliveRef(s, t.ref)) {
        const spot = tk.randomFreeNear(s, pos, 3);
        if (spot) tk.teleportTo(s, t.target, spot);
      }
      return null;
    }
    const victims = tk.allPieces(s).filter((v) => v.id !== t.target.id && v.playerId !== piece.playerId && v.pos.x === pos.x && v.pos.y === pos.y);
    tk.log(s, `${piece.name} hurls ${t.target.name} to (${pos.x}, ${pos.y})!`);
    tk.teleportTo(s, t.target, pos);
    if (victims.length) {
      // a teammate thrown at an enemy walks away unharmed — only the enemy takes the hit
      const friendly = t.target.playerId === piece.playerId;
      tk.log(
        s,
        friendly
          ? `${t.target.name} crashes into ${victims.map((v) => v.name).join(", ")} — 10 damage to the enemy, and none to ${t.target.name}!`
          : `${t.target.name} crashes into ${victims.map((v) => v.name).join(", ")} — 10 damage to everyone involved!`
      );
      victims.forEach((v) => tk.applyDamage(s, self(v), 10, "tactical", self(piece), "hit by a thrown character"));
      if (!friendly && tk.isAliveRef(s, t.ref)) tk.applyDamage(s, t.ref, 10, "tactical", self(piece), "thrown into an enemy");
    }
    return null;
  },
  blood_moon: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} drags ${t.target.name} closer with Grave Pull!`);
    tk.pullToward(s, t.ref, piece.pos, 4);
    return null;
  },
  uno: eventCancelInfo,
  jitter: eventCancelInfo,
  emerson: eventCancelInfo,
  architect: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a building to tunnel to.";
    const here = (s.buildings || []).findIndex((b) => buildingDist(b, piece.pos) <= 1);
    if (here === -1) return "Architect's Advantage needs a building within 1 space to open a tunnel.";
    const idx = buildingIndexAt(s, pos);
    if (idx === -1) return "Pick a square on a building.";
    if (idx === here) return "That is the building he is standing beside — pick any OTHER building.";
    const target = s.buildings[idx];
    let spot = action.dest || null;
    if (spot) {
      const ringX = spot.x >= target.x - 1 && spot.x <= target.x + target.w;
      const ringY = spot.y >= target.y - 1 && spot.y <= target.y + target.h;
      const inside = spot.x >= target.x && spot.x < target.x + target.w && spot.y >= target.y && spot.y < target.y + target.h;
      if (!ringX || !ringY || inside) return "Pick a square right beside that building.";
      if (!tk.inBounds(spot.x, spot.y)) return "That square is off the board.";
      if (tk.buildingAt(s, spot.x, spot.y) || tk.wallRecordAt(s, spot.x, spot.y)) return "That square is blocked.";
    } else {
      spot = freeNearBuilding(tk, s, target);
      if (!spot) return "There is no free square next to that building.";
    }
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} takes a hidden tunnel and steps out at (${spot.x}, ${spot.y}) beside the building at (${target.x}, ${target.y}).`);
    tk.teleportTo(s, piece, spot);
    return null;
  }
};
// ---------------------------------------------------------------- ultimates

const pounce = (tk, s, action, piece) => {
  const enemies = tk.allPieces(s).filter((p) => p.playerId !== piece.playerId && p.kind !== "summon");
  if (!enemies.length) return "No enemy to pounce.";
  let best = enemies[0];
  enemies.forEach((e) => {
    if (e.hp < best.hp) best = e;
  });
  tk.consumeAbility(s, action, "ultimate");
  const spot = tk.randomFreeNear(s, best.pos, 1);
  if (spot) tk.teleportTo(s, piece, spot);
  const dmg = tk.resolveBA(s, piece) * 2;
  tk.log(s, `${piece.name} POUNCES on ${best.name} for ${dmg} damage!`);
  const dealt = tk.applyDamage(s, self(best), dmg, "ultimate", self(piece), "Pounce");
  if (dealt > 0) {
    tk.heal(s, self(piece), Math.floor(dealt / 2));
    tk.log(s, `${piece.name} heals ${Math.floor(dealt / 2)} from the feast.`);
  }
  return null;
};

const retaliation = (tk, s, action, piece) => {
  const dmgFrom = piece.dmgFrom || {};
  let bestId = null;
  let best = 0;
  Object.entries(dmgFrom).forEach(([aid, amt]) => {
    const a = s.heroes[aid] || s.summons[aid];
    if (amt > best && a && a.alive) {
      best = amt;
      bestId = aid;
    }
  });
  if (!bestId) return "No one has damaged this hero since their last turn.";
  tk.consumeAbility(s, action, "ultimate");
  const attacker = s.heroes[bestId] || s.summons[bestId];
  const dmg = Math.floor(best * 1.5);
  tk.log(s, `${piece.name} Retaliates against ${attacker.name} for ${dmg} damage!`);
  tk.applyDamage(s, self(attacker), dmg, "ultimate", self(piece), "Retaliation");
  return null;
};

export const NEW_ULTIMATES = {
  camo: (tk, s, action, piece) => {
    const t = tk.validateTargetAlly(s, piece, action, 999, false);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "ultimate");
    // the cloak lasts a full round — until Camo's team's next turn begins
    tk.addEffect(s, t.target, { kind: "invisible", untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} cloaks ${t.target.name} — they cannot be hit for 1 full round (until ${piece.name}'s team's next turn).`);
    return null;
  },
  ian: (tk, s, action, piece) => {
    // Stunning Blow needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 10, "ultimate", true);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} lands a Stunning Blow on ${t.target.name}!`);
    tk.applyDamage(s, t.ref, 17, "ultimate", self(piece), "Stunning Blow");
    if (tk.isAliveRef(s, t.ref) && t.target.kind === "hero") {
      tk.addEffect(s, t.target, { kind: "stun" });
      tk.log(s, `${t.target.name} will miss their next turn.`);
    }
    return null;
  },
  crazy_eyes: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    piece.flags.frenzy = true;
    tk.addEffect(s, piece, { kind: "ba", value: 3, fromFrenzy: true });
    tk.addEffect(s, piece, { kind: "moveMult", value: 2, fromFrenzy: true });
    tk.log(s, `${piece.name} enters a FRENZY — +3 basic attack damage and double movement! It persists while an enemy stays within 10 spaces at the end of his turns.`);
    return null;
  },
  rudy: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    teamHeroes(s, piece.playerId).forEach((a) => tk.addEffect(s, a, { kind: "baImmune", untilOwnTurnStartOf: piece.playerId }));
    tk.log(s, `${piece.name} raises a Team Bulwark — his whole team cannot take basic attack damage until after his next turn.`);
    return null;
  },
  the_inspector: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick where the flashbang lands.";
    if (tk.cheb(pos, piece.pos) > 8) return "Flashbang reaches up to 8 spaces.";
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} lobs a Flashbang at (${pos.x}, ${pos.y})!`);
    // every enemy character caught in the blast — and the creator of every enemy
    // object caught in it — has what they put on the board shattered
    const creators = new Set();
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && tk.cheb(p.pos, pos) <= 6) {
        // silenced for exactly one of the victim's own turns — keyed to the
        // victim, not to the Inspector's next turn (which may never come)
        p.effects = (p.effects || []).filter((e) => e.kind !== "abilityLock");
        tk.addEffect(s, p, { kind: "abilityLock", ownTurnsLeft: 1 });
        creators.add(p.id);
      }
    });
    (s.objects || []).forEach((o) => {
      if (o.playerId === piece.playerId || o.x == null || o.y == null || !o.ownerId) return;
      if (tk.cheb({ x: o.x, y: o.y }, pos) <= 6) creators.add(o.ownerId);
    });
    // summons die when the blast catches them or the character who raised them
    Object.values(s.summons).forEach((m) => {
      if (!m.alive || m.playerId === piece.playerId) return;
      const caught = creators.has(m.id) || creators.has(m.ownerId) || (m.pos && tk.cheb(m.pos, pos) <= 6);
      if (!caught) return;
      m.alive = false;
      m.pos = null;
      tk.log(s, `${m.name} is destroyed by the Flashbang!`);
    });
    // Grigri's walls, Fernando's coals, Rudy's planted objects and the like go too
    const before = (s.objects || []).length;
    s.objects = (s.objects || []).filter((o) => !(o.playerId !== piece.playerId && o.ownerId && creators.has(o.ownerId)));
    if ((s.objects || []).length !== before) {
      tk.log(s, `Everything the characters caught in the blast put on the board is destroyed (${before - s.objects.length} piece(s)).`);
    }
    tk.log(s, "Characters within 6 squares of the blast cannot use abilities for 1 turn.");
    return null;
  },
  major_dan: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    teamHeroes(s, piece.playerId).forEach((a) => {
      tk.heal(s, self(a), 7);
      a.effects = (a.effects || []).filter((e) => !["curse", "stun", "abilityLock", "cursedGround"].includes(e.kind));
    });
    tk.log(s, `${piece.name} sounds the Rally Cry — his team heals 7 HP and shakes off every affliction!`);
    return null;
  },
  frost: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} unleashes Winter's Wrath!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId) {
        tk.applyDamage(s, self(p), 10, "ultimate", self(piece), "Winter's Wrath");
        if (tk.isAliveRef(s, self(p))) tk.addEffect(s, p, { kind: "moveMult", value: 0.5, untilOwnTurnStartOf: piece.playerId });
      }
    });
    tk.log(s, "All enemies are frozen — their movement is halved for 1 turn.");
    return null;
  },
  irina: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    piece.effects = (piece.effects || []).filter((e) => !e.elephant);
    tk.addEffect(s, piece, { kind: "moveAdd", value: 1, elephant: true });
    tk.addEffect(s, piece, { kind: "ba", value: 1, elephant: true });
    // the elephant is a riding state on Irina, not a separate piece: it has 20 HP
    // and takes every wound she takes
    piece.flags.elephantHp = 20;
    piece.flags.irinaHits = [];
    tk.log(s, `${piece.name} mounts her WAR ELEPHANT — +1 movement and +1 basic attack damage, and it absorbs the next 20 HP of damage she would take. Every enemy she moves through or lands on takes 6 damage (once each per turn).`);
    return null;
  },
  swift_arrow: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick where to build the campfire.";
    if (tk.cheb(pos, piece.pos) > 1) return "The campfire must be built within 1 square of Swift Arrow.";
    if (!tk.inBounds(pos.x, pos.y)) return "That square is off the board.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot build it on a building or wall.";
    tk.consumeAbility(s, action, "ultimate");
    s.objects = s.objects.filter((o) => !(o.type === "campfire" && o.playerId === piece.playerId));
    s.objects.push({ id: "o" + s.nextId++, type: "campfire", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y });
    tk.log(s, `${piece.name} builds a Campfire at (${pos.x}, ${pos.y}) — teammates can teleport next to it for 1 action point (To Campfire button).`);
    return null;
  },
  old_man_jenkins: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} triggers a Demolition Shockwave!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId) return;
      let hits = 0;
      (s.buildings || []).forEach((b) => {
        const dx = Math.max(b.x - p.pos.x, 0, p.pos.x - (b.x + b.w - 1));
        const dy = Math.max(b.y - p.pos.y, 0, p.pos.y - (b.y + b.h - 1));
        if (Math.max(dx, dy) <= 2) hits++;
      });
      if (hits > 0) tk.applyDamage(s, self(p), 7 * hits, "ultimate", self(piece), `Demolition Shockwave (${hits} building${hits > 1 ? "s" : ""})`);
    });
    return null;
  },
  doppelganger: (tk, s, action, piece) => {
    const n = countNamedSummons(s, piece.id, "Clone");
    tk.consumeAbility(s, action, "ultimate");
    if (n > 0) tk.addEffect(s, piece, { kind: "ba", value: 2 * n });
    tk.log(s, `${piece.name} channels her clones — permanently +${2 * n} basic attack damage (${n} living clone${n === 1 ? "" : "s"}).`);
    return null;
  },
  apollo: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 1, "ultimate");
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Wrestling Takedown needs an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} wrestles ${t.target.name} to the ground — they miss their next turn!`);
    tk.addEffect(s, t.target, { kind: "stun" });
    return null;
  },
  telly: (tk, s, action, piece) => {
    const t = tk.validateTargetAny(s, piece, action, 11);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} fires his Warp Beam at ${t.target.name}!`);
    if (t.target.playerId !== piece.playerId) tk.applyDamage(s, t.ref, 5, "ultimate", self(piece), "Warp Beam");
    if (!tk.isAliveRef(s, t.ref)) return null;
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: `Warp Beam: where does ${t.target.name} reappear?`,
      options: [
        { key: "beside", label: "Right next to Telly" },
        { key: "nearOrigin", label: "Within 7 spaces of where they stood" },
        { key: "offBoard", label: "Off the board (-5, they respawn)" }
      ],
      meta: { about: "tellyWarp", heroId: piece.id, targetKind: t.target.kind, targetId: t.target.id, origin: { x: t.target.pos.x, y: t.target.pos.y } }
    });
    return null;
  },
  krabulon: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick where the whirlpool spawns (within 8 spaces of Krabulon).";
    if (tk.cheb(pos, piece.pos) > 8) return "The whirlpool must spawn within 8 spaces of Krabulon.";
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} opens a WHIRLPOOL at (${pos.x}, ${pos.y}) — everything within 5 spaces is dragged in!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId) return;
      if (tk.cheb(p.pos, pos) > 5) return;
      tk.applyDamage(s, self(p), 5, "ultimate", self(piece), "Whirlpool");
      if (tk.isAliveRef(s, self(p))) tk.pullToward(s, self(p), pos, 3);
    });
    return null;
  },
  machine_whisperer: (tk, s, action, piece) => {
    const sentry = Object.values(s.summons).find((m) => m.alive && m.ownerId === piece.id && m.summonKey === "sentry_1");
    tk.consumeAbility(s, action, "ultimate");
    if (!sentry) {
      const m = summonAdj(tk, s, piece, "sentry_2");
      if (!m) {
        tk.log(s, "No free square next to the Machine Whisperer — no robot appears.");
        return null;
      }
      tk.log(s, `${piece.name} builds a SENTRY 2.0 from scratch — 20 HP, moves 4, attacks every turn for 14 at range 7.`);
      return null;
    }
    const d = SUMMONS.sentry_2;
    sentry.summonKey = "sentry_2";
    sentry.name = d.name;
    sentry.maxHp += 20;
    sentry.hp += 20;
    sentry.movement = d.movement;
    // no action points: like every other summon it gets one move and one basic
    // attack each turn, and it can act on the turn it is upgraded
    sentry.actions = d.actions != null ? d.actions : null;
    sentry.actionsLeft = 0;
    sentry.range = d.range;
    sentry.baDamage = JSON.parse(JSON.stringify(d.baDamage));
    tk.log(s, `${piece.name} upgrades the sentry to SENTRY 2.0 — it stands up with +20 HP, moves 4, attacks every turn for 14 at range 7!`);
    return null;
  },
  oakley: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    for (let i = 0; i < 2; i++) {
      const spot = tk.randomFreeNear(s, piece.pos, 1);
      if (spot) s.objects.push({ id: "o" + s.nextId++, type: "flower", playerId: piece.playerId, ownerId: piece.id, x: spot.x, y: spot.y, hp: 3 });
    }
    const flowers = s.objects.filter((o) => o.type === "flower" && o.playerId === piece.playerId).length;
    const dmg = flowers * 3;
    tk.log(s, `${piece.name} releases a Pollen Burst — ${flowers} flower${flowers === 1 ? "" : "s"} × 3 = ${dmg} damage to enemies within 8 spaces!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && tk.cheb(p.pos, piece.pos) <= 8) tk.applyDamage(s, self(p), dmg, "ultimate", self(piece), "Pollen Burst");
    });
    return null;
  },
  hex: (tk, s, action, piece) => {
    // Possession reaches the whole board and needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate", true);
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Possession needs an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    const victim = t.target;
    victim.actionsLeft = 4;
    victim.movesUsed = 0;
    victim.basicAttackUsed = false;
    victim.punchUsed = false;
    victim.baTargets = [];
    victim.tacticalUsed = false;
    victim.ultimateUsed = false;
    s.turn.possession = { heroId: victim.id, actionsLeft: 4 };
    tk.log(s, `${piece.name} POSSESSES ${victim.name} — perform up to 4 actions as them, including attacking their own teammates (their ability tokens are not spent). Click them on the board!`);
    return null;
  },
  ambrosia: (tk, s, action, piece) => {
    // Wither needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate", true);
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Wither needs an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    const b = t.target.baDamage;
    if (b.type === "fixed") b.value = Math.max(1, b.value - 3);
    else b.mult = Math.max(1, (b.mult || 1) - 1);
    tk.log(s, `${piece.name} Withers ${t.target.name} — their basic attack weakens permanently.`);
    return null;
  },
  insectus: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Metamorphosis Surge: choose a permanent buff (doubled) — Cocoon activates too",
      options: [
        { key: "hp", label: "+10 max HP" },
        { key: "ba", label: "+4 basic attack damage" },
        { key: "range", label: "+2 basic attack range" },
        { key: "move", label: "+2 movement" }
      ],
      meta: { about: "insectus", kind: "ultimate", heroId: piece.id, mult: 2 }
    });
    return null;
  },
  henry: (tk, s, action, piece) => {
    if (!piece.flags.markedId) return "Mark a target first (Mark Target).";
    const marked = s.heroes[piece.flags.markedId];
    if (!marked || !marked.alive) return "The marked target is gone.";
    tk.consumeAbility(s, action, "ultimate");
    tk.addEffect(s, piece, { kind: "focus", untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} calls Focus Fire on ${marked.name} — his team deals +3 basic attack damage to them this turn.`);
    return null;
  },
  captain_redfoot: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Summon Skeleton Crew: choose a zone — 5 Skeleton Pirates rise there, sharing one 25 HP pool",
      options: zoneOptions(),
      meta: { about: "skeletons", kind: "ultimate", heroId: piece.id }
    });
    return null;
  },
  lord_of_extinction: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Declare Extinction: choose a zone to turn into a Zone of Extinction",
      options: zoneOptions(),
      meta: { about: "extinction", kind: "ultimate", heroId: piece.id }
    });
    return null;
  },
  turtinator: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.addEffect(s, piece, { kind: "baImmune", untilOwnTurnStartOf: piece.playerId });
    teamHeroes(s, piece.playerId).forEach((a) => {
      if (tk.cheb(a.pos, piece.pos) <= 3) tk.addEffect(s, a, { kind: "baImmune", untilOwnTurnStartOf: piece.playerId });
    });
    tk.log(s, `${piece.name} extends his Shell Shelter — he and allies within 3 spaces (see the circle) cannot take basic attack damage until after his next turn.`);
    return null;
  },
  luminara: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    const m = summonAdj(tk, s, piece, "celestial_warden");
    if (!m) {
      tk.log(s, "No free square next to her — no warden appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Celestial Warden at (${m.pos.x}, ${m.pos.y}) — 20 HP, 15 damage, range 2, moves 10.`);
    return null;
  },
  oathsmith: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    const m = summonAdj(tk, s, piece, "celestial_warden");
    if (!m) {
      tk.log(s, "No free square next to him — no warden appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Celestial Warden at (${m.pos.x}, ${m.pos.y}).`);
    return null;
  },
  max_fenrir: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    piece.baDamage = { type: "fixed", value: 15 };
    piece.range = 2;
    piece.movement = 5;
    piece.flags.werewolf = true;
    tk.log(s, `${piece.name} TRANSFORMS into a werewolf — 15 basic attack damage, range 2, movement 5. Permanently!`);
    return null;
  },
  bite_bite: pounce,
  howey: pounce,
  uno: retaliation,
  jitter: retaliation,
  emerson: retaliation,
  traitor_joe: (tk, s, action, piece) => {
    const allies = teamHeroes(s, piece.playerId, piece.id);
    if (!allies.length) return "No teammates to commandeer from.";
    tk.consumeAbility(s, action, "ultimate");
    let stolenAP = 0;
    let extraBA = 0;
    let extraPunch = 0;
    allies.forEach((a) => {
      stolenAP += a.actionsLeft;
      a.actionsLeft = 0;
      if (!a.basicAttackUsed) {
        a.basicAttackUsed = true;
        extraBA++;
      }
      if (!a.punchUsed) {
        a.punchUsed = true;
        extraPunch++;
      }
    });
    piece.actionsLeft += stolenAP;
    piece.flags.extraBA = (piece.flags.extraBA || 0) + extraBA;
    piece.flags.extraPunch = (piece.flags.extraPunch || 0) + extraPunch;
    tk.log(s, `${piece.name} COMMANDEERS his team — +${stolenAP} actions, ${extraBA} extra basic attack${extraBA === 1 ? "" : "s"}, ${extraPunch} extra punch${extraPunch === 1 ? "" : "es"}!`);
    return null;
  },
  lantern_keeper: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    teamHeroes(s, piece.playerId).forEach((a) => tk.addEffect(s, a, { kind: "rangeInf", untilOwnTurnStartOf: piece.playerId }));
    tk.log(s, `${piece.name} lights the Beacon of Infinity — his whole team has unlimited basic attack range this turn.`);
    return null;
  },
  olaf: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.heal(s, self(piece), 10);
    piece.flags.sleeping = true;
    // falling asleep ends his turn at once — no more actions once the ultimate is used
    piece.actionsLeft = 0;
    tk.addEffect(s, piece, { kind: "stun" });
    teamHeroes(s, piece.playerId).forEach((a) => tk.addEffect(s, a, { kind: "armorAdd", value: 5, untilOwnTurnStartOf: piece.playerId }));
    tk.log(s, `${piece.name} falls into a Deep Sleep — his turn is over, he misses his next turn, heals 10, and allies gain +5 armor. If attacked, he wakes up ENRAGED!`);
    return null;
  },
  blood_moon: (tk, s, action, piece) => {
    // Cursed Ground reaches any enemy anywhere on the board, buildings and all
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate", true);
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Cursed Ground needs an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    tk.addEffect(s, t.target, { kind: "cursedGround", turns: 2, sourceId: piece.id });
    tk.log(s, `${piece.name} lays Cursed Ground under ${t.target.name} — every space they move, for ANY reason, costs 3 HP for 2 of their turns.`);
    return null;
  },
  architect: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick the building to move (8R).";
    const idx = buildingIndexAt(s, pos);
    if (idx === -1) return "Pick a square on a building.";
    const b = s.buildings[idx];
    if (buildingDist(b, piece.pos) > 8) return "Blueprint Migration reaches up to 8 spaces.";
    // launching it clean off the board: the building leaves play entirely
    if (action.offBoard) {
      tk.consumeAbility(s, action, "ultimate");
      s.pendingChoice = null;
      s.buildings = (s.buildings || []).filter((q) => q !== b);
      tk.log(s, `${piece.name} hurls the building at (${b.x}, ${b.y}) clean off the board — it is gone for good.`);
      return null;
    }
    const dest = action.dest;
    if (!dest) return "Drop the building within 5 squares of where it stood.";
    const dx = dest.x - b.x;
    const dy = dest.y - b.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) > 5) return "The building can only be dropped within 5 squares of where it stood.";
    if (dx === 0 && dy === 0) return "That is where the building already stands.";
    // the drop may carry the building past the edge of the board: whatever no
    // longer fits on the battlefield is gone with it
    const left = Math.max(0, dest.x);
    const top = Math.max(0, dest.y);
    const kept = {
      x: left,
      y: top,
      w: Math.min(dest.x + b.w, tk.BOARD_W) - left,
      h: Math.min(dest.y + b.h, tk.BOARD_H) - top
    };
    const onBoard = kept.w > 0 && kept.h > 0 ? kept : null;
    if (onBoard) {
      const clash = (s.buildings || []).some(
        (q) => q !== b && onBoard.x < q.x + q.w && onBoard.x + onBoard.w > q.x && onBoard.y < q.y + q.h && onBoard.y + onBoard.h > q.y
      );
      if (clash) return "Another building is already there.";
    }
    tk.consumeAbility(s, action, "ultimate");
    s.pendingChoice = null;
    const from = { x: b.x, y: b.y };
    // the building grinds across the field: everyone caught anywhere along its
    // path is slammed and shoved along with it — not only whoever ends up under
    // its final footprint
    const steps = Math.max(Math.abs(dx), Math.abs(dy));
    const path = [];
    for (let i = 0; i <= steps; i++) {
      path.push({ x: b.x + Math.round((dx * i) / steps), y: b.y + Math.round((dy * i) / steps) });
    }
    const swept = tk.allPieces(s).filter(
      (p) =>
        p.alive &&
        p.id !== piece.id &&
        p.pos &&
        path.some((q) => p.pos.x >= q.x && p.pos.x < q.x + b.w && p.pos.y >= q.y && p.pos.y < q.y + b.h)
    );
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    // carried past the edge of the battlefield — off they go
    const shoveOff = (p) => {
      tk.log(s, `${p.name} is dragged off the board by the building!`);
      tk.applyDamage(s, self(p), 5, "ultimate", self(piece), "carried off the board");
      if (tk.isAliveRef(s, self(p))) tk.respawn(s, p);
    };
    if (!onBoard) {
      s.buildings = (s.buildings || []).filter((q) => q !== b);
      tk.log(s, `${piece.name} hurls the building off the board — the tiles at (${from.x}, ${from.y}) are dragged off the battlefield and are gone.`);
      swept.forEach((p) => {
        if (p.playerId !== piece.playerId) {
          tk.applyDamage(s, self(p), 10, "ultimate", self(piece), "Blueprint Migration");
          if (!tk.isAliveRef(s, self(p))) return;
        }
        shoveOff(p);
      });
      return null;
    }
    b.x = onBoard.x;
    b.y = onBoard.y;
    b.w = onBoard.w;
    b.h = onBoard.h;
    tk.log(s, `${piece.name} redraws the blueprints — the building at (${from.x}, ${from.y}) grinds across to (${b.x}, ${b.y}).`);
    swept.forEach((p) => {
      const ally = p.playerId === piece.playerId;
      if (!ally) {
        tk.applyDamage(s, self(p), 10, "ultimate", self(piece), "Blueprint Migration");
        if (!tk.isAliveRef(s, self(p)) || !p.pos) return;
      }
      // shoved the way the building travelled, straight past its landing footprint
      let cx = p.pos.x + dx;
      let cy = p.pos.y + dy;
      let guard = 0;
      while (cx >= b.x && cx < b.x + b.w && cy >= b.y && cy < b.y + b.h && guard++ < 40) {
        cx += sx;
        cy += sy;
      }
      let spot = null;
      if (tk.inBounds(cx, cy)) {
        spot = tk.buildingAt(s, cx, cy) || tk.wallRecordAt(s, cx, cy) ? freeSpotBesideBuilding(tk, s, { x: cx, y: cy }, b) : { x: cx, y: cy };
      }
      if (!spot) {
        shoveOff(p);
        return;
      }
      p.pos = spot;
      tk.log(s, ally ? `${p.name} is pushed clear to (${spot.x}, ${spot.y}).` : `${p.name} is bulldozed along to (${spot.x}, ${spot.y}).`);
      tk.onEnter(s, p);
    });
    return null;
  }
};

// ---------------------------------------------------------------- extra actions
// Hero-specific passive actions surfaced as buttons. Each takes (tk, s, action, piece).

export const EXTRA_ACTIONS = {
  mirrorDie: (tk, s, action, piece) => {
    if ((piece.flags.mirrorUses || 0) >= 2) return "Mirror Die can only be used twice per game.";
    piece.flags.mirrorUses = (piece.flags.mirrorUses || 0) + 1;
    const r = tk.roll(s);
    if (r % 2 === 0) {
      tk.addEffect(s, piece, { kind: "baX2", untilOwnTurnStartOf: piece.playerId });
      Object.values(s.summons).forEach((m) => {
        if (m.alive && m.ownerId === piece.id) tk.addEffect(s, m, { kind: "baX2", untilOwnTurnStartOf: piece.playerId });
      });
      tk.log(s, `${piece.name} rolls a ${r} — EVEN! Her and her clones deal double basic attack damage this turn!`);
    } else {
      tk.addEffect(s, piece, { kind: "baHalf", untilOwnTurnStartOf: piece.playerId });
      tk.log(s, `${piece.name} rolls a ${r} — odd. Her damage dealt is halved this turn.`);
    }
    return null;
  },
  irinaSteal: (tk, s, action, piece) => {
    if (piece.flags.stealUsed) return "Pickpocket can be attempted once per turn.";
    // Pickpocket needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 999, "tactical", true);
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Pickpocket needs an enemy hero.";
    if (!t.target.upgrades || !t.target.upgrades.length) return "That hero has no upgrade to steal yet (the full deck is pending).";
    piece.flags.stealUsed = true;
    const r = tk.roll(s);
    tk.log(s, `${piece.name} tries to pickpocket ${t.target.name} — rolls a ${r}.`);
    if (r === 6) {
      const ups = t.target.upgrades || [];
      if (ups.length > 1) {
        // a successful steal lets her owner pick which upgrade she takes
        tk.setOptions(s, {
          type: "options",
          playerId: piece.playerId,
          prompt: `${piece.name} pickpocketed ${t.target.name} — which upgrade does she take?`,
          options: ups.map((u, i) => ({ key: String(i), label: cardName(u) })),
          meta: { about: "irinaSteal", thiefId: piece.id, victimId: t.target.id }
        });
        return null;
      }
      const card = ups.shift();
      t.target.upgrades = ups;
      tk.log(s, `${piece.name} steals "${cardName(card)}" from ${t.target.name}!`);
      giveUpgrade(tk, s, piece, card);
    } else if (r >= 4) {
      tk.applyDamage(s, t.ref, 2, "card", self(piece), "caught pickpocketing");
    } else {
      tk.log(s, "Nothing happens.");
    }
    return null;
  },
  ambrosiaHeal: (tk, s, action, piece) => {
    if (piece.basicAttackUsed) return "Versatile Strike is already used this turn.";
    if (piece.actionsLeft < 1) return "No actions left.";
    const t = tk.validateTargetAlly(s, piece, action, 999, false);
    if (t.error) return t.error;
    piece.basicAttackUsed = true;
    piece.actionsLeft--;
    tk.heal(s, t.ref, 2);
    tk.log(s, `${piece.name} uses Versatile Strike to heal ${t.target.name} for 2.`);
    return null;
  },
  senshiReturn: (tk, s, action, piece) => {
    if (piece.actionsLeft > 0) return "Shadow Return is used when out of action points.";
    const cost = tk.ultCost(s, piece);
    if (piece.ultimateTokens < cost) return "Not enough ultimate tokens.";
    const dest = piece.flags.startPos;
    if (!dest) return "No starting square was recorded.";
    piece.ultimateTokens -= cost;
    piece.ultimateUsed = true;
    tk.teleportTo(s, piece, dest);
    tk.log(s, `${piece.name} uses Shadow Return — back to his starting square, no action spent!`);
    return null;
  },
  eatVegetable: (tk, s, action, piece) => {
    if (!(piece.flags.vegetable > 0)) return "No vegetable in the item slot.";
    if (!itemReady(piece, "vegetable")) return "The vegetable was already eaten this turn — the next bite waits until your next turn.";
    markItemUsed(piece, "vegetable");
    // Frugal Gear lets Jenkins' team eat the vegetable twice: 4 HP, then 2 HP
    const frugal = Object.values(s.heroes).some((h) => h.alive && h.playerId === piece.playerId && h.defId === "old_man_jenkins");
    if (frugal && !piece.flags.vegetableBitten) {
      piece.flags.vegetableBitten = true;
      tk.heal(s, self(piece), 4);
      tk.log(s, `${piece.name} eats their Fresh Vegetable — +4 HP, with one more bite left.`);
      return null;
    }
    piece.flags.vegetable--;
    if (piece.flags.vegetable <= 0) {
      piece.itemId = null;
      piece.flags.vegetableBitten = false;
    }
    tk.heal(s, self(piece), frugal ? 2 : 4);
    tk.log(s, `${piece.name} eats their Fresh Vegetable — +${frugal ? 2 : 4} HP.`);
    return null;
  },
  campfireTeleport: (tk, s, action, piece) => {
    const fire = (s.objects || []).find((o) => o.type === "campfire" && o.playerId === piece.playerId);
    if (!fire) return "No campfire yet — Swift Arrow must build one first.";
    if (piece.actionsLeft < 1) return "No action points left.";
    const pos = action.pos;
    if (!pos || tk.cheb(pos, { x: fire.x, y: fire.y }) > 1) return "You must land within 1 space of the campfire.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot land on a building or wall.";
    piece.actionsLeft--;
    tk.teleportTo(s, piece, pos);
    tk.log(s, `${piece.name} teleports to the campfire at (${pos.x}, ${pos.y}).`);
    return null;
  }
};

// ---------------------------------------------------------------- Copycat reactions
// The Inspector's Copycat can repeat Apollo's Slip, but Slip is a reaction:
// basic attacking Apollo arms a dodge window that lasts until the start of the
// Inspector's next turn. An attack against him in that window pauses for a
// choice to spend his tactical and try to dodge (4+ on a die), or take the hit.

export function armCopycatDodge(piece, def, targetDef) {
  if (piece.kind === "hero" && def && def.id === "the_inspector") {
    piece.flags.copycatDodge = !!(targetDef && targetDef.id === "apollo");
  }
}

// returns true when the attack was paused for the Inspector's dodge choice
export function offerCopycatSlip(tk, s, target, info) {
  if (!target || target.kind !== "hero" || target.defId !== "the_inspector") return false;
  const f = target.flags || {};
  if (!f.copycatDodge || f.slipDone || s.pendingChoice || s.pendingPos) return false;
  const tDef = tk.defOf(s, target);
  if (!tDef || target.tacticalUsed || target.tacticalTokens < tDef.tactical.cooldown) return false;
  s.pendingChoice = {
    type: "options",
    playerId: target.playerId,
    prompt: `${info.attackerName} attacks ${target.name} for ${info.dmg}. Use Copycat to repeat Slip and try to dodge (4+ on a die)?`,
    options: [{ key: "accept", label: "Take the hit" }, { key: "dodge", label: "Try to dodge (Copycat: Slip)" }],
    meta: {
      about: "inspectorSlip",
      attackerKind: info.attackerRef ? info.attackerRef.kind : null,
      attackerId: info.attackerRef ? info.attackerRef.id : null,
      targetId: target.id,
      dmg: info.dmg,
      note: info.note,
      sourceType: info.sourceType || "basic"
    }
  };
  tk.log(s, `${target.name} weighs using Copycat to dodge ${info.attackerName}'s attack...`);
  return true;
}

// ---------------------------------------------------------------- choice resolution

export function applyChoice(tk, s, action) {
  const pc = s.pendingChoice;
  const opt = pc.options.find((o) => o.key === action.choiceKey);
  if (!opt) return "That is not one of the options.";
  const meta = pc.meta || {};
  const hero = s.heroes[meta.heroId];

  // Event cards ask their own questions (targets, attributes, payments)
  if (meta.about === "event") return applyEventChoice(tk, s, action);
  if (meta.about === "luckyDay") return applyLuckyDayChoice(tk, s, action);
  if (meta.about === "equip") {
    const err = applyEquipChoice(tk, s, action);
    if (!err) continueLuckyDay(tk, s);
    return err;
  }
  if (meta.about === "equipSwap") {
    const err = applyEquipSwapChoice(tk, s, action);
    if (!err) continueLuckyDay(tk, s);
    return err;
  }
  if (meta.about === "irinaSteal") return applyIrinaStealChoice(tk, s, action);
  if (meta.about === "greed") return applyGreedChoice(tk, s, action);
  if (meta.about === "rival") return applyRivalChoice(tk, s, action);
  if (meta.about === "quartermaster") return applyQuartermasterChoice(tk, s, action);
  if (meta.about === "itemTarget") return applyItemTargetChoice(tk, s, action);
  // Orcs for Hire: which of the victim's cards the attacker takes
  if (meta.about === "orcsHire") return applyOrcsHireChoice(tk, s, action);

  // Scaredy Cat: the attacker decides whether to take the free move
  if (meta.about === "scaredy") {
    s.pendingChoice = null;
    if (!hero || !hero.alive) return null;
    if (opt.key === "move") {
      hero.flags.scaredyMove = true;
      tk.log(s, `Scaredy Cat — ${hero.name} may move without spending an action point this turn.`);
    } else {
      tk.log(s, `${hero.name} stands their ground.`);
    }
    return null;
  }

  // Inspiration: the free basic attack a teammate earned when an ally died
  if (meta.about === "inspiration") {
    s.pendingChoice = null;
    const inspired = s.heroes[meta.heroId];
    if (opt.key === "skip" || !inspired || !inspired.alive) {
      if (inspired) tk.log(s, `${inspired.name} holds the inspired attack.`);
    } else {
      const [kind, id] = opt.key.split(":");
      const target = tk.getPiece(s, kind, id);
      if (!target || !target.alive) {
        tk.log(s, "That target is gone — the inspired attack is lost.");
      } else {
        const dmg = tk.resolveBA(s, inspired) + baBonus(tk, s, inspired, target, tk.cheb(inspired.pos, target.pos));
        tk.log(s, `${inspired.name} strikes ${target.name} in a flash of inspiration — ${dmg} damage!`);
        tk.applyDamage(s, { kind, id }, dmg, "basic", { kind: "hero", id: inspired.id }, "Inspiration");
      }
    }
    nextInspiration(tk, s);
    return null;
  }

  // Deep Breath: the push was previewed — confirm or cancel
  if (meta.about === "clazoPush") {
    const tgt = s.heroes[meta.targetId];
    s.pendingChoice = null;
    if (!hero || !hero.alive) return null;
    if (!tgt || !tgt.alive) return null;
    if (opt.key !== "confirm") {
      tk.log(s, `${hero.name} holds his breath — Deep Breath is cancelled.`);
      return null;
    }
    tk.consumeAbility(s, { playerId: pc.playerId, pieceKind: "hero", pieceId: hero.id }, "tactical");
    tk.log(s, `${hero.name} exhales — Deep Breath hits ${tgt.name}!`);
    tk.applyDamage(s, { kind: "hero", id: tgt.id }, 3, "tactical", self(hero), "Deep Breath");
    if (tk.isAliveRef(s, { kind: "hero", id: tgt.id })) tk.pushPiece(s, { kind: "hero", id: tgt.id }, meta.dx, meta.dy, 5);
    return null;
  }

  if (meta.about === "insectus") {
    if (!hero || !hero.alive) return "That hero is gone.";
    tk.consumeAbility(s, { playerId: pc.playerId, pieceKind: "hero", pieceId: hero.id }, meta.kind);
    const m = meta.mult || 1;
    if (opt.key === "hp") {
      hero.maxHp += 5 * m;
      hero.hp += 5 * m;
      tk.log(s, `${hero.name} metamorphoses: +${5 * m} max HP!`);
    } else if (opt.key === "ba") {
      tk.addEffect(s, hero, { kind: "ba", value: 2 * m });
      tk.log(s, `${hero.name} metamorphoses: +${2 * m} basic attack damage!`);
    } else if (opt.key === "range") {
      tk.addEffect(s, hero, { kind: "rangeAdd", value: 1 * m });
      tk.log(s, `${hero.name} metamorphoses: +${1 * m} basic attack range!`);
    } else {
      hero.movement += 1 * m;
      tk.log(s, `${hero.name} metamorphoses: +${1 * m} movement!`);
    }
    if (meta.kind === "ultimate") {
      hero.flags.cocoonUsed = true;
      tk.addEffect(s, hero, { kind: "invuln", untilOwnTurnStartOf: s.turn ? s.players[s.turn.playerIndex].id : pc.playerId });
      tk.log(s, `${hero.name} spins a Cocoon — invulnerable until the start of the next turn!`);
    }
    s.pendingChoice = null;
    return null;
  }

  if (meta.about === "eventCancel" || meta.about === "zoeCancel") {
    const card = s.catalog.cards[meta.cardId];
    if (opt.key === "cancel") {
      if (hero && hero.alive) {
        const d = tk.defOf(s, hero);
        hero.tacticalTokens = Math.max(0, hero.tacticalTokens - d.tactical.cooldown);
        hero.tacticalUsed = true;
      }
      s.discard.push(meta.cardId);
      tk.log(
        s,
        meta.copycat
          ? `${hero ? hero.name : "A hero"} uses Copycat to repeat Event Cancel — "${card ? card.name : "the event"}" fizzles!`
          : `${hero ? hero.name : "A hero"} cancels "${card ? card.name : "the event"}" with Event Cancel — it fizzles!`
      );
    } else {
      tk.log(s, `${hero ? hero.name : "The team"} lets "${card ? card.name : "the event"}" happen.`);
      tk.applyEventCard(s, meta.cardId, meta.contextText);
    }
    s.pendingChoice = null;
    return null;
  }

  // Apollo's Slip / the Inspector's Copycat: take the hit or roll to dodge
  if (meta.about === "apolloSlip" || meta.about === "inspectorSlip") {
    const t = s.heroes[meta.targetId];
    const copycat = meta.about === "inspectorSlip";
    s.pendingChoice = null;
    if (!t || !t.alive) return null;
    const atk = meta.attackerKind && meta.attackerId ? { kind: meta.attackerKind, id: meta.attackerId } : null;
    const strike = () => {
      t.flags.slipDone = true;
      tk.applyDamage(s, { kind: "hero", id: t.id }, meta.dmg, meta.sourceType || "basic", atk, meta.note);
      delete t.flags.slipDone;
    };
    if (opt.key === "dodge") {
      const d = tk.defOf(s, t);
      const r = tk.roll(s);
      // Slip is spent whether or not the dodge lands
      t.tacticalTokens = Math.max(0, t.tacticalTokens - d.tactical.cooldown);
      t.tacticalUsed = true;
      if (copycat) t.flags.copycatDodge = false;
      if (r >= 4) {
        // the dodged attack stays spent: a Double Strike attacker does not get
        // the attack back because it never landed
        const atkPiece = atk ? tk.getPiece(s, atk.kind, atk.id) : null;
        if (atkPiece && atkPiece.kind === "hero" && (atkPiece.upgrades || []).includes("double_strike")) {
          atkPiece.flags.baCount = (atkPiece.flags.baCount || 0) + 1;
        }
        tk.log(s, copycat ? `${t.name} uses Copycat — repeats Slip, rolls a ${r} and dodges the attack!` : `${t.name} uses Slip — rolls a ${r} and dodges the attack!`);
      } else {
        tk.log(s, copycat ? `${t.name}'s Copycat (Slip) fails (rolled ${r}) — the attack connects!` : `${t.name}'s Slip fails (rolled ${r}) — the attack connects!`);
        strike();
      }
    } else {
      tk.log(s, `${t.name} accepts the hit.`);
      strike();
    }
    return null;
  }

  // Telly's Warp Beam destination
  if (meta.about === "tellyWarp") {
    const victim = tk.getPiece(s, meta.targetKind, meta.targetId);
    const telly = s.heroes[meta.heroId];
    s.pendingChoice = null;
    if (!victim || !victim.alive) return null;
    if (opt.key === "beside") {
      const spot = tk.randomFreeNear(s, telly.pos, 1);
      if (spot) {
        tk.teleportTo(s, victim, spot);
        tk.log(s, `${victim.name} reappears next to Telly at (${spot.x}, ${spot.y}).`);
      } else {
        tk.log(s, "No free square next to Telly — the teleport fizzles.");
      }
    } else if (opt.key === "offBoard") {
      tk.applyDamage(s, self(victim), 5, "ultimate", self(telly), "warped off the board");
      if (tk.isAliveRef(s, self(victim))) tk.respawn(s, victim);
    } else {
      s.pendingPos = {
        type: "tellyWarpDest",
        playerId: pc.playerId,
        heroId: meta.heroId,
        targetKind: meta.targetKind,
        targetId: meta.targetId,
        origin: meta.origin,
        prompt: `Warp Beam: pick ${victim.name}'s new square (within 7 spaces of where they stood).`
      };
      tk.log(s, `Pick ${victim.name}'s warp destination.`);
    }
    return null;
  }

  // Krabulon's Water Wave direction
  if (meta.about === "krabWave") {
    const pos = meta.pos;
    const krab = s.heroes[meta.heroId];
    s.pendingChoice = null;
    const dir = { pushN: [0, -1], pushS: [0, 1], pushE: [1, 0], pushW: [-1, 0] }[opt.key];
    tk.log(s, `The water wave crashes ${opt.key === "pull" ? "and drags everyone toward Krabulon" : "in the chosen direction"}!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === pc.playerId) return;
      if (Math.abs(p.pos.x - pos.x) > 1 || Math.abs(p.pos.y - pos.y) > 1) return;
      tk.applyDamage(s, self(p), 5, "tactical", self(krab), "Water Wave");
      if (tk.isAliveRef(s, self(p))) {
        if (dir) tk.pushPiece(s, self(p), dir[0], dir[1], 3);
        else tk.pullToward(s, self(p), krab.pos, 3);
      }
    });
    return null;
  }

  // Traitor Joe's Siphon: keep picking until Done
  if (meta.about === "siphon") {
    if (!hero || !hero.alive) {
      s.pendingChoice = null;
      return null;
    }
    if (opt.key === "done") {
      s.pendingChoice = null;
      tk.log(s, `${hero.name} finishes the Siphon.`);
      return null;
    }
    const [hid, amtStr] = opt.key.split(":");
    const a = s.heroes[hid];
    const amt = Number(amtStr);
    if (a && a.alive && amt > 0 && a.hp > 1) {
      const take = Math.min(amt, a.hp - 1);
      a.hp -= take;
      tk.heal(s, self(hero), take * 2);
      tk.log(s, `${hero.name} siphons ${take} HP from ${a.name} and heals ${take * 2}.`);
      // each teammate can only be tapped once per Siphon
      hero.flags.siphonedIds = hero.flags.siphonedIds || [];
      if (!hero.flags.siphonedIds.includes(hid)) hero.flags.siphonedIds.push(hid);
    }
    const drained = hero.flags.siphonedIds || [];
    const rest = Object.values(s.heroes).filter(
      (x) => x.alive && x.playerId === hero.playerId && x.id !== hero.id && x.hp > 1 && !drained.includes(x.id)
    );
    if (!rest.length) {
      s.pendingChoice = null;
      return null;
    }
    const options = [];
    rest.forEach((x) =>
      [1, 2, 3].forEach((n) => {
        if (x.hp - 1 >= n) options.push({ key: x.id + ":" + n, label: `${x.name} — ${n} HP` });
      })
    );
    options.push({ key: "done", label: "Done siphoning" });
    s.pendingChoice = { type: "options", playerId: pc.playerId, prompt: "Siphon: steal more HP?", options, meta: { about: "siphon", heroId: hero.id } };
    return null;
  }

  // Max Fenrir's Territorial reaction
  if (meta.about === "fenrir") {
    s.pendingChoice = null;
    if (!hero || !hero.alive) return null;
    if (opt.key === "move") {
      // Territorial grants movement equal to his movement
      const budget = Math.max(1, tk.effMovement(s, hero));
      s.pendingPos = {
        type: "fenrirMove",
        playerId: pc.playerId,
        heroId: hero.id,
        budget,
        prompt: `Territorial: pick where ${hero.name} moves (up to ${budget} spaces — free, no action spent).`
      };
      tk.log(s, `${hero.name} gets a free Territorial move.`);
    } else {
      tk.log(s, `${hero.name} stays put.`);
    }
    return null;
  }

  // Bite Bite's Shadow Step choice
  if (meta.about === "biteFollow") {
    s.pendingChoice = null;
    if (!hero || !hero.alive) return null;
    if (opt.key === "follow") {
      const target = tk.getPiece(s, meta.targetKind, meta.targetId);
      if (target && target.alive) {
        const spot = tk.randomFreeNear(s, target.pos, 1);
        if (spot) {
          tk.teleportTo(s, hero, spot);
          tk.log(s, `${hero.name} shadow-steps after ${target.name}!`);
        }
      }
    } else {
      tk.log(s, `${hero.name} lets them go.`);
    }
    return null;
  }

  if (!hero || !hero.alive) return "That hero is gone.";
  const z = Number(String(opt.key).slice(1));
  if (![1, 2, 3, 4, 5, 6].includes(z)) return "Unknown zone.";
  tk.consumeAbility(s, { playerId: pc.playerId, pieceKind: "hero", pieceId: hero.id }, meta.kind);

  if (meta.about === "zoneLock") {
    tk.allPieces(s).forEach((p) => {
      if (p.kind === "hero" && p.playerId !== pc.playerId && tk.zoneAt(p.pos.x, p.pos.y) === z) {
        tk.addEffect(s, p, { kind: "zoneLock", zone: z, untilOwnTurnStartOf: pc.playerId });
      }
    });
    tk.log(s, `${hero.name} locks Zone ${z} — enemy heroes inside cannot leave for 1 turn, by any means.`);
    s.pendingChoice = null;
    return null;
  }

  if (meta.about === "extinction") {
    if (!s.zoeZones.includes(z)) {
      s.zoeZones.push(z);
      tk.log(s, `${hero.name} DECLARES EXTINCTION — Zone ${z} becomes a Zone of Extinction!`);
    } else {
      tk.log(s, `Zone ${z} is already a Zone of Extinction.`);
    }
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== pc.playerId && tk.zoneAt(p.pos.x, p.pos.y) === z) {
        tk.applyDamage(s, { kind: p.kind, id: p.id }, 5, "zoe", { kind: "hero", id: hero.id }, "the declaration of extinction");
      }
    });
    s.pendingChoice = null;
    return null;
  }

  if (meta.about === "skeletons") {
    let summoned = 0;
    for (let i = 0; i < 5; i++) {
      const spot = tk.randomFreeInZone(s, z);
      if (!spot) break;
      tk.summonUnit(s, hero, "skeleton_pirate", spot);
      summoned++;
    }
    s.skelPools = s.skelPools || {};
    s.skelPools[hero.id] = 25;
    Object.values(s.summons).forEach((m) => {
      if (m.alive && m.ownerId === hero.id && m.summonKey === "skeleton_pirate") m.hp = 25;
    });
    tk.log(s, `${hero.name} summons ${summoned} Skeleton Pirate${summoned === 1 ? "" : "s"} in Zone ${z} — they share one 25 HP pool, move 5, and attack for 5 every turn.`);
    s.pendingChoice = null;
    return null;
  }

  return "Unknown choice.";
}