// Skleggle — abilities for the 37 heroes of the 2026 roster expansion.
// Every handler receives (tk, s, action, piece, def) where tk is the engine
// toolkit, and returns an error string on failure or null on success.
// Handlers validate their own inputs before consuming the ability.

import { SUMMONS } from "./heroes.js";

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

// ---------------------------------------------------------------- tacticals

const summonGuardian = (tk, s, action, piece) => {
  if (countNamedSummons(s, piece.id, "Celestial Guardian") >= 3) return "There are already 3 Celestial Guardians.";
  tk.consumeAbility(s, action, "tactical");
  const m = summonAdj(tk, s, piece, "celestial_guardian");
  if (!m) {
    tk.log(s, "No free square next to him — no guardian appears.");
    return null;
  }
  tk.log(s, `${piece.name} summons a Celestial Guardian at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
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

export const NEW_TACTICALS = {
  camo: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} shoots out his Tongue Grab and pulls ${t.target.name} in!`);
    tk.pullToward(s, t.ref, piece.pos, 99);
    return null;
  },
  ian: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square to sprint to.";
    const dx = pos.x - piece.pos.x;
    const dy = pos.y - piece.pos.y;
    const straight = (dx === 0) !== (dy === 0);
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    if (!straight || dist < 1 || dist > 10) return "Sprint runs up to 10 spaces in a straight orthogonal line.";
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    for (let i = 1; i <= dist; i++) {
      const q = { x: piece.pos.x + sx * i, y: piece.pos.y + sy * i };
      if (!tk.inBounds(q.x, q.y)) return "That square is off the board.";
      if (tk.buildingAt(s, q.x, q.y) || tk.wallRecordAt(s, q.x, q.y)) return "A building or wall blocks the sprint.";
    }
    tk.consumeAbility(s, action, "tactical");
    for (let i = 1; i <= dist; i++) {
      piece.pos.x += sx;
      piece.pos.y += sy;
      tk.onEnter(s, piece);
      if (!piece.alive) break;
    }
    if (piece.alive) tk.log(s, `${piece.name} sprints ${dist} spaces to (${piece.pos.x}, ${piece.pos.y})!`);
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
    const copiedDef = s.catalog.heroes.find((d) => d.id === last.defId);
    if (!copiedDef) return "The copied hero is unknown.";
    const act2 = { ...action, targetKind: last.targetKind, targetId: last.targetId, pieceKind: "hero", pieceId: piece.id };
    const err = tk.runTactical(s, act2, piece, copiedDef);
    if (err) return err;
    tk.log(s, `${piece.name} uses Copycat — repeating ${copiedDef.name}'s ${copiedDef.tactical.name}!`);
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
    tk.log(s, `${piece.name} summons a Blizzard Buddy at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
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
    tk.log(s, `${piece.name} summons an Attack Dog at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
    return null;
  },
  old_man_jenkins: (tk, s, action, piece) => {
    const t = tk.validateTargetAlly(s, piece, action, 999, true);
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.heal(s, t.ref, 4);
    tk.log(s, `${piece.name} hands ${t.target.name} a Fresh Vegetable — +4 HP.`);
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
    tk.log(s, `${piece.name} summons a Clone at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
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
    if (!pos) return "Pick the center square of the water wave.";
    if (tk.cheb(pos, piece.pos) > 10) return "Water Wave reaches up to 10 spaces.";
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} sends a Water Wave crashing at (${pos.x}, ${pos.y})!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId) return;
      if (Math.abs(p.pos.x - pos.x) > 1 || Math.abs(p.pos.y - pos.y) > 1) return;
      tk.applyDamage(s, self(p), 5, "tactical", self(piece), "Water Wave");
      if (tk.isAliveRef(s, self(p))) {
        const dx = Math.sign(p.pos.x - piece.pos.x);
        const dy = Math.sign(p.pos.y - piece.pos.y);
        tk.pushPiece(s, self(p), dx || 1, dy, 3);
      }
    });
    return null;
  },
  machine_whisperer: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "tactical");
    const old = Object.values(s.summons).find((m) => m.alive && m.ownerId === piece.id && m.summonKey === "sentry_1");
    if (old) {
      old.alive = false;
      old.pos = null;
      tk.log(s, "The old sentry is packed up.");
    }
    const m = summonAdj(tk, s, piece, "sentry_1");
    if (!m) {
      tk.log(s, "No free square next to the Machine Whisperer — no sentry appears.");
      return null;
    }
    tk.log(s, `${piece.name} deploys a Sentry 1.0 at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
    return null;
  },
  oakley: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "tactical");
    const spot = tk.randomFreeNear(s, piece.pos, 1);
    if (!spot) {
      tk.log(s, "No free square next to Oakley — no flower is planted.");
      return null;
    }
    s.objects.push({ id: "o" + s.nextId++, type: "flower", playerId: piece.playerId, ownerId: piece.id, x: spot.x, y: spot.y, hp: 3 });
    tk.log(s, `${piece.name} plants a flower at (${spot.x}, ${spot.y}) — his team heals +1 HP per flower at the start of their turns.`);
    return null;
  },
  hex: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square for the totem.";
    if (tk.cheb(pos, piece.pos) > 1) return "The totem must be placed within 1 space of Hex.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot place the totem on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "totem", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, hp: 10 });
    tk.log(s, `${piece.name} places a Totem at (${pos.x}, ${pos.y}) — enemies must destroy it before basic attacking Hex.`);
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
    const t = tk.validateTargetEnemy(s, piece, action, 999, "tactical");
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Blade Bind needs an enemy hero.";
    const enemyHeroes = Object.values(s.heroes).filter((h) => h.alive && h.playerId === t.target.playerId);
    if (enemyHeroes.length <= 1) return "Blade Bind does not work while the enemy team has only one hero left.";
    tk.consumeAbility(s, action, "tactical");
    tk.addEffect(s, t.target, { kind: "banBA", vsPlayerId: piece.playerId, untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} binds ${t.target.name}'s blade — they cannot basic attack her team until after her next turn.`);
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
    tk.log(s, `${piece.name} marks ${t.target.name} — his team's basic attacks deal +2 damage to them until the mark changes.`);
    return null;
  },
  lord_of_extinction: (tk, s, action, piece) => {
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: "Zone Lock: choose a zone — enemy heroes there cannot leave for 1 turn",
      options: zoneOptions(),
      meta: { about: "zoneLock", kind: "tactical", heroId: piece.id }
    });
    return null;
  },
  luminara: summonGuardian,
  oathsmith: summonGuardian,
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
    const allies = teamHeroes(s, piece.playerId, piece.id);
    if (!allies.length) return "No teammates to siphon from.";
    tk.consumeAbility(s, action, "tactical");
    let stolen = 0;
    allies.forEach((a) => {
      const take = Math.min(3, a.hp - 1);
      if (take > 0) {
        a.hp -= take;
        stolen += take;
        tk.log(s, `${a.name} gives ${take} HP to the Siphon.`);
      }
    });
    const healAmt = stolen * 2;
    if (healAmt > 0) tk.heal(s, self(piece), healAmt);
    tk.log(s, `${piece.name} siphons ${stolen} HP total and heals ${healAmt}.`);
    return null;
  },
  lantern_keeper: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick a square for the lantern.";
    if (tk.cheb(pos, piece.pos) > 1) return "The lantern must be placed within 1 space.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot place the lantern on a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "lantern", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, hp: 7 });
    tk.log(s, `${piece.name} places a Lantern at (${pos.x}, ${pos.y}) — allies within 2 spaces gain +3 basic attack range.`);
    return null;
  },
  olaf: (tk, s, action, piece) => {
    const t = tk.validateTargetAny(s, piece, action, 1);
    if (t.error) return t.error;
    const pos = action.pos;
    if (!pos) return "Pick where to throw them (up to 10 spaces).";
    if (tk.cheb(pos, piece.pos) > 10) return "Throw reaches up to 10 spaces.";
    if (!tk.inBounds(pos.x, pos.y)) return "That square is off the board.";
    if (tk.buildingAt(s, pos.x, pos.y) || tk.wallRecordAt(s, pos.x, pos.y)) return "You cannot throw them into a building or wall.";
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} hurls ${t.target.name} to (${pos.x}, ${pos.y})!`);
    tk.teleportTo(s, t.target, pos);
    tk.allPieces(s).forEach((v) => {
      if (v.id !== t.target.id && v.playerId !== piece.playerId && v.pos.x === pos.x && v.pos.y === pos.y) {
        tk.applyDamage(s, self(v), 10, "tactical", self(piece), "hit by a thrown character");
      }
    });
    return null;
  },
  blood_moon: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} drags ${t.target.name} closer with Grave Pull!`);
    tk.pullToward(s, t.ref, piece.pos, 4);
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
    tk.addEffect(s, t.target, { kind: "invisible", untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} cloaks ${t.target.name} — they cannot be hit until Camo's next turn.`);
    return null;
  },
  ian: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "ultimate");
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
    tk.log(s, `${piece.name} enters a FRENZY — +3 basic attack damage and double movement while an enemy stays within 10 spaces!`);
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
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && tk.cheb(p.pos, pos) <= 6) {
        tk.addEffect(s, p, { kind: "abilityLock", untilOwnTurnStartOf: piece.playerId });
      }
    });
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
    const m = summonAdj(tk, s, piece, "war_elephant");
    if (!m) {
      tk.log(s, "No free square next to Irina — no elephant appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a War Elephant at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
    return null;
  },
  swift_arrow: (tk, s, action, piece) => {
    const pos = action.pos;
    if (!pos) return "Pick where to build the campfire.";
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
    if (tk.isAliveRef(s, t.ref)) {
      const spot = tk.randomFreeNear(s, piece.pos, 1);
      if (spot) {
        tk.teleportTo(s, t.target, spot);
        tk.log(s, `${t.target.name} reappears next to Telly at (${spot.x}, ${spot.y}).`);
      } else {
        tk.log(s, "No free square next to Telly — the teleport fizzles.");
      }
    }
    return null;
  },
  krabulon: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} opens a WHIRLPOOL!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId || tk.cheb(p.pos, piece.pos) > 8) return;
      tk.applyDamage(s, self(p), 5, "ultimate", self(piece), "Whirlpool");
      if (tk.isAliveRef(s, self(p))) tk.pullToward(s, self(p), piece.pos, 3);
    });
    return null;
  },
  machine_whisperer: (tk, s, action, piece) => {
    const sentry = Object.values(s.summons).find((m) => m.alive && m.ownerId === piece.id && m.summonKey === "sentry_1");
    if (!sentry) return "Deploy a Sentry 1.0 first.";
    tk.consumeAbility(s, action, "ultimate");
    const d = SUMMONS.sentry_2;
    sentry.summonKey = "sentry_2";
    sentry.name = d.name;
    sentry.maxHp = d.hp;
    sentry.hp = d.hp;
    sentry.range = d.range;
    sentry.baDamage = JSON.parse(JSON.stringify(d.baDamage));
    tk.log(s, `${piece.name} upgrades the sentry to SENTRY 2.0 — ${d.hp}hp, range ${d.range}, BA ${d.baDamage.value}!`);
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
    const t = tk.validateTargetEnemy(s, piece, action, 6, "ultimate");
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
    tk.log(s, `${piece.name} POSSESSES ${victim.name} — perform up to 4 actions as them (their ability tokens are not spent). Click them on the board!`);
    return null;
  },
  ambrosia: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate");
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
      prompt: "Summon Skeleton Crew: choose a zone to summon 2 Skeleton Pirates in",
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
    tk.log(s, `${piece.name} extends his Shell Shelter — he and allies within 3 spaces cannot take basic attack damage until after his next turn.`);
    return null;
  },
  luminara: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    const m = summonAdj(tk, s, piece, "celestial_warden");
    if (!m) {
      tk.log(s, "No free square next to her — no warden appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Celestial Warden at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
    return null;
  },
  oathsmith: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    const m = summonAdj(tk, s, piece, "celestial_warden");
    if (!m) {
      tk.log(s, "No free square next to him — no warden appears.");
      return null;
    }
    tk.log(s, `${piece.name} summons a Celestial Warden at (${m.pos.x}, ${m.pos.y}). (Provisional stats.)`);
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
    tk.addEffect(s, piece, { kind: "stun" });
    teamHeroes(s, piece.playerId).forEach((a) => tk.addEffect(s, a, { kind: "armorAdd", value: 5, untilOwnTurnStartOf: piece.playerId }));
    tk.log(s, `${piece.name} falls into a Deep Sleep — he misses his next turn, heals 10, and allies gain +5 armor. If attacked, he wakes up ENRAGED!`);
    return null;
  },
  blood_moon: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate");
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Cursed Ground needs an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    tk.addEffect(s, t.target, { kind: "cursedGround", turns: 2 });
    tk.log(s, `${piece.name} lays Cursed Ground under ${t.target.name} — every space they move costs 3 HP for 2 of their turns.`);
    return null;
  }
};

// ---------------------------------------------------------------- extra actions
// Hero-specific passive actions surfaced as buttons. Each takes (tk, s, action, piece).

export const EXTRA_ACTIONS = {
  camoVanish: (tk, s, action, piece) => {
    if (!(piece.flags.invisCharges > 0)) return "No vanish charges yet — lose 12 more HP first.";
    piece.flags.invisCharges--;
    tk.addEffect(s, piece, { kind: "invisible", untilOwnTurnStartOf: piece.playerId });
    tk.log(s, `${piece.name} vanishes — untouchable until his next turn!`);
    return null;
  },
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
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    if (t.target.kind !== "hero") return "Pickpocket needs an enemy hero.";
    if (!t.target.upgrades || !t.target.upgrades.length) return "That hero has no upgrade to steal yet (the full deck is pending).";
    piece.flags.stealUsed = true;
    const r = tk.roll(s);
    tk.log(s, `${piece.name} tries to pickpocket ${t.target.name} — rolls a ${r}.`);
    if (r === 6) {
      const card = t.target.upgrades.shift();
      piece.upgrades = piece.upgrades || [];
      piece.upgrades.push(card);
      tk.log(s, `She steals their "${card}" upgrade!`);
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
    const def = tk.defOf(s, piece);
    if (piece.ultimateTokens < def.ultimate.cooldown) return "Not enough ultimate tokens.";
    const dest = piece.flags.startPos;
    if (!dest) return "No starting square was recorded.";
    piece.ultimateTokens -= def.ultimate.cooldown;
    piece.ultimateUsed = true;
    tk.teleportTo(s, piece, dest);
    tk.log(s, `${piece.name} uses Shadow Return — back to his starting square, no action spent!`);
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

// ---------------------------------------------------------------- choice resolution

export function applyChoice(tk, s, action) {
  const pc = s.pendingChoice;
  const opt = pc.options.find((o) => o.key === action.choiceKey);
  if (!opt) return "That is not one of the options.";
  const meta = pc.meta || {};
  const hero = s.heroes[meta.heroId];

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

  if (meta.about === "zoeCancel") {
    if (opt.key === "cancel") {
      if (hero && hero.alive) {
        const d = tk.defOf(s, hero);
        hero.tacticalTokens = Math.max(0, hero.tacticalTokens - d.tactical.cooldown);
        hero.tacticalUsed = true;
      }
      s.discard.push(meta.cardId);
      tk.log(s, `${hero ? hero.name : "A hero"} cancels the event card with Event Cancel — it fizzles!`);
    } else {
      tk.applyZoeEvent(s, meta.cardId, meta.contextText);
    }
    s.pendingChoice = null;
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
    tk.log(s, `${hero.name} locks Zone ${z} — enemy heroes inside cannot leave for 1 turn.`);
    s.pendingChoice = null;
    return null;
  }

  if (meta.about === "extinction") {
    if (!s.zoeZones.includes(z)) {
      s.zoeZones.push(z);
      tk.log(s, `${hero.name} DECLARES EXTINCTION — Zone ${z} becomes a Zone of Extinction!`);
      tk.checkTwoTeamZoe(s);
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
    for (let i = 0; i < 2; i++) {
      const spot = tk.randomFreeInZone(s, z);
      if (!spot) break;
      tk.summonUnit(s, hero, "skeleton_pirate", spot);
      summoned++;
    }
    tk.log(s, `${hero.name} summons ${summoned} Skeleton Pirate${summoned === 1 ? "" : "s"} in Zone ${z}. (Provisional stats.)`);
    s.pendingChoice = null;
    return null;
  }

  return "Unknown choice.";
}