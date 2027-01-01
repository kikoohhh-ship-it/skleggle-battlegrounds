// Skleggle Battlegrounds — authoritative rules engine.
// Pure data-in / data-out: createGame(config) builds state, applyAction(state, action)
// validates and applies one action. Runs server-side only.
// Hero abilities live in original_abilities.js (the original nine) and
// abilities.js (the 2026 roster); this file owns the core rules and passives.

import { ZOMBIE_STATS, SUMMONS } from "./heroes.js";
import { buildDeck, PENDING_DECK_NOTE } from "./cards.js";
import { buildCatalog, compactCatalogSource } from "./catalog.js";
import { EVENT_EFFECTS, PENDING_EVENTS, onEnterBoardObject, boardEventsTurnStart } from "./events.js";
import * as UP from "./upgrades.js";
import { NEW_TACTICALS, NEW_ULTIMATES, EXTRA_ACTIONS, applyChoice, armCopycatDodge, offerCopycatSlip } from "./abilities.js";
import { TACTICALS_9, ULTIMATES_9 } from "./original_abilities.js";
import { finishDraft, playoffAction } from "./playoff.js";

import { BOARD_W, BOARD_H, cheb, inBounds, buildingAt, wallRecordAt, coalsAt, getPiece, allPieces, pieceAt, hasEffect, half, totemGuarding, losBlocked, cornerGap } from "./board.js";
import { enemyRef, validateTargetEnemy, validateTargetAlly, validateTargetAny } from "./targeting.js";

export { BOARD_W, BOARD_H };
export const ZONE_COLORS = { 1: "#D32F2F", 6: "#2E7D32", 3: "#0288D1", 4: "#1565C0", 5: "#7B1FA2", 2: "#F9A825" };
const ZONE_LAYOUT = [[1, 6, 3], [4, 5, 2]];
const POSSESSION_TYPES = ["movePath", "basicAttack", "punch", "tactical", "ultimate"];

import { AMBIGUITIES } from "./notes.js";
import { AFFLICT_CARDS, abilityIsAffliction, afflictionImmune, afflictionShielded, currentAffliction, isNegativeEffect, withAfflictionIf } from "./afflictions.js";
import { clone, log, roll } from "./util.js";
import { applyZoeEvent } from "./zones.js";
import { creditHero, noteDamage, noteHealing, noteHp, noteElimination, noteAbility } from "./matchStats.js";

export function zoneAt(x, y) {
  // a square off the board belongs to no zone (pieces can be flung past an edge)
  if (x < 0 || y < 0 || x >= BOARD_W || y >= BOARD_H) return 0;
  return ZONE_LAYOUT[Math.floor(y / 8)][Math.floor(x / 8)];
}

// Each zone's numbered square lands on a fresh random square inside that zone
// every game — the zone itself (and so which dice roll reaches it) never moves.
function numberedSpaces() {
  return [1, 6, 3, 4, 5, 2].map((z) => {
    const zx = z === 1 || z === 4 ? 0 : z === 6 || z === 5 ? 8 : 16;
    const zy = z === 1 || z === 6 || z === 3 ? 0 : 8;
    return { x: zx + Math.floor(Math.random() * 8), y: zy + Math.floor(Math.random() * 8), zone: z };
  });
}

function isZoeSquare(s, x, y) {
  return s.zoeZones.includes(zoneAt(x, y));
}

function defOf(s, piece) {
  return piece.kind === "summon" ? null : s.catalog.heroes.find((d) => d.id === piece.defId);
}

// The ability being resolved right now, so the Celestial Shrine can refuse the
// effects and forced movement an enemy tactical or ultimate would impose.
let ABILITY_CTX = null;

// the hero acting right now — healing carries no source argument, and an
// ability is only counted once per action however often it is consumed
let ACTOR_ID = null;
let ABILITY_COUNTED = null;

function shrineBlocks(piece) {
  return !!(ABILITY_CTX && (ABILITY_CTX.kind === "tactical" || ABILITY_CTX.kind === "ultimate") && piece && piece.kind === "hero" && piece.flags && piece.flags.shrineImmune && piece.playerId !== ABILITY_CTX.playerId);
}

function addEffect(s, piece, eff) {
  if (shrineBlocks(piece)) {
    log(s, `The Celestial Shrine protects ${piece.name} from that enemy ${ABILITY_CTX.kind}.`);
    return;
  }
  if (eff.kind === "stun" && UP.calming(piece)) {
    log(s, `${piece.name}'s Calming Experience shrugs off the stun.`);
    return;
  }
  if (isNegativeEffect(eff) && afflictionShielded(s, piece, currentAffliction() || eff.kind, log)) return;
  piece.effects = piece.effects || [];
  piece.effects.push(eff);
}

// effective movement: auras + frenzy/slow multipliers
function effMovement(s, piece) {
  let m = piece.movement;
  if (piece.kind === "hero") {
    const valk = Object.values(s.heroes).find((h) => h.alive && h.defId === "valkyrie" && h.playerId === piece.playerId && h.id !== piece.id);
    if (valk) m += 1;
  }
  m += UP.moveBonus(piece);
  (piece.effects || []).forEach((e) => {
    if (e.kind === "moveAdd") m += e.value;
  });
  (piece.effects || []).forEach((e) => {
    if (e.kind === "moveMult") m = Math.round(m * e.value);
    // Frugal Gear's second Energy Bar always rounds up
    if (e.kind === "moveMultCeil") m = Math.ceil(m * e.value);
  });
  return Math.max(0, m);
}

// the player whose turn starts next — used for "until the next turn" durations
function nextTurnPlayerId(s) {
  if (!s.turn) return null;
  return s.players[(s.turn.playerIndex + 1) % s.players.length].id;
}

// effective basic attack range: Swift Arrow aura + lanterns + effects
function effRange(s, piece) {
  if (piece.kind === "summon") return piece.range;
  let r = piece.range;
  const swift = Object.values(s.heroes).find((h) => h.alive && h.defId === "swift_arrow" && h.playerId === piece.playerId && h.id !== piece.id);
  if (swift) r += 1;
  r += UP.rangeBonus(piece);
  (s.objects || []).forEach((o) => {
    if (o.type === "lantern" && o.playerId === piece.playerId && cheb({ x: o.x, y: o.y }, piece.pos) <= 2) r += 3;
  });
  (piece.effects || []).forEach((e) => {
    if (e.kind === "rangeInf") r = 999;
    if (e.kind === "rangeAdd") r += e.value;
  });
  return r;
}

// effective armor: Turtinator aura + effects + C-137 plating vs distant basics
function effArmor(s, piece, attackerRef, sourceType) {
  let a = piece.armor || 0;
  if (piece.kind !== "hero") return a;
  a += UP.armorBonus(piece, s);
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.defId === "turtinator" && h.playerId === piece.playerId && h.id !== piece.id && cheb(h.pos, piece.pos) <= 2) a += 2;
  });
  const def = defOf(s, piece);
  if (def && def.id === "c137" && sourceType === "basic" && attackerRef) {
    const atk = getPiece(s, attackerRef.kind, attackerRef.id);
    if (atk && cheb(atk.pos, piece.pos) > 3) a += 1;
  }
  (piece.effects || []).forEach((e) => {
    if (e.kind === "armorAdd") a += e.value;
  });
  return a;
}

// ultimate token cost (The Inspector's Field Training reduces teammates' by 1)
function ultCost(s, piece) {
  const def = defOf(s, piece);
  let cost = def.ultimate.cooldown;
  const inspector = Object.values(s.heroes).some((h) => h.alive && h.defId === "the_inspector" && h.playerId === piece.playerId && h.id !== piece.id);
  if (inspector) cost = Math.max(1, cost - 1);
  const discount = (piece.flags && piece.flags.ultDiscount) || 0;
  if (discount) cost = Math.max(1, cost - discount);
  cost = Math.max(1, cost - UP.ultCostReduce(piece));
  return cost;
}

function resolveBA(s, piece) {
  const base = piece.baDamage;
  let v = 0;
  if (base.type === "dice") {
    let sum = 0;
    for (let i = 0; i < base.count; i++) sum += roll(s);
    v = sum * (base.mult || 1);
  } else {
    v = base.value;
  }
  const buff = (piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0);
  return piece.defId === "oakley" ? v : v + buff;
}

// basic attack damage as the rules compare it (fixed value, or dice average, plus bonuses)
function baValue(piece) {
  if (!piece || !piece.baDamage) return 0;
  const base = piece.baDamage.type === "fixed" ? piece.baDamage.value : Math.floor(piece.baDamage.count * 3.5) * (piece.baDamage.mult || 1);
  return piece.defId === "oakley" ? base : base + (piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0);
}

function isAliveRef(s, ref) {
  if (!ref) return false;
  if (ref.kind === "wall" || ref.kind === "object") {
    return !!s.objects.find((w) => w.id === ref.id);
  }
  const p = getPiece(s, ref.kind, ref.id);
  return !!(p && p.alive);
}

function heal(s, ref, amount) {
  if (ref.kind !== "hero" && ref.kind !== "summon") return;
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive || amount <= 0) return;
  if (p.kind === "hero" && UP.doubleHeal(p)) amount *= 2;
  if (p.kind === "hero" && p.defId !== "hex") {
    const pool = Object.values(s.heroes).find((h) => h.alive && h.playerId === p.playerId && h.defId === "hex");
    if (pool) return heal(s, { kind: "hero", id: pool.id }, amount);
  }
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amount);
  if (p.hp !== before) {
    log(s, `${p.name} heals ${p.hp - before} HP (${p.hp}/${p.maxHp}).`);
    noteHp(s, p, p.hp - before, "Healing");
    noteHealing(s, ACTOR_ID ? s.heroes[ACTOR_ID] : null, p, p.hp - before);
  }
}

function teleportTo(s, piece, pos, ignoreLock) {
  if (shrineBlocks(piece)) { log(s, `The Celestial Shrine holds ${piece.name} in place.`); return; }
  const lock = (piece.effects || []).find((e) => e.kind === "zoneLock");
  if (lock && !ignoreLock && zoneAt(pos.x, pos.y) !== lock.zone) {
    log(s, `${piece.name} is locked in Zone ${lock.zone} and cannot be moved out of it.`);
    return;
  }
  const spaces = piece.pos ? cheb(piece.pos, pos) : 0;
  const wasZoe = piece.pos ? isZoeSquare(s, piece.pos.x, piece.pos.y) : false;
  piece.pos = { x: pos.x, y: pos.y };
  onEnterSquare(s, piece);
  if (!piece.alive) return;
  if (!wasZoe && isZoeSquare(s, piece.pos.x, piece.pos.y)) {
    applyDamage(s, { kind: piece.kind, id: piece.id }, 5, "zoe", null, "entering a Zone of Extinction");
    if (!piece.alive) return;
  }
  // Cursed Ground punishes every space moved, no matter what moved them
  if (hasEffect(piece, "cursedGround") && spaces > 0) {
    const curse = (piece.effects || []).find((e) => e.kind === "cursedGround");
    const caster = curse && curse.sourceId ? { kind: "hero", id: curse.sourceId } : null;
    applyDamage(s, { kind: piece.kind, id: piece.id }, 3 * spaces, "card", caster, "Cursed Ground");
    if (!piece.alive) return;
  }
  checkAuras(s, piece);
}

function randomFreeNear(s, pos, maxDist, avoidPieces) {
  for (let d = 1; d <= maxDist; d++) {
    const spots = [];
    for (let x = pos.x - d; x <= pos.x + d; x++) {
      for (let y = pos.y - d; y <= pos.y + d; y++) {
        if (Math.max(Math.abs(x - pos.x), Math.abs(y - pos.y)) !== d) continue;
        if (!inBounds(x, y) || buildingAt(s, x, y) || wallRecordAt(s, x, y)) continue;
        if (avoidPieces && pieceAt(s, x, y)) continue;
        spots.push({ x, y });
      }
    }
    if (spots.length) return spots[Math.floor(Math.random() * spots.length)];
  }
  return null;
}

// a guardian with no movement of its own is carried along next to its ward
function followWard(s, guardian) {
  const ward = s.heroes[guardian.followId];
  if (!ward || !ward.alive || !ward.pos) return;
  if (guardian.pos && cheb(guardian.pos, ward.pos) <= 1) return;
  const spot = randomFreeNear(s, ward.pos, 1, true) || randomFreeNear(s, ward.pos, 3, true);
  if (!spot) return;
  guardian.pos = { x: spot.x, y: spot.y };
  log(s, `${guardian.name} follows ${ward.name} to (${spot.x}, ${spot.y}).`);
}

function randomFreeInZone(s, z) {
  const squares = [];
  for (let x = 0; x < BOARD_W; x++) {
    for (let y = 0; y < BOARD_H; y++) {
      if (zoneAt(x, y) !== z) continue;
      if (!buildingAt(s, x, y) && !wallRecordAt(s, x, y)) squares.push({ x, y });
    }
  }
  if (!squares.length) return null;
  return squares[Math.floor(Math.random() * squares.length)];
}

// distinct random squares inside one zone — used when several characters are
// placed there together (Round Em Up)
function randomSquaresInZone(s, z, count) {
  const squares = [];
  for (let x = 0; x < BOARD_W; x++) {
    for (let y = 0; y < BOARD_H; y++) {
      if (zoneAt(x, y) !== z) continue;
      if (!buildingAt(s, x, y) && !wallRecordAt(s, x, y)) squares.push({ x, y });
    }
  }
  for (let i = squares.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = squares[i];
    squares[i] = squares[j];
    squares[j] = tmp;
  }
  return squares.slice(0, Math.max(0, count));
}

function summonUnit(s, owner, defKey, pos) {
  const d = SUMMONS[defKey];
  const id = "s" + s.nextId++;
  s.summons[id] = {
    id,
    kind: "summon",
    alive: true,
    name: d.name,
    summonKey: defKey,
    playerId: owner.playerId,
    ownerId: owner.id,
    pos: { x: pos.x, y: pos.y },
    hp: d.hp,
    maxHp: d.hp,
    movement: d.movement,
    range: d.range,
    baDamage: clone(d.baDamage),
    // only a summon whose own stats grant action points has them (the sentries);
    // every other summon gets one move and one basic attack each turn
    actions: d.actions != null ? d.actions : null,
    // summons are ready the moment they appear
    actionsLeft: d.actions != null ? d.actions : 0,
    movesUsed: 0,
    basicAttackUsed: false,
    zoeStreak: 0,
    effects: [],
    flags: {},
    summonedThisTurn: true
  };
  return s.summons[id];
}

// A summon acts on its own rules: unless its stats grant action points (the
// sentries), it may make one move and one basic attack each turn — no action
// points to spend, so it can never pay for a second move.
function summonTurnReady(piece) {
  if (!piece || piece.kind !== "summon") return null;
  if (piece.actions != null) {
    return { move: piece.actionsLeft >= 1, attack: piece.actionsLeft >= 1 && !piece.basicAttackUsed, points: true };
  }
  return { move: !(piece.movesUsed > 0), attack: !piece.basicAttackUsed, points: false };
}

function pullToward(s, ref, dest, maxSteps) {
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive) return;
  if (shrineBlocks(p)) { log(s, `The Celestial Shrine holds ${p.name} in place.`); return; }
  for (let i = 0; i < maxSteps; i++) {
    if (cheb(p.pos, dest) <= 1) return;
    const dx = dest.x - p.pos.x;
    const dy = dest.y - p.pos.y;
    let step;
    if (Math.abs(dx) >= Math.abs(dy)) step = { x: p.pos.x + Math.sign(dx), y: p.pos.y };
    else step = { x: p.pos.x, y: p.pos.y + Math.sign(dy) };
    const lock = (p.effects || []).find((e) => e.kind === "zoneLock");
    if (lock && inBounds(step.x, step.y) && zoneAt(step.x, step.y) !== lock.zone) return;
    if (!inBounds(step.x, step.y) || buildingAt(s, step.x, step.y) || wallRecordAt(s, step.x, step.y)) return;
    if (cornerGap(s, p.pos.x, p.pos.y, step.x, step.y)) return;
    p.pos.x = step.x;
    p.pos.y = step.y;
    onEnterSquare(s, p);
    if (!p.alive) return;
    if (hasEffect(p, "cursedGround")) applyDamage(s, { kind: p.kind, id: p.id }, 3, "card", null, "Cursed Ground");
    if (!p.alive) return;
  }
  checkAuras(s, p);
}

// ---------------------------------------------------------------- damage

function applyDamage(s, targetRef, amount, sourceType, attackerRef, note, creditRef) {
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
  if (targetRef.kind === "object") {
    const o = s.objects.find((q) => q.id === targetRef.id);
    if (!o) return 0;
    o.hp -= amount;
    if (o.hp <= 0) {
      s.objects = s.objects.filter((q) => q.id !== o.id);
      log(s, `The ${o.type} is destroyed!`);
    } else {
      log(s, `The ${o.type} takes ${amount} damage (${o.hp}hp left).`);
    }
    return amount;
  }
  const p = getPiece(s, targetRef.kind, targetRef.id);
  if (!p || !p.alive) return 0;
  if (p.kind === "hero" && p.underground) {
    log(s, `${p.name} is underground and cannot be damaged.`);
    return 0;
  }
  if (p.kind === "hero" && hasEffect(p, "invuln")) {
    log(s, `${p.name} is invulnerable — no damage.`);
    return 0;
  }
  // Negative afflictions: an immune character takes nothing from the hostile
  // abilities and cards on that list (Rule Breaker walks through it).
  const afflict = currentAffliction();
  if (afflict && p.kind === "hero" && amount > 0 && !(attackerRef && attackerRef.kind === "hero" && UP.ignoresProtection(s.heroes[attackerRef.id])) && afflictionShielded(s, p, afflict, log)) return 0;
  // The Celestial Shrine: immune to enemy tacticals and ultimates — and to any
  // summon a tactical or ultimate brought onto the board.
  const shrineSummon =
    !!attackerRef && attackerRef.kind === "summon" && ["tactical", "ultimate"].includes((s.summons[attackerRef.id] || {}).fromAbility);
  if (p.kind === "hero" && p.flags && p.flags.shrineImmune && (sourceType === "tactical" || sourceType === "ultimate" || shrineSummon)) {
    log(s, `The Celestial Shrine protects ${p.name} from ${shrineSummon ? "that summon's attack" : sourceLabel(sourceType) + " abilities"}.`);
    return 0;
  }
  // Apollo's Slip asks his owner before ANY damage lands — not just basic attacks
  if (p.kind === "hero" && p.defId === "apollo" && (sourceType === "tactical" || sourceType === "ultimate") && !p.flags.slipDone && amount > 0 && !s.pendingChoice && !s.pendingPos) {
    const aDef = defOf(s, p);
    if (aDef && p.tacticalTokens >= aDef.tactical.cooldown && !p.tacticalUsed) {
      s.pendingChoice = {
        type: "options",
        playerId: p.playerId,
        prompt: `${p.name} is about to take ${amount} damage from ${sourceLabel(sourceType)}${note ? " (" + note + ")" : ""}. Slip and try to dodge it?`,
        options: [{ key: "accept", label: "Take the hit" }, { key: "dodge", label: "Try to dodge (Slip)" }],
        meta: {
          about: "apolloSlip",
          attackerKind: attackerRef ? attackerRef.kind : null,
          attackerId: attackerRef ? attackerRef.id : null,
          targetId: p.id,
          dmg: amount,
          note: `${sourceLabel(sourceType)}${note ? " (" + note + ")" : ""}`,
          sourceType
        }
      };
      log(s, `${p.name} weighs using Slip against the incoming damage...`);
      return 0;
    }
  }
  // The Inspector's Copycat repeats Slip against ability damage too
  if (p.kind === "hero" && (sourceType === "tactical" || sourceType === "ultimate") && offerCopycatSlip(TK, s, p, { attackerName: attackerRef ? pieceName(s, attackerRef) : sourceLabel(sourceType), attackerRef, dmg: amount, note: `${sourceLabel(sourceType)}${note ? " (" + note + ")" : ""}`, sourceType })) return 0;
  // target-specific damage modifiers (Maggie / Lord of Extinction) must apply
  // BEFORE Hex's shared-pool redirect, or the pool silently bypasses them
  let modAmount = amount;
  const tDef = defOf(s, p);
  if (tDef && tDef.id === "maggie" && p.kind === "hero") {
    if (sourceType === "tactical") modAmount -= 3;
    if (sourceType === "ultimate") modAmount -= 5;
  }
  if (tDef && tDef.id === "lord_of_extinction" && sourceType === "zoe") modAmount = Math.floor(modAmount / 2);
  // Hex's Shared Vitality: the team shares one pool (Hex herself)
  if (p.kind === "hero" && p.defId !== "hex") {
    const pool = Object.values(s.heroes).find((h) => h.alive && h.playerId === p.playerId && h.defId === "hex");
    if (pool) {
      log(s, `${p.name}'s damage flows into ${pool.name}'s shared vitality pool.`);
      return applyDamage(s, { kind: "hero", id: pool.id }, modAmount, sourceType, attackerRef, note);
    }
  }
  // Luminara's Celestial Guardian absorbs the damage first
  if (p.kind === "hero" && p.flags && p.flags.guardianId) {
    const g = s.summons[p.flags.guardianId];
    if (g && g.alive) {
      const absorbed = Math.min(amount, g.hp);
      const overflow = Math.max(0, amount - absorbed);
      g.hp -= amount;
      log(s, `${g.name} absorbs ${absorbed} damage meant for ${p.name}${overflow ? ` — ${overflow} carries over to them!` : ""}`);
      if (g.hp <= 0) {
        g.alive = false;
        g.pos = null;
        p.flags.guardianId = null;
        log(s, `${g.name} is destroyed by the blow!`);
        if (overflow > 0) applyDamage(s, targetRef, overflow, sourceType, attackerRef, note);
      }
      return absorbed;
    }
    p.flags.guardianId = null;
  }
  // Captain Redfoot's skeleton crew shares one health pool
  if (p.kind === "summon" && p.summonKey === "skeleton_pirate") {
    s.skelPools = s.skelPools || {};
    s.skelPools[p.ownerId] = (s.skelPools[p.ownerId] != null ? s.skelPools[p.ownerId] : 25) - amount;
    const pool = s.skelPools[p.ownerId];
    Object.values(s.summons).forEach((m) => {
      if (m.alive && m.ownerId === p.ownerId && m.summonKey === "skeleton_pirate") m.hp = Math.max(0, pool);
    });
    if (pool <= 0) {
      Object.values(s.summons).forEach((m) => {
        if (m.alive && m.ownerId === p.ownerId && m.summonKey === "skeleton_pirate") {
          m.alive = false;
          m.pos = null;
        }
      });
      log(s, "The skeleton crew's shared pool is exhausted — they all collapse!");
    } else {
      log(s, `The skeleton crew's shared pool takes ${amount} damage (${pool}hp left).`);
    }
    return amount;
  }
  let dmg = modAmount + UP.incomingBonus(s, p, sourceType);
  const def = defOf(s, p);
  if (sourceType === "basic") {
    dmg -= effArmor(s, p, attackerRef, sourceType);
    // Frugal Gear's second Shield of Dishonor halves basic attack damage
    if (hasEffect(p, "baResist")) dmg = half(dmg);
    // Major Dan's Split Shield: half to the target, half back to the attacker —
    // Rule Breaker walks straight through it
    const splitBreaker = !!attackerRef && attackerRef.kind === "hero" && UP.ignoresProtection(s.heroes[attackerRef.id]);
    if (p.kind === "hero" && hasEffect(p, "splitShield") && !splitBreaker && attackerRef && attackerRef.kind !== "wall" && attackerRef.kind !== "object") {
      const toTarget = Math.max(0, half(dmg));
      const toAttacker = Math.max(0, dmg - toTarget);
      p.hp -= toTarget;
      noteDamage(s, p, toTarget, creditRef || attackerRef, { sourceType, note });
      log(s, `${p.name} takes ${toTarget} damage (${sourceLabel(sourceType)}${note ? ", " + note : ""}) — Split Shield reflects ${toAttacker} back!`);
      if (p.hp <= 0) killPiece(s, targetRef, attackerRef, sourceType, creditRef);
      else if (toTarget > 0) afterDamageTaken(s, p, toTarget, sourceType, attackerRef);
      if (toAttacker > 0) applyDamage(s, attackerRef, toAttacker, "card", { kind: p.kind, id: p.id }, "Split Shield");
      return toTarget;
    }
  }
  if (dmg < 0) dmg = 0;
  p.hp -= dmg;
  noteDamage(s, p, dmg, creditRef || attackerRef, { sourceType, note });
  log(s, `${p.name} takes ${dmg} damage (${sourceLabel(sourceType)}${note ? ", " + note : ""}) — ${Math.max(0, p.hp)}hp left.`);
  if (dmg > 0) afterDamageTaken(s, p, dmg, sourceType, attackerRef);
  if (dmg > 0) {
    UP.onDamageDealt(TK, s, attackerRef, dmg);
    UP.onDamageTaken(TK, s, p, dmg, attackerRef, sourceType);
  }
  if (p.hp <= 0) killPiece(s, targetRef, attackerRef, sourceType, creditRef);
  return dmg;
}

function afterDamageTaken(s, p, dmg, sourceType, attackerRef) {
  // Blood Moon's Vampiric passive
  if (attackerRef && attackerRef.kind === "hero") {
    const atk = s.heroes[attackerRef.id];
    if (atk && atk.alive && atk.defId === "blood_moon") heal(s, attackerRef, Math.round(dmg / 5));
  }
  // track damage sources for Retaliation
  if (p.kind === "hero" && attackerRef && attackerRef.kind !== "wall" && attackerRef.kind !== "object") {
    p.dmgFrom = p.dmgFrom || {};
    p.dmgFrom[attackerRef.id] = (p.dmgFrom[attackerRef.id] || 0) + dmg;
  }
  if (!p.alive || p.hp <= 0) return;
  if (p.kind !== "hero") return;
  const def = defOf(s, p);
  if (!def) return;
  // Camo: Chameleon Skin triggers on its own every 12 HP lost — even off-turn
  if (def.id === "camo") {
    p.flags.invisDebt = (p.flags.invisDebt || 0) + dmg;
    if (p.flags.invisDebt >= 12) {
      p.flags.invisDebt = 0;
      if (!hasEffect(p, "invisible")) {
        addEffect(s, p, { kind: "invisible", untilOwnTurnStartOf: p.playerId });
        log(s, `${p.name}'s Chameleon Skin kicks in — he turns invisible for 1 turn!`);
      }
    }
  }
  // Telly's Emergency Warp: he picks where he reappears (within 10 spaces)
  if (def.id === "telly") {
    p.flags.warpDebt = (p.flags.warpDebt || 0) + dmg;
    if (p.flags.warpDebt >= 12) {
      p.flags.warpDebt = 0;
      s.pendingPos = {
        type: "tellyEmergency",
        playerId: p.playerId,
        heroId: p.id,
        origin: { x: p.pos.x, y: p.pos.y },
        prompt: `${p.name}'s Emergency Warp triggers — pick a square within 10 spaces for him to teleport to.`
      };
      log(s, `${p.name}'s Emergency Warp triggers — he will teleport wherever his owner picks (within 10 spaces).`);
    }
  }
  // Irina's War Elephant shares her wounds and collapses after 20 HP
  if (def.id === "irina" && (p.flags.elephantHp || 0) > 0) {
    p.flags.elephantHp = Math.max(0, p.flags.elephantHp - dmg);
    if (p.flags.elephantHp <= 0) {
      p.effects = (p.effects || []).filter((e) => !e.elephant);
      log(s, `${p.name}'s War Elephant has absorbed 20 HP of damage — it collapses! She loses her riding bonuses.`);
    } else {
      log(s, `${p.name}'s War Elephant takes the blow (−${dmg}, ${p.flags.elephantHp}hp left).`);
    }
  }
  // Insectus' Cocoon
  if (def.id === "insectus" && !p.flags.cocoonUsed && p.hp < p.maxHp / 2) {
    p.flags.cocoonUsed = true;
    addEffect(s, p, { kind: "invuln", untilOwnTurnStartOf: s.turn ? s.players[s.turn.playerIndex].id : null });
    log(s, `${p.name} spins a Cocoon — invulnerable until the start of the next turn!`);
  }
  // with Hex on the team, Insectus never loses HP himself — his Cocoon watches
  // the shared vitality pool instead
  if (def.id === "hex") {
    const bug = Object.values(s.heroes).find(
      (h) => h.alive && h.playerId === p.playerId && h.defId === "insectus" && !((h.flags || {}).cocoonUsed)
    );
    if (bug && p.hp < p.maxHp / 2) {
      bug.flags = bug.flags || {};
      bug.flags.cocoonUsed = true;
      addEffect(s, bug, { kind: "invuln", untilOwnTurnStartOf: s.turn ? s.players[s.turn.playerIndex].id : null });
      log(s, `${bug.name} spins a Cocoon — invulnerable until the start of the next turn!`);
    }
  }
  // Olaf wakes up enraged
  if (def.id === "olaf" && p.flags.sleeping) {
    p.flags.sleeping = false;
    p.effects = (p.effects || []).filter((e) => e.kind !== "stun");
    addEffect(s, p, { kind: "ba", value: 5 });
    p.movement += 2;
    log(s, `${p.name} wakes up ENRAGED — permanently +5 basic attack damage and +2 movement!`);
  }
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
    card: "card or passive effect"
  }[t] || t;
}

function pieceName(s, ref) {
  if (ref.kind === "wall") return "stone wall";
  if (ref.kind === "object") return "object";
  const p = getPiece(s, ref.kind, ref.id);
  return p ? p.name : "unknown";
}

function killPiece(s, ref, attackerRef, sourceType, creditRef) {
  if (ref.kind === "wall" || ref.kind === "object") return;
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive) return;
  if (p.kind === "hero" && UP.preventDeath(TK, s, p)) return;
  const def = defOf(s, p);
  // Captain Redfoot's Last Stand: 4 final actions before removal
  if (p.kind === "hero" && def && def.id === "captain_redfoot" && !p.flags.lastStandUsed) {
    p.flags.lastStandUsed = true;
    p.flags.lastStand = 4;
    p.hp = 1;
    p.actionsLeft = 4;
    p.basicAttackUsed = false;
    p.punchUsed = false;
    p.tacticalUsed = false;
    p.ultimateUsed = false;
    p.baTargets = [];
    log(s, `${p.name} falls... but fights on with 4 FINAL ACTIONS before leaving the board!`);
    return;
  }
  // Shank's Undying Allegiance: slain enemy heroes rise as zombies on his team
  if (p.kind === "hero" && def && def.id !== "shank" && !p.flags.zombified && attackerRef && attackerRef.kind !== "wall" && attackerRef.kind !== "object") {
    const attacker = getPiece(s, attackerRef.kind, attackerRef.id);
    const shank = attacker && attacker.playerId !== p.playerId
      ? Object.values(s.heroes).find(
          (h) =>
            h.alive &&
            h.playerId === attacker.playerId &&
            (h.defId === "shank" || UP.hasUpgrade(h, "shank_you_very_much") || s.shanksRevenge)
        )
      : null;
    if (shank) {
      const controllable =
        Object.values(s.heroes).filter((h) => h.alive && h.playerId === shank.playerId).length +
        Object.values(s.summons).filter((m) => m.alive && m.playerId === shank.playerId).length;
      if (controllable < 4) {
        if (p.upgrades && p.upgrades.length) p.upgrades.forEach((c) => s.discard.push(c));
        p.upgrades = [];
        Object.values(s.summons).forEach((m) => {
          if (m.alive && m.ownerId === p.id) {
            m.alive = false;
            m.pos = null;
            log(s, `${m.name} (summon) dies with its former owner.`);
          }
        });
        p.flags.zombified = true;
        p.playerId = shank.playerId;
        p.hp = ZOMBIE_STATS.hp;
        p.maxHp = ZOMBIE_STATS.hp;
        p.effects = [];
        p.underground = false;
        p.zoeStreak = 0;
        // a freshly risen zombie cannot act until its new team's next turn
        p.actionsLeft = 0;
        p.basicAttackUsed = true;
        p.punchUsed = true;
        p.tacticalUsed = true;
        p.ultimateUsed = true;
        p.flags.guardianId = null;
        log(s, `${p.name} has been slain by ${shank.name}'s team... and RISES AS A ZOMBIE under their banner! 10 HP, 4 actions per turn from their next turn on, abilities and tokens kept — no upgrades or items.`);
        return;
      }
      log(s, `Shank's team is at the 4-controllable-character cap — ${p.name} stays dead.`);
    }
  }
  if (p.kind === "hero") noteElimination(s, creditHero(s, creditRef || attackerRef), p);
  const deathPos = p.pos ? { x: p.pos.x, y: p.pos.y } : null;
  p.alive = false;
  p.hp = 0;
  p.pos = null;
  if (p.kind === "hero") p.flags.diedRound = s.round;
  log(s, `${p.name} has been eliminated!`);
  if (p.kind === "summon") {
    UP.onSummonDeath(TK, s, p, attackerRef, deathPos);
    return;
  }
  UP.onEnemyHeroDeath(TK, s, p, attackerRef);
  UP.onAllyDeath(TK, s, p, deathPos);
  // Inspiration spurs EVERY living holder of the upgrade, on either team
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.id !== p.id && UP.hasUpgrade(h, "inspiration")) UP.queueInspiration(TK, s, h);
  });
  // Hex's shared vitality: when the pool dies, the whole team goes with it
  if (def && def.id === "hex") {
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId === p.playerId && h.id !== p.id) {
        h.alive = false;
        h.hp = 0;
        h.pos = null;
        h.flags.diedRound = s.round;
        log(s, `${h.name} falls as the shared vitality pool drains away.`);
      }
    });
  }
  // hero death: the loadout stays on the record, the cards go to the discard pile
  if (p.upgrades && p.upgrades.length) {
    p.flags.finalUpgrades = p.upgrades.slice();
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
  // Oakley's death burst (his square is already cleared — use the saved one)
  if (def && def.id === "oakley" && deathPos) {
    log(s, `${p.name} bursts — 15 damage to enemies within 4 spaces!`);
    allPieces(s).forEach((q) => {
      if (q.playerId !== p.playerId && q.pos && cheb(q.pos, deathPos) <= 4) {
        applyDamage(s, { kind: q.kind, id: q.id }, 15, "card", { kind: "hero", id: p.id }, "Oakley's death burst");
      }
    });
  }
  // Fernando's coals burn out when he dies
  if (def && def.id === "fernando") {
    const before = (s.objects || []).length;
    s.objects = (s.objects || []).filter((o) => !(o.type === "coals" && o.ownerId === p.id));
    if ((s.objects || []).length !== before) log(s, `${p.name}'s hot coals burn out and vanish from the board.`);
  }
  // Swift Arrow's campfire goes out when he dies
  if (def && def.id === "swift_arrow") {
    const before = (s.objects || []).length;
    s.objects = (s.objects || []).filter((o) => !(o.type === "campfire" && o.ownerId === p.id));
    if ((s.objects || []).length !== before) log(s, `${p.name}'s campfire goes out and is taken off the board.`);
  }
  // the Lantern Keeper's lantern goes dark with him
  if (def && def.id === "lantern_keeper") {
    const before = (s.objects || []).length;
    s.objects = (s.objects || []).filter((o) => !(o.type === "lantern" && o.ownerId === p.id));
    if ((s.objects || []).length !== before) log(s, `${p.name}'s lantern goes out and is taken off the board.`);
  }
  // Frost's Cold Comfort: heal 4 when an enemy hero dies
  Object.values(s.heroes).forEach((f) => {
    if (f.alive && f.defId === "frost" && f.playerId !== p.playerId) heal(s, { kind: "hero", id: f.id }, 4);
  });
  // Valkyrie's death effect
  if (def && def.id === "valkyrie") {
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId === p.playerId && h.id !== p.id) {
        h.movement = Math.max(1, h.movement - 1);
      }
    });
    log(s, `Valkyrie's death: her teammates' movement goes down by 1.`);
  }
  // kill credit: Shank's zombies, Crazy Eyes' Bloodlust
  if (attackerRef && attackerRef.kind !== "wall" && attackerRef.kind !== "object") {
    const attacker = getPiece(s, attackerRef.kind, attackerRef.id);
    if (attacker && attacker.playerId !== p.playerId) {
      const ce = Object.values(s.heroes).find((h) => h.alive && h.defId === "crazy_eyes" && h.playerId === attacker.playerId);
      if (ce) {
        const ceDef = defOf(s, ce);
        ce.tacticalUsed = false;
        ce.ultimateUsed = false;
        ce.tacticalTokens = ceDef.tactical.cooldown;
        if (ceDef.ultimate.cap !== null) ce.ultimateTokens = ceDef.ultimate.cooldown;
        log(s, `Bloodlust! ${ce.name}'s tactical and ultimate are ready again.`);
      }
    }
  }
  // player elimination + victory
  const player = s.players.find((pl) => pl.id === p.playerId);
  if (player) {
    const anyAlive = Object.values(s.heroes).some((h) => h.playerId === player.id && h.alive);
    if (!anyAlive && !player.eliminated) {
      player.eliminated = true;
      // when they went out decides their final placement (later is better)
      player.eliminatedAt = s.turnCount;
      // a seat that left the table can no longer expire effects timed to its turns
      Object.values(s.heroes).concat(Object.values(s.summons)).forEach((q) => {
        if (q.effects && q.effects.length) q.effects = q.effects.filter((e) => e.untilOwnTurnStartOf !== player.id);
      });
      log(s, `${player.name}'s team has been wiped out. They are eliminated!`);
    }
  }
  checkVictory(s);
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

// Zones of Extinction only bite when a character ENDS THEIR TURN inside one —
// walking through costs nothing.
function onEnterSquare(s, piece) {
  const c = coalsAt(s, piece.pos.x, piece.pos.y);
  if (c && c.playerId !== piece.playerId && !(piece.kind === "hero" && piece.underground)) {
    coalBurn(s, piece, "stepping into hot coals");
  }
  onEnterBoardObject(TK, s, piece);
}

// hot coals bite at most ONCE per character per turn: the first time they step
// onto the bed, when it is laid down under them, or when their turn starts in it
function coalBurn(s, piece, why) {
  piece.flags = piece.flags || {};
  if (piece.flags.coalTurn === s.turnCount) return;
  piece.flags.coalTurn = s.turnCount;
  const coals = coalsAt(s, piece.pos.x, piece.pos.y);
  applyDamage(s, { kind: piece.kind, id: piece.id }, 4, "coal", null, why, coals && coals.ownerId ? { kind: "hero", id: coals.ownerId } : null);
}

function respawn(s, piece) {
  const z = roll(s);
  const spot = randomFreeInZone(s, z);
  if (!spot) {
    log(s, `${piece.name} could not respawn in zone ${z} (no free square).`);
    return;
  }
  piece.pos = { x: spot.x, y: spot.y };
  log(s, `${piece.name} respawns at (${spot.x}, ${spot.y}) in zone ${z} (dice roll).`);
  onEnterSquare(s, piece);
}

function pushPiece(s, ref, dx, dy, distance) {
  const p = getPiece(s, ref.kind, ref.id);
  if (!p || !p.alive) return;
  if (shrineBlocks(p)) { log(s, `The Celestial Shrine holds ${p.name} in place.`); return; }
  for (let i = 0; i < distance; i++) {
    const nx = p.pos.x + dx;
    const ny = p.pos.y + dy;
    const lock = (p.effects || []).find((e) => e.kind === "zoneLock");
    if (lock && inBounds(nx, ny) && zoneAt(nx, ny) !== lock.zone) return;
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
    if (cornerGap(s, p.pos.x, p.pos.y, nx, ny)) {
      applyDamage(s, ref, 3, "push", null, "pushed into an obstacle");
      return;
    }
    p.pos.x = nx;
    p.pos.y = ny;
    onEnterSquare(s, p);
    if (!isAliveRef(s, ref)) return;
    if (hasEffect(p, "cursedGround")) applyDamage(s, ref, 3, "card", null, "Cursed Ground");
    if (!isAliveRef(s, ref)) return;
  }
  checkAuras(s, p);
}

// Ramses automatically basic attacks anyone sharing his square
function ramsesAutoAttack(s, ramses, target) {
  const key = target.kind + ":" + target.id;
  if (ramses.baTargets.includes(key)) return;
  ramses.baTargets.push(key);
  const dmg = resolveBA(s, ramses);
  log(s, `${ramses.name} automatically tramples ${target.name} for ${dmg}!`);
  applyDamage(s, { kind: target.kind, id: target.id }, dmg, "basic", { kind: "hero", id: ramses.id }, "Running of the Bulls");
  if (ramses.alive) {
    ramses.baDamage.value += 1;
    log(s, `${ramses.name}'s basic attack damage grows to ${ramses.baDamage.value}!`);
  }
}

// Ramses tramples every enemy he walks over or lands on
function ramsesTrample(s, ramses) {
  if (!ramses.alive || !ramses.pos) return;
  allPieces(s).forEach((t) => {
    if (t.alive && t.pos && t.playerId !== ramses.playerId && t.pos.x === ramses.pos.x && t.pos.y === ramses.pos.y) {
      ramsesAutoAttack(s, ramses, t);
    }
  });
}

// Irina's War Elephant tramples every enemy hero or summon she walks over or
// lands on — 6 damage each, at most once per character each turn.
function irinaTrample(s, irina) {
  if (!irina.alive || !irina.pos) return;
  irina.flags.irinaHits = irina.flags.irinaHits || [];
  allPieces(s).forEach((t) => {
    if (!t.alive || !t.pos || t.playerId === irina.playerId) return;
    if (t.pos.x !== irina.pos.x || t.pos.y !== irina.pos.y) return;
    const key = t.kind + ":" + t.id;
    if (irina.flags.irinaHits.includes(key)) return;
    irina.flags.irinaHits.push(key);
    log(s, `${irina.name}'s War Elephant runs over ${t.name} — 6 damage!`);
    applyDamage(s, { kind: t.kind, id: t.id }, 6, "card", { kind: "hero", id: irina.id }, "War Elephant trample");
  });
}

// Oakley's basic attack is his poisonous aura: it hits an enemy the first time
// they come within range on a turn, at most once per turn per enemy.
function oakleyHit(s, oakley, target) {
  if (!oakley.alive || !oakley.pos || !target.alive || !target.pos) return;
  // his aura only bites on his own team's turn — never as a reaction off-turn
  if (!s.turn || s.players[s.turn.playerIndex].id !== oakley.playerId) return;
  if (target.playerId === oakley.playerId) return;
  if (cheb(oakley.pos, target.pos) > Math.max(3, effRange(s, oakley))) return;
  oakley.flags.oakleyHits = oakley.flags.oakleyHits || [];
  const key = target.kind + ":" + target.id;
  if (oakley.flags.oakleyHits.includes(key)) return;
  oakley.flags.oakleyHits.push(key);
  const dmg = resolveBA(s, oakley);
  log(s, `${oakley.name}'s poisonous aura seeps into ${target.name} — ${dmg} damage.`);
  applyDamage(s, { kind: target.kind, id: target.id }, dmg, "basic", { kind: "hero", id: oakley.id }, "Oakley's aura");
}

// auras that react to any character arriving on a new square
function checkAuras(s, piece) {
  if (!piece.alive || !piece.pos) return;
  // Oakley's own aura bites every enemy he closes within range of during his turn
  if (piece.kind === "hero" && piece.defId === "oakley") {
    allPieces(s).forEach((q) => oakleyHit(s, piece, q));
    if (!piece.alive || !piece.pos) return;
  }
  Object.values(s.heroes).forEach((o) => {
    if (o.alive && o.pos && o.defId === "oakley" && o.playerId !== piece.playerId) oakleyHit(s, o, piece);
  });
  if (!piece.alive || !piece.pos) return;
  // Ramses automatically basic attacks anyone sharing his square
  if (piece.kind === "hero" && piece.defId === "ramses") {
    allPieces(s).forEach((t) => {
      if (t.playerId !== piece.playerId && t.pos.x === piece.pos.x && t.pos.y === piece.pos.y) ramsesAutoAttack(s, piece, t);
    });
  } else {
    Object.values(s.heroes).forEach((r) => {
      if (r.alive && r.pos && r.defId === "ramses" && r.playerId !== piece.playerId && r.pos.x === piece.pos.x && r.pos.y === piece.pos.y) {
        ramsesAutoAttack(s, r, piece);
      }
    });
  }
}

// reactions to a completed move: Territorial + Shadow Step (both now ask first)
function moveHooks(s, piece, from) {
  if (!piece.alive || !piece.pos) return;
  // guardians stay with the hero they were assigned to
  Object.values(s.summons).forEach((m) => {
    if (m.alive && m.followId === piece.id) followWard(s, m);
  });
  checkAuras(s, piece);
  if (!piece.alive || !piece.pos) return;
  Object.values(s.heroes).forEach((f) => {
    if (!f.alive || !f.pos || f.playerId === piece.playerId) return;
    const d = defOf(s, f);
    if (!d) return;
    // only an enemy ARRIVING in his zone triggers Territorial — someone who was
    // already standing in it and merely moved around does not
    if (
      d.id === "max_fenrir" &&
      zoneAt(f.pos.x, f.pos.y) === zoneAt(piece.pos.x, piece.pos.y) &&
      zoneAt(f.pos.x, f.pos.y) !== zoneAt(from.x, from.y) &&
      !(s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "fenrir")
    ) {
      s.pendingChoice = {
        type: "options",
        playerId: f.playerId,
        prompt: `${piece.name} entered ${f.name}'s zone — use Territorial to move him right now, without spending an action?`,
        options: [
          { key: "move", label: `Move ${f.name} now` },
          { key: "skip", label: "Stay put" }
        ],
        meta: { about: "fenrir", heroId: f.id }
      };
      log(s, `${f.name} is territorial — ${piece.name} entered his zone.`);
    }
    if (
      d.id === "bite_bite" &&
      cheb(f.pos, from) <= 1 &&
      cheb(f.pos, piece.pos) > 1 &&
      !(s.pendingChoice && s.pendingChoice.meta && s.pendingChoice.meta.about === "biteFollow")
    ) {
      s.pendingChoice = {
        type: "options",
        playerId: f.playerId,
        prompt: `${piece.name} moved away — use ${f.name}'s Shadow Step to follow them?`,
        options: [
          { key: "follow", label: "Follow" },
          { key: "stay", label: "Stay" }
        ],
        meta: { about: "biteFollow", heroId: f.id, targetKind: piece.kind, targetId: piece.id }
      };
    }
  });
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
  // the roster and deck editor's saved values apply to every new game; the
  // draft is always shown in alphabetical order
  const { heroes, cards, deckCfg } = buildCatalog(config.heroOverrides, config.deckOverrides);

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
    // the deck editor's Zone of Extinction count wins; otherwise the host's setting
    deck: buildDeck(deckCfg.zoeCount != null ? deckCfg.zoeCount : config.zoeCards, deckCfg.excluded),
    deckExcluded: deckCfg.excluded,
    cardValues: deckCfg.values,
    discard: [],
    // every turn draws two cards — no setup option
    cardsPerTurn: 2,
    catalog: { heroes, cards },
    catalogSource: compactCatalogSource(config.heroOverrides, config.deckOverrides),
    draft: { order: null, pickNo: 0, pool: heroes.map((h) => h.id), picks: [] },
    playoff: { enabled: !!config.playoff, order: null, cards: {} },
    rolls: [],
    rollSeq: 0,
    placement: null,
    turn: null,
    turnCount: 0,
    log: [],
    winner: null,
    pendingChoice: null,
    ambiguities: AMBIGUITIES,
    // one running record per character, written as the match actually unfolds
    stats: {},
    notes: [PENDING_DECK_NOTE, ZOMBIE_STATS.note]
  };
  log(state, `A new game begins with ${state.players.length} teams. Buildings spawned at random: ${buildings.length} (six 3×2 + one 4×5). Deck shuffled.`);
  if (!state.deck.includes("zoe")) log(state, "The Zone of Extinction cards are out of the deck for this game.");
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
  const results = s.players.map((p) => ({ playerId: p.id, name: p.name, rolls: [roll(s)] }));
  results.forEach((x) => log(s, `${x.name} rolls a ${x.rolls[0]} for first draft pick.`));
  let contenders = results;
  let guard = 0;
  // a tie is rolled again until exactly one player is left standing
  while (contenders.length > 1 && guard++ < 40) {
    const top = Math.max(...contenders.map((c) => c.rolls[c.rolls.length - 1]));
    contenders = contenders.filter((c) => c.rolls[c.rolls.length - 1] === top);
    if (contenders.length > 1) {
      log(s, `Tie at ${top}! ${contenders.map((c) => c.name).join(" and ")} roll again.`);
      contenders.forEach((c) => { const r = roll(s); c.rolls.push(r); log(s, `${c.name} rolls a ${r}.`); });
    }
  }
  const best = contenders[0] || results[0];
  const first = s.players.find((p) => p.id === best.playerId);
  s.draft.rolls = results;
  const rotated = [];
  for (let i = 0; i < s.players.length; i++) rotated.push(s.players[(first.index + i) % s.players.length]);
  s.draft.order = serpentineOrder(3, s.players.length).map((i) => rotated[i].id);
  s.draft.firstPlayerId = best.playerId;
  log(s, `${best.name} drafts first! Draft order (serpentine): ${s.draft.order.map((id) => s.players.find((p) => p.id === id).name).join(" → ")}.`);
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
  // once a hero is drafted no other team may pick them
  if (poolIdx === -1) return `${def.name} has already been drafted by another team.`;
  s.draft.pool.splice(poolIdx, 1);
  const hero = instantiateHero(s, def, player.id);
  player.heroIds = player.heroIds || [];
  player.heroIds.push(hero.id);
  s.draft.picks.push(hero.id);
  s.draft.pickNo++;
  log(s, `${player.name} drafts ${def.name}.`);
  if (s.draft.pickNo >= s.draft.order.length) finishDraft(s, TK);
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
    items: [],
    itemId: null,
    dmgFrom: {},
    flags: {}
  };
  s.heroes[id] = hero;
  return hero;
}

function placeHero(s, action) {
  if (s.phase !== "placement") return "Heroes are not being placed right now.";
  const slotHero = s.heroes[s.placement.sequence[s.placement.index]];
  if (!slotHero) return "Nothing left to place.";
  const playerId = slotHero.playerId;
  const player = s.players.find((p) => p.id === playerId);
  if (action.playerId !== playerId) return `It is ${player.name}'s turn to place a hero.`;
  // the owner picks which of their drafted heroes to put down right now
  let hero = slotHero;
  if (action.heroId) {
    hero = s.heroes[action.heroId];
    if (!hero || !hero.alive) return "That hero is not available.";
    if (hero.playerId !== playerId) return "You can only place your own heroes.";
    if (hero.pos) return `${hero.name} is already on the board.`;
  }
  if (hero.pos) return `${hero.name} is already on the board.`;
  const { x, y } = action;
  if (!inBounds(x, y)) return "That square is off the board.";
  if (buildingAt(s, x, y)) return "You cannot place a hero on a building.";
  hero.pos = { x, y };
  hero.flags.startPos = { x, y };
  s.placement.index++;
  log(s, `${player.name} places ${hero.name} at (${x}, ${y}).`);
  if (s.placement.index >= s.placement.sequence.length) beginPlay(s);
  return null;
}

function beginPlay(s) {
  s.phase = "playing";
  // Krabulon's Blessing of the Deep: +5 max/starting HP to every other teammate
  s.players.forEach((pl) => {
    const team = Object.values(s.heroes).filter((h) => h.playerId === pl.id && h.alive);
    if (team.some((h) => h.defId === "krabulon")) {
      team.forEach((h) => {
        if (h.defId !== "krabulon") {
          h.maxHp += 5;
          h.hp += 5;
        }
      });
      log(s, `Krabulon's Blessing of the Deep — ${pl.name}'s other heroes gain +5 max HP.`);
    }
    // Hex's Shared Vitality: one pool for the whole team
    const hex = team.find((h) => h.defId === "hex");
    if (hex) {
      const pool = team.reduce((a, h) => a + h.maxHp, 0);
      hex.maxHp = pool;
      hex.hp = pool;
      log(s, `${hex.name} binds her team's vitality — they share one pool of ${pool} HP.`);
    }
  });
  const first = s.players.find((p) => p.id === s.draft.firstPlayerId) || s.players[0];
  log(s, "All heroes are placed. The battle begins!");
  startTurn(s, first.index);
}

// ---------------------------------------------------------------- turns

function startTurn(s, playerIndex) {
  const player = s.players[playerIndex];
  // the turn opens straight into actions: its cards are drawn automatically
  s.turn = { playerIndex, step: "actions" }; s.inspoQueue = [];
  s.turnCount++;
  boardEventsTurnStart(TK, s, player);
  if (playerIndex === 0) s.round = Math.floor((s.turnCount - 1) / s.players.length) + 1;
  log(s, `— ${player.name}'s turn (round ${s.round}) —`, player.id);
  // expiring objects (smoke)
  s.objects = (s.objects || []).filter((o) => !(o.untilOwnTurnStartOf === player.id));
  // expire timed effects on ANY piece keyed to this player's turn start (e.g.
  // Ambrosia's Blade Bind sits on an enemy hero and must lapse when HER next
  // turn begins — the per-hero loop below only touches the turn player's pieces)
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((q) => {
    if (!q.effects || !q.effects.length) return;
    q.effects = q.effects.filter((e) => !(e.untilOwnTurnStartOf === player.id));
  });
  Object.values(s.heroes).forEach((h) => {
    if (h.playerId !== player.id || !h.alive) return;
    const def = defOf(s, h);
    if (h.tacticalTokens < def.tactical.cooldown) h.tacticalTokens++;
    const ultCap = def.ultimate.cap === null ? 999 : def.ultimate.cooldown;
    if (h.ultimateTokens < ultCap) h.ultimateTokens++;
    h.actionsLeft = 4 + UP.extraActions(h);
    // Frugal Gear's second Stun Gun costs the target 2 actions this turn
    const actionPenalty = (h.effects || []).filter((e) => e.kind === "actionPenalty").reduce((a, e) => a + (e.value || 0), 0);
    if (actionPenalty) {
      h.actionsLeft = Math.max(0, h.actionsLeft - actionPenalty);
      log(s, `${h.name} is still reeling from the Stun Gun — ${actionPenalty} fewer actions this turn.`);
    }
    h.movesUsed = 0;
    h.basicAttackUsed = false;
    h.punchUsed = false;
    h.baTargets = [];
    h.itemUsed = false;
    h.flags.itemsUsedThisTurn = [];
    h.tacticalUsed = false;
    h.flags.copycatDodge = false; // the Inspector's Copycat dodge window expires at his turn
    h.ultimateUsed = false;
    h.flags.baCount = 0;
    h.flags.noEquip = false;
    h.flags.stealUsed = false;
    UP.onOwnTurnStart(TK, s, h, player.id);
    h.effects = (h.effects || []).filter((e) => !(e.untilOwnTurnStartOf === player.id));
    h.flags.actedThisTurn = false;
    h.flags.freeMove = 0; // unused territorial moves expire
    h.flags.irinaHits = [];
    h.flags.baShots = 0;
    // Rival always has a mark: the choice made earlier, or the first enemy alive
    if (UP.hasUpgrade(h, "rival")) {
      const rival = h.flags.rivalId ? s.heroes[h.flags.rivalId] : null;
      if (!rival || !rival.alive || rival.playerId === h.playerId) {
        const next = Object.values(s.heroes).find((q) => q.alive && q.playerId !== h.playerId);
        h.flags.rivalId = next ? next.id : null;
        if (next) log(s, `${h.name}'s Rival is ${next.name} — +3 basic attack damage against them.`);
      }
    }
    // stunned (or sleeping) heroes miss the turn
    if (hasEffect(h, "stun")) {
      h.effects = (h.effects || []).filter((e) => e.kind !== "stun");
      h.actionsLeft = 0;
      h.basicAttackUsed = true;
      h.punchUsed = true;
      h.tacticalUsed = true;
      h.ultimateUsed = true;
      if (h.flags.sleeping) {
        h.flags.sleeping = false;
        log(s, `${h.name} finishes his Deep Sleep.`);
      } else {
        log(s, `${h.name} is stunned and misses their turn!`);
      }
    }
    // Curse of Wasting
    (h.effects || []).forEach((e) => {
      if (e.kind === "curse") applyDamage(s, { kind: "hero", id: h.id }, e.dmg || 2, "card", null, "Curse of Wasting");
    });
    if (!h.alive) return;
    // Major Dan's Field Medic
    if (def.id === "major_dan") heal(s, { kind: "hero", id: h.id }, 2);
    // Ramses automatically basic attacks anyone sharing his square
    if (def.id === "ramses") checkAuras(s, h);
  });
  // Oakley never attacks by hand — his aura hits each enemy in range once per
  // turn, so his team's turn start is when the limit resets and the sweep runs
  Object.values(s.heroes).forEach((o) => {
    if (!o.alive || !o.pos || o.defId !== "oakley" || o.playerId !== player.id) return;
    o.flags.oakleyHits = [];
    allPieces(s).forEach((p) => oakleyHit(s, o, p));
  });
  Object.values(s.summons).forEach((m) => {
    if (m.playerId !== player.id || !m.alive) return;
    // games saved before summons lost their action points adopt the new rule
    const sDef = SUMMONS[m.summonKey];
    if (sDef && sDef.actions == null) m.actions = null;
    m.actionsLeft = m.actions != null ? m.actions : 0;
    m.movesUsed = 0;
    m.basicAttackUsed = false;
    m.summonedThisTurn = false;
    m.effects = (m.effects || []).filter((e) => !(e.untilOwnTurnStartOf === player.id));
    // the Celestial Guardian has no movement of its own — it stays with its ward
    if (m.followId) followWard(s, m);
  });
  // Oakley's flowers heal his team at the start of their turns
  const flowers = (s.objects || []).filter((o) => o.type === "flower" && o.playerId === player.id);
  if (flowers.length) {
    Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
      if (p.alive && p.playerId === player.id) heal(s, { kind: p.kind, id: p.id }, flowers.length);
    });
    log(s, `${flowers.length} flower${flowers.length === 1 ? "" : "s"} bloom — the team heals ${flowers.length} HP.`);
  }
  // hot coals: enemies standing in Fernando's coals take -4 at their turn start
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
    if (!p.alive || p.playerId !== player.id || !p.pos) return;
    if (p.underground) return;
    const c = coalsAt(s, p.pos.x, p.pos.y);
    if (c && c.playerId !== p.playerId) {
      coalBurn(s, p, "starting the turn in hot coals");
    }
  });
  // the turn's cards arrive on their own — there is no draw step to click through
  drawTurnCards(s);
  // Traitor Joe's Quartermaster offers its rearrangement before the turn begins
  if (!s.pendingChoice) UP.quartermasterPrompt(TK, s, player);
}

function guardPlayingTurn(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  const actor = action.pieceKind === "hero" && action.pieceId ? s.heroes[action.pieceId] : null;
  if (actor && actor.alive && actor.flags.lastStand > 0) return null; // Captain Redfoot's final actions
  if (s.turn.step !== "actions") return "Draw your cards (or skip) before taking actions.";
  const current = s.players[s.turn.playerIndex];
  if (action.playerId !== current.id) return `It is ${current.name}'s turn.`;
  return null;
}

function guardOwnPiece(s, action) {
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  if (!piece || !piece.alive) return "That character is not on the board.";
  const poss = s.turn && s.turn.possession;
  if (poss && action.pieceKind === "hero" && action.pieceId === poss.heroId) return null; // possessed hero acts for the possessor
  if (piece.playerId !== action.playerId) return "That character is not on your team.";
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
  const cardId = s.deck.pop();
  // Luminara's Starlit Draw reads every card as it leaves the deck
  UP.onStarredUpgradeDrawn(TK, s, cardId, s.turn ? s.players[s.turn.playerIndex].id : null);
  return cardId;
}

// Zone of Extinction placement lives in zones.js — a new ZOE is rerolled
// whenever it would cut the characters off from each other.

function findEventCanceler(s) {
  // Event Cancel reacts to any event draw — the canceler's own team's turn included
  for (const p of s.players) {
    if (p.eliminated) continue;
    for (const h of Object.values(s.heroes)) {
      if (!h.alive || h.playerId !== p.id) continue;
      const def = defOf(s, h);
      // the Inspector's Copycat repeats Event Cancel when Uno was the last hero he basic attacked
      const copycat = def.id === "the_inspector" && !!(h.flags && h.flags.lastAttacked && h.flags.lastAttacked.defId === "uno");
      if ((def.id === "uno" || copycat) && !h.tacticalUsed && h.tacticalTokens >= def.tactical.cooldown) {
        return { playerId: p.id, hero: h, copycat };
      }
    }
  }
  return null;
}

// an event card's actual effect — run once it is allowed to happen
function applyEventCard(s, cardId, contextText) {
  const card = s.catalog.cards[cardId];
  if (!card) return;
  if (card.id === "zoe") {
    applyZoeEvent(TK, s, cardId, contextText);
    return;
  }
  const fn = EVENT_EFFECTS[cardId];
  if (fn) {
    withAfflictionIf(AFFLICT_CARDS.includes(cardId) ? card.name : null, () => fn(TK, s, card, contextText));
    return;
  }
  log(s, PENDING_EVENTS.includes(cardId) ? `"${card.name}" has no scripted effect — nothing changes.` : `"${card.name}" has no effect yet.`);
  s.discard.push(cardId);
}

function resolveCard(s, cardId, contextText) {
  const card = s.catalog.cards[cardId];
  if (!card) return;
  // A card that needs an answer waits its turn: only one prompt is on the table
  if (s.pendingChoice) {
    s.cardQueue = s.cardQueue || [];
    s.cardQueue.push(cardId);
    return;
  }
  // Upgrades and items are equipped rather than resolved
  if (card.type === "upgrade" || card.type === "item") {
    const owner = s.turn ? s.players[s.turn.playerIndex].id : null;
    UP.equipPrompt(TK, s, owner, cardId);
    return;
  }
  if (card.type === "event") {
    log(s, card.id === "zoe" ? `${contextText} draws "${card.name}"!` : `${contextText} draws "${card.name}" — ${card.text}`);
    // Uno's Event Cancel is offered before ANY event with an effect takes hold
    const canceler = card.id === "zoe" || EVENT_EFFECTS[cardId] ? findEventCanceler(s) : null;
    if (canceler) {
      const cancelName = canceler.copycat ? `${canceler.hero.name}'s Copycat (Event Cancel)` : `${canceler.hero.name}'s Event Cancel`;
      s.pendingChoice = {
        type: "options",
        playerId: canceler.playerId,
        prompt: `"${card.name}" was drawn! Let it happen, or use ${cancelName}?`,
        options: [
          { key: "allow", label: "Let it happen" },
          { key: "cancel", label: `Cancel it — ${cancelName} goes on cooldown` }
        ],
        meta: { about: "eventCancel", heroId: canceler.hero.id, cardId, contextText, copycat: !!canceler.copycat }
      };
      return;
    }
    applyEventCard(s, cardId, contextText);
    return;
  }
  log(s, `${contextText} draws "${card.name}" — ${card.text}`);
  s.discard.push(cardId);
}

// draws the turn's cards for whoever is currently taking their turn
function drawTurnCards(s) {
  const name = s.players[s.turn.playerIndex].name;
  for (let i = 0; i < s.cardsPerTurn; i++) {
    const cardId = drawCardFromDeck(s);
    if (!cardId) {
      log(s, "The deck and discard pile are both empty — nothing to draw.");
      break;
    }
    resolveCard(s, cardId, name);
  }
}

function doDrawCards(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  if (s.turn.step !== "draw") return "You already handled the draw step.";
  if (s.players[s.turn.playerIndex].id !== action.playerId) return "It is not your turn.";
  drawTurnCards(s);
  s.turn.step = "actions";
  return null;
}

function doSkipDraw(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  if (s.turn.step !== "draw") return "You already handled the draw step.";
  const player = s.players[s.turn.playerIndex];
  if (action.playerId !== player.id) return "It is not your turn.";
  log(s, `${player.name} skips the draw step.`);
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
    if (s.pendingChoice && s.pendingChoice !== pc) {
      // the chosen card opened its own question (an upgrade to equip) — the
      // revealed cards that were not kept go to the discard pile
      pc.cards.forEach((c) => {
        if (c !== action.cardId) s.discard.push(c);
      });
      return null;
    }
  } else {
    s.discard.push(action.cardId);
    log(s, `${s.players.find((p) => p.id === pc.playerId).name} discards "${card ? card.name : action.cardId}".`);
  }
  pc.cards.splice(idx, 1);
  const limit = pc.meta && pc.meta.eventPick;
  if (limit) {
    pc.meta.picked = (pc.meta.picked || 0) + (action.choice === "activate" ? 1 : 0);
    if (pc.meta.picked >= limit || !pc.cards.length) {
      pc.cards.forEach((c) => s.discard.push(c));
      log(s, "The unchosen cards go to the discard pile.");
      s.pendingChoice = null;
      return null;
    }
  }
  if (!pc.cards.length) s.pendingChoice = null;
  return null;
}

function doChooseOption(s, action) {
  const pc = s.pendingChoice;
  if (!pc || pc.type !== "options") return "There is no choice pending.";
  if (action.playerId !== pc.playerId) return "This choice belongs to another player.";
  return applyChoice(TK, s, action);
}

// a pending board-square choice (Telly's warps, Fenrir's territorial move).
// Unlike pendingChoice this does NOT block the game — the owner just clicks.
function doResolvePos(s, action) {
  const pp = s.pendingPos;
  if (!pp) return "There is no position choice pending.";
  if (action.playerId !== pp.playerId) return "This choice belongs to another player.";
  const pos = action.pos;
  if (!pos || !inBounds(pos.x, pos.y)) return "Pick a square on the board.";
  const hero = pp.heroId ? s.heroes[pp.heroId] : null;
  if (!hero || !hero.alive) {
    s.pendingPos = null;
    return "That hero is gone.";
  }
  if (pp.type === "tellyEmergency" || pp.type === "tellyWarpDest") {
    const range = pp.type === "tellyWarpDest" ? 7 : 10;
    if (cheb(pos, pp.origin) > range) return `That square is more than ${range} spaces away.`;
    if (buildingAt(s, pos.x, pos.y) || wallRecordAt(s, pos.x, pos.y)) return "You cannot land on a building or wall.";
    s.pendingPos = null;
    const mover = pp.targetId ? getPiece(s, pp.targetKind, pp.targetId) : hero;
    if (mover && mover.alive) {
      log(s, `${mover.name} teleports to (${pos.x}, ${pos.y}).`);
      teleportTo(s, mover, pos);
    }
    return null;
  }
  if (pp.type === "fenrirMove") {
    const start = { x: hero.pos.x, y: hero.pos.y };
    let cx = hero.pos.x;
    let cy = hero.pos.y;
    const steps = [];
    while ((cx !== pos.x || cy !== pos.y) && steps.length < pp.budget) {
      const lock = (hero.effects || []).find((e) => e.kind === "zoneLock");
      // diagonals count as one square, so he covers his full movement
      const step = { x: cx + Math.sign(pos.x - cx), y: cy + Math.sign(pos.y - cy) };
      if (lock && zoneAt(step.x, step.y) !== lock.zone) return `${hero.name} is locked in Zone ${lock.zone}.`;
      if (!inBounds(step.x, step.y) || buildingAt(s, step.x, step.y) || wallRecordAt(s, step.x, step.y)) {
        return "A building or wall blocks that square.";
      }
      steps.push(step);
      cx = step.x;
      cy = step.y;
    }
    if (cx !== pos.x || cy !== pos.y) return `${hero.name} can only move ${pp.budget} spaces.`;
    s.pendingPos = null;
    steps.forEach((st) => {
      hero.pos.x = st.x;
      hero.pos.y = st.y;
      onEnterSquare(s, hero);
    });
    if (hero.alive) {
      log(s, `${hero.name} uses Territorial — he moves to (${hero.pos.x}, ${hero.pos.y}) without spending an action.`);
      moveHooks(s, hero, start);
    }
    return null;
  }
  return "Unknown position choice.";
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
  if (piece.kind === "summon" && piece.followId) {
    return `${piece.name} follows the hero it guards — it cannot be moved on its own.`;
  }
  const path = action.path || [];
  if (!path.length) return "No path given.";
  // a free move comes from Territorial or from Scaredy Cat
  const scaredyMove = piece.kind === "hero" && UP.hasUpgrade(piece, "scaredy_cat") && !!piece.flags.scaredyMove;
  const freeMove = (piece.flags.freeMove || 0) > 0 || scaredyMove;
  // summons without action points get a single move each turn
  const summonReady = summonTurnReady(piece);
  if (summonReady && !summonReady.points) {
    if (!summonReady.move) return `${piece.name} has already moved this turn.`;
  } else if (piece.actionsLeft < 1 && !freeMove) return "No action points left to move.";
  const budget = effMovement(s, piece);
  if (path.length > budget) return `A move action covers up to ${budget} square${budget === 1 ? "" : "s"}.`;
  const underground = !!action.underground && piece.kind === "hero" && piece.defId === "grigri";
  const isSenshi = piece.kind === "hero" && piece.defId === "senshi";
  const zoneLock = (piece.effects || []).find((e) => e.kind === "zoneLock");
  let cx = piece.pos.x;
  let cy = piece.pos.y;
  const from = { x: cx, y: cy };
  for (const step of path) {
    let dx = step.x - cx;
    let dy = step.y - cy;
    if (isSenshi) {
      // Edge Walker: moving off one edge continues on the opposite side
      if (dx === -(BOARD_W - 1)) dx = 1;
      else if (dx === BOARD_W - 1) dx = -1;
      if (dy === -(BOARD_H - 1)) dy = 1;
      else if (dy === BOARD_H - 1) dy = -1;
    }
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1 || (dx === 0 && dy === 0)) return "Movement must be one square at a time (diagonals allowed).";
    if (!inBounds(step.x, step.y)) return "That square is off the board.";
    if (zoneLock && zoneAt(step.x, step.y) !== zoneLock.zone) return `${piece.name} is locked in Zone ${zoneLock.zone} and cannot leave this turn.`;
    if (stepBlocked(s, step.x, step.y, underground)) return "A building or wall blocks that square.";
    // two buildings meeting at a corner close the diagonal gap between them
    if (!underground && cornerGap(s, cx, cy, step.x, step.y)) return "Two buildings meet at that corner — there is no way through.";
    cx = step.x;
    cy = step.y;
  }
  if (underground) piece.underground = true;
  else if (piece.underground) piece.underground = false;
  for (const step of path) {
    const wasZoe = piece.pos ? isZoeSquare(s, piece.pos.x, piece.pos.y) : false;
    piece.pos.x = step.x;
    piece.pos.y = step.y;
    onEnterSquare(s, piece);
    // stepping out of a safe zone into a Zone of Extinction costs 5 HP
    if (piece.alive && !wasZoe && isZoeSquare(s, step.x, step.y)) {
      applyDamage(s, { kind: piece.kind, id: piece.id }, 5, "zoe", null, "entering a Zone of Extinction");
    }
    if (!piece.alive) break;
    // Ramses automatically basic attacks every enemy he passes through or lands on
    if (piece.kind === "hero" && piece.defId === "ramses") ramsesTrample(s, piece);
    if (!piece.alive) break;
    // Irina's War Elephant tramples every enemy she moves through or lands on
    if (piece.kind === "hero" && piece.defId === "irina" && (piece.flags.elephantHp || 0) > 0) {
      irinaTrample(s, piece);
      if (!piece.alive) break;
    }
  }
  if (freeMove) {
    if ((piece.flags.freeMove || 0) > 0) {
      piece.flags.freeMove--;
      log(s, `${piece.name} uses a free territorial move.`);
    } else {
      piece.flags.scaredyMove = false;
      log(s, `${piece.name} scurries away — Scaredy Cat pays for the move.`);
    }
  } else if (summonReady && !summonReady.points) {
    piece.movesUsed = (piece.movesUsed || 0) + 1;
  } else {
    piece.actionsLeft--;
  }
  if (piece.alive) {
    const via = underground ? " (underground)" : "";
    log(s, `${piece.name} moves to (${piece.pos.x}, ${piece.pos.y})${via}.`);
    // Blood Moon's Cursed Ground
    const curse = (piece.effects || []).find((e) => e.kind === "cursedGround");
    if (curse && path.length) {
      const caster = curse.sourceId ? { kind: "hero", id: curse.sourceId } : null;
      applyDamage(s, { kind: piece.kind, id: piece.id }, 3 * path.length, "card", caster, "Cursed Ground");
    }
    if (piece.alive) moveHooks(s, piece, from);
  }
  return null;
}

// ---------------------------------------------------------------- attacks


// target-specific basic attack bonus (marks, Big Game Hunter, Revealing Light)
function baBonusVs(s, attacker, target) {
  if (!target || target.kind !== "hero") return 0;
  let bonus = 0;
  const aDef = defOf(s, attacker);
  if (attacker.kind === "hero" && aDef && aDef.id === "henry") {
    const enemies = Object.values(s.heroes).filter((h) => h.alive && h.playerId !== attacker.playerId);
    if (enemies.length) {
      const topHp = Math.max(...enemies.map((e) => e.hp));
      const topBa = Math.max(...enemies.map(baValue));
      let b = 0;
      if (target.hp === topHp) b += 3;
      if (baValue(target) === topBa) b += 3;
      if (b === 6) b = 5;
      bonus += b;
    }
  }
  // any hero on the attacker's team holding a mark (Henry's Mark Target, or the
  // Inspector repeating it with Copycat) gives their team the +2 bonus
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive || h.playerId !== attacker.playerId) return;
    if (h.flags.markedId === target.id) {
      bonus += 2;
      if (hasEffect(h, "focus")) bonus += 3;
    }
  });
  Object.values(s.heroes).forEach((h) => {
    // the Keeper's own basic attack does not get his Revealing Light bonus
    if (!h.alive || h.defId !== "lantern_keeper" || h.playerId !== attacker.playerId || h.id === attacker.id) return;
    if (cheb(h.pos, target.pos) <= effRange(s, h) && !losBlocked(s, h.pos, target.pos, false)) bonus += 2;
  });
  return bonus;
}

function applyBaMult(s, piece, dmg) {
  let mult = 1;
  (piece.effects || []).forEach((e) => {
    if (e.kind === "baX2") mult *= 2;
    if (e.kind === "baHalf") mult *= 0.5;
    // Frugal Gear's second Chaos Potion is a 1.5x boost
    if (e.kind === "baMult") mult *= e.value;
  });
  return Math.max(0, Math.floor(dmg * mult));
}

// one basic attack's damage, with every upgrade and aura bonus folded in
function baDamageFor(s, piece, target) {
  if (piece.kind === "hero" && piece.defId === "oakley") return resolveBA(s, piece);
  let dmg = resolveBA(s, piece);
  if (target && target.kind === "hero") dmg += baBonusVs(s, piece, target);
  UP.blackjackRoll(TK, s, piece);
  dmg += UP.baBonus(TK, s, piece, target, target && target.pos ? cheb(piece.pos, target.pos) : 0);
  return UP.baMultiplier(piece, applyBaMult(s, piece, dmg));
}

function doBasicAttack(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  const def = defOf(s, piece);
  // the Lantern Keeper never picks a target — his attack lights up everyone in range
  if (piece.kind === "hero" && def && def.id === "lantern_keeper") return lanternSweep(s, action, piece);
  // Oakley's basic attack is automatic (start of his team's turn) — never by hand
  if (piece.kind === "hero" && def && def.id === "oakley") {
    return "Oakley's basic attack is automatic — it hits every enemy in range at the start of his team's turn.";
  }
  const isRamses = piece.kind === "hero" && def && def.id === "ramses";
  // Swift Arrow's basic attack is a single volley at up to three characters
  if (piece.kind === "hero" && def && def.id === "swift_arrow") return swiftVolley(s, action, piece);
  const freeBA = isRamses;
  // extra basic attacks granted by Commandeer are spent before the hero's own
  const usingExtra = !freeBA && (piece.flags.extraBA || 0) > 0;
  const doubleStrike = UP.extraBasicAttackLeft(piece);
  // summons without action points still get their one basic attack each turn
  const summonReady = summonTurnReady(piece);
  if (!freeBA && !usingExtra) {
    if (!(summonReady && !summonReady.points) && piece.actionsLeft < 1) return "No actions left.";
    if (piece.basicAttackUsed && !doubleStrike) return "This character already used their basic attack this turn.";
  }
  const t = enemyRef(s, action);
  if (t.error) return t.error;
  if (t.ref && t.ref.kind === "object") {
    const o = s.objects.find((q) => q.id === t.ref.id);
    if (o && o.playerId === action.playerId) return "You cannot attack your own team's placed objects.";
  }
  const target = t.target || null;
  const tPos = target ? target.pos : t.objPos || action.targetPos;
  if (target) {
    const possessed = s.turn && s.turn.possession && s.turn.possession.heroId === piece.id;
    if (!possessed && target.playerId === piece.playerId) return "You cannot attack your own team.";
    // possession lets the victim strike their own allies — but never Hex's team
    if (possessed && target.playerId === s.players[s.turn.playerIndex].id) return "A possessed hero cannot attack the possessing team.";
    if (target.kind === "hero" && target.underground) return "That target is underground and cannot be attacked.";
    const ruleBreaker = UP.ignoresProtection(piece);
    if (!ruleBreaker && hasEffect(target, "invisible")) return `${target.name} is invisible and cannot be hit.`;
    if (!ruleBreaker && hasEffect(target, "baImmune")) return `${target.name} is shielded — basic attacks are blocked right now.`;
    const ban = !ruleBreaker && (piece.effects || []).find((e) => e.kind === "banBA" && e.vsPlayerId === target.playerId);
    if (ban) return `${piece.name}'s blade is bound — they cannot basic attack that team this turn.`;
    if (!ruleBreaker && target.kind === "hero" && target.playerId !== piece.playerId && totemGuarding(s, target)) {
      return `${target.name}'s Totem must be destroyed first.`;
    }
  }
  if (cheb(piece.pos, tPos) > effRange(s, piece)) return "Target is out of range.";
  const moji = piece.kind === "hero" && def && def.id === "moji";
  if (!moji && losBlocked(s, piece.pos, tPos, false)) return "No line of sight to the target.";
  // free basic attackers cannot hit the same target twice in one turn
  if (freeBA) {
    const key = action.targetKind === "wall" ? "wall:" + action.targetPos.x + "," + action.targetPos.y : action.targetKind + ":" + (action.targetId || "");
    if (piece.baTargets.includes(key)) return `${piece.name} cannot damage the same target twice in one turn with basic attacks.`;
    piece.baTargets.push(key);
  }
  if (usingExtra) {
    piece.flags.extraBA--;
  } else if (!freeBA) {
    piece.basicAttackUsed = true;
    if (!(summonReady && !summonReady.points)) piece.actionsLeft--;
  }
  // defensive reactions
  if (target && target.kind === "hero") {
    const tDef = defOf(s, target);
    // Senshi's smoke
    const smoke = (s.objects || []).find(
      (o) => o.type === "smoke" && Math.abs(o.x - target.pos.x) <= 1 && Math.abs(o.y - target.pos.y) <= 1
    );
    if (smoke) {
      const r = roll(s);
      if (r >= 4) {
        log(s, `${target.name} vanishes into the smoke (rolled ${r}) — the attack misses!`);
        return null;
      }
      log(s, `${target.name} fails the smoke dodge roll (${r}) — the attack connects!`);
    }
  }
  // damage
  const dmg = baDamageFor(s, piece, target);
  const dmgNote = piece.baDamage.type === "dice" ? " (rolled)" : "";
  // The Inspector's Copycat remembers who was last basic attacked
  if (piece.kind === "hero" && target && target.kind === "hero") {
    const tDef = defOf(s, target);
    if (tDef) piece.flags.lastAttacked = { defId: tDef.id, targetId: target.id, name: target.name };
    if (tDef) armCopycatDodge(piece, def, tDef);
  }
  // Apollo's Slip: his owner chooses whether to try dodging
  if (target && target.kind === "hero") {
    const tDef = defOf(s, target);
    if (tDef && tDef.id === "apollo" && target.tacticalTokens >= tDef.tactical.cooldown && !target.tacticalUsed) {
      s.pendingChoice = {
        type: "options",
        playerId: target.playerId,
        prompt: `${piece.name} basic attacks ${target.name} for ${dmg}. Use Slip and try to dodge (4+ on a die)?`,
        options: [{ key: "accept", label: "Take the hit" }, { key: "dodge", label: "Try to dodge (Slip)" }],
        meta: {
          about: "apolloSlip",
          attackerKind: piece.kind,
          attackerId: piece.id,
          targetId: target.id,
          dmg,
          note: `${piece.name}'s basic attack${dmgNote}`
        }
      };
      log(s, `${target.name} weighs using Slip against ${piece.name}'s attack...`);
      return null;
    }
  }
  // Copycat's Slip: an Inspector who attacked Apollo may dodge this attack
  if (offerCopycatSlip(TK, s, target, { attackerName: piece.name, attackerRef: { kind: piece.kind, id: piece.id }, dmg, note: `${piece.name}'s basic attack${dmgNote}`, sourceType: "basic" })) return null;
  applyDamage(s, t.ref, dmg, "basic", { kind: piece.kind, id: piece.id }, `${piece.name}'s basic attack${dmgNote}`);
  if (UP.hasUpgrade(piece, "double_strike")) piece.flags.baCount = (piece.flags.baCount || 0) + 1;
  UP.afterBasicAttack(TK, s, piece, target, dmg);
  // Ramses grows stronger with every basic attack
  if (isRamses && piece.alive) {
    piece.baDamage.value += 1;
    log(s, `${piece.name}'s basic attack damage grows to ${piece.baDamage.value}!`);
  }
  // Machine Whisperer's drone support
  if (piece.kind === "hero" && def && def.id === "machine_whisperer" && target && isAliveRef(s, t.ref)) {
    const r = roll(s);
    if (r >= 4) {
      const d2 = Math.floor(resolveBA(s, piece) / 2);
      if (d2 > 0) {
        log(s, `The drone attacks too (rolled ${r})!`);
        applyDamage(s, t.ref, d2, "basic", { kind: piece.kind, id: piece.id }, "drone attack");
      }
    }
  }
  return null;
}

// Swift Arrow's basic attack is one volley: pick up to three characters, each
// takes his normal basic attack damage, and the whole volley costs one action.
function swiftVolley(s, action, piece) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  if (piece.actionsLeft < 1) return "No actions left.";
  if (piece.basicAttackUsed) return "This character already used their basic attack this turn.";
  const picked = Array.isArray(action.targets) ? action.targets : [];
  if (!picked.length) return "Pick 1 to 3 characters to shoot.";
  if (picked.length > 3) return "Swift Arrow shoots at most 3 characters with one basic attack.";
  const refs = [];
  const seen = new Set();
  for (const sel of picked) {
    const key = sel.kind + ":" + sel.id;
    if (seen.has(key)) return "Swift Arrow can only shoot each character once per volley.";
    seen.add(key);
    const target = getPiece(s, sel.kind, sel.id);
    if (!target || !target.alive) return "That target is not on the board.";
    if (target.playerId === piece.playerId) return "You cannot shoot your own team.";
    if (target.kind === "hero" && target.underground) return "That target is underground and cannot be attacked.";
    if (hasEffect(target, "invisible")) return `${target.name} is invisible and cannot be hit.`;
    if (hasEffect(target, "baImmune")) return `${target.name} is shielded — basic attacks are blocked right now.`;
    if (cheb(piece.pos, target.pos) > effRange(s, piece)) return `${target.name} is out of range.`;
    if (losBlocked(s, piece.pos, target.pos, false)) return `No line of sight to ${target.name}.`;
    refs.push(target);
  }
  piece.basicAttackUsed = true;
  piece.actionsLeft--;
  const dmgNote = piece.baDamage.type === "dice" ? " (rolled)" : "";
  log(s, `${piece.name} looses a volley at ${refs.map((t) => t.name).join(", ")}!`);
  refs.forEach((target) => {
    const dmg = baDamageFor(s, piece, target);
    applyDamage(s, { kind: target.kind, id: target.id }, dmg, "basic", { kind: "hero", id: piece.id }, `${piece.name}'s basic attack${dmgNote}`);
    UP.afterBasicAttack(TK, s, piece, target, dmg);
  });
  return null;
}

// The Lantern Keeper's basic attack is a sweep: every enemy inside his range is
// hit at once, with no target to pick.
function lanternSweep(s, action, piece) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  if (piece.actionsLeft < 1) return "No actions left.";
  if (piece.basicAttackUsed) return "This character already used their basic attack this turn.";
  const range = effRange(s, piece);
  const victims = allPieces(s).filter(
    (q) =>
      q.playerId !== piece.playerId &&
      q.pos &&
      cheb(piece.pos, q.pos) <= range &&
      !hasEffect(q, "invisible") &&
      !hasEffect(q, "baImmune") &&
      !(q.kind === "hero" && q.underground)
  );
  if (!victims.length) return "No enemy is within the Lantern Keeper's range.";
  piece.basicAttackUsed = true;
  piece.actionsLeft--;
  const dmg = applyBaMult(s, piece, resolveBA(s, piece));
  log(s, `${piece.name}'s Revealing Light sweeps EVERY enemy in range — ${dmg} damage each!`);
  victims.forEach((q) =>
    applyDamage(s, { kind: q.kind, id: q.id }, dmg, "basic", { kind: "hero", id: piece.id }, `${piece.name}'s Revealing Light`)
  );
  return null;
}

function doPunch(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  if (action.pieceKind === "summon") return "Summons cannot punch.";
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  const def = defOf(s, piece);
  if (piece.actionsLeft < 1) return "No actions left.";
  const usingExtra = piece.punchUsed && (piece.flags.extraPunch || 0) > 0;
  if (!usingExtra && piece.punchUsed) return "This character already used their punch this turn.";
  const t = enemyRef(s, action);
  if (t.error) return t.error;
  if (!t.target) return "You must punch a character, not an object or a wall.";
  const target = t.target;
  const possessed = s.turn && s.turn.possession && s.turn.possession.heroId === piece.id;
  if (!possessed && target.playerId === piece.playerId) return "You cannot punch your own team.";
  if (possessed && target.playerId === s.players[s.turn.playerIndex].id) return "A possessed hero cannot attack the possessing team.";
  if (cheb(piece.pos, target.pos) > 1) return "You must be within 1 space to punch (sharing a square is allowed).";
  if (target.kind === "hero" && target.underground) return "That target is underground and cannot be punched.";
  if (hasEffect(target, "invisible")) return `${target.name} is invisible and cannot be hit.`;
  const tDef = target.kind === "hero" ? defOf(s, target) : null;
  if (tDef && tDef.id === "rudy") return "Rudy's stone frame cannot be punched.";
  if (totemGuarding(s, target)) return `${target.name}'s Totem must be destroyed first.`;
  const dmg = def && def.id === "apollo" ? 5 : 3; // Apollo's Iron Fist
  if (usingExtra) piece.flags.extraPunch--;
  else {
    piece.punchUsed = true;
    if (!UP.freePunch(piece)) piece.actionsLeft--;
  }
  log(s, `${piece.name} punches ${target.name}!`);
  applyDamage(s, t.ref, dmg, "punch", { kind: piece.kind, id: piece.id }, `${piece.name}'s punch`);
  // Too Cool for School counts punches as damaging a new enemy too
  UP.afterPunch(TK, s, piece, target);
  // Ian's Shockwave Punch
  if (def && def.id === "ian" && isAliveRef(s, t.ref)) {
    allPieces(s).forEach((q) => {
      if (q.playerId !== piece.playerId && q.id !== target.id && cheb(q.pos, target.pos) <= 2) {
        applyDamage(s, { kind: q.kind, id: q.id }, 2, "punch", { kind: piece.kind, id: piece.id }, "Shockwave Punch");
      }
    });
  }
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
  // the Celestial Shrine: its holder cannot be targeted by enemy abilities at all
  const shrined = action.targetKind === "hero" && action.targetId ? s.heroes[action.targetId] : null;
  if (shrined && shrined.alive && shrined.playerId !== piece.playerId && shrined.flags && shrined.flags.shrineImmune && !UP.ignoresProtection(piece)) {
    return `The Celestial Shrine protects ${shrined.name} from enemy tacticals and ultimates.`;
  }
  // a character immune to negative afflictions cannot be picked as their target
  if (shrined && shrined.alive && shrined.playerId !== piece.playerId && abilityIsAffliction(def.id, kind) && afflictionImmune(shrined) && !UP.ignoresProtection(piece)) return `${shrined.name} is immune to negative afflictions.`;
  if (hasEffect(piece, "abilityLock")) return `${piece.name} cannot use abilities this turn.`;
  if (piece.actionsLeft < 1) return "No actions left.";
  if (kind === "tactical" && piece.tacticalUsed) return "This character already used their tactical this turn.";
  if (kind === "ultimate" && piece.ultimateUsed) return "This character already used their ultimate this turn.";
  const tokens = kind === "tactical" ? piece.tacticalTokens : piece.ultimateTokens;
  const isMaggieUlt = kind === "ultimate" && def.id === "maggie";
  const cost = kind === "tactical" ? ab.cooldown : ultCost(s, piece);
  if (!isMaggieUlt && tokens < cost && !UP.canOvercharge(piece)) return `Not enough tokens: needs ${cost}, has ${tokens}. (Cooldown ${cost}.)`;
  if (isMaggieUlt && tokens < 1) return "Maggie has no ultimate tokens yet.";
  return null;
}

function consumeAbility(s, action, kind) {
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  if (ABILITY_COUNTED !== kind) { ABILITY_COUNTED = kind; noteAbility(s, piece, kind); }
  const possessed = s.turn && s.turn.possession && s.turn.possession.heroId === piece.id;
  if (kind === "tactical") {
    if (!possessed) piece.tacticalTokens = Math.max(0, piece.tacticalTokens - def.tactical.cooldown);
    piece.tacticalUsed = true;
  } else {
    if (!possessed) {
      const cost = ultCost(s, piece);
      const missing = def.ultimate.cap === null ? 0 : Math.max(0, cost - piece.ultimateTokens);
      if (def.ultimate.cap === null) piece.ultimateTokens = 0;
      else piece.ultimateTokens = Math.max(0, piece.ultimateTokens - cost);
      if (missing > 0) UP.payOvercharge(TK, s, piece, missing);
      if (!piece.alive) return;
    }
    piece.ultimateUsed = true;
    UP.onUltimateUsed(TK, s, piece);
  }
  if (!UP.freeAbility(piece, kind)) piece.actionsLeft--;
}

// summons raised by an ability remember where they came from — the Celestial
// Shrine shields its holder from their damage
function tagAbilitySummons(s, before, kind) {
  Object.keys(s.summons).forEach((id) => {
    if (!before.includes(id)) s.summons[id].fromAbility = kind;
  });
}

function runTacticalByDef(s, action, actorPiece, def) {
  const fn = TACTICALS_9[def.id] || NEW_TACTICALS[def.id];
  if (!fn) {
    if (def.tactical && def.tactical.effect) return applyDamageEffectFor(s, action, actorPiece, def, "tactical");
    return "That hero's tactical cannot be copied yet.";
  }
  const before = Object.keys(s.summons);
  const err = fn(TK, s, action, actorPiece, def);
  tagAbilitySummons(s, before, "tactical");
  return err;
}

function doTactical(s, action) {
  const g = guardAbility(s, action, "tactical");
  if (g) return g;
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  ABILITY_CTX = { playerId: piece.playerId, kind: "tactical" };
  const err = withAfflictionIf(abilityIsAffliction(def.id, "tactical") ? def.tactical.name : null, () => runTacticalByDef(s, action, piece, def));
  ABILITY_CTX = null;
  return err;
}

function doUltimate(s, action) {
  const g = guardAbility(s, action, "ultimate");
  if (g) return g;
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  const fn = ULTIMATES_9[def.id] || NEW_ULTIMATES[def.id];
  if (!fn) return applyDamageEffect(s, action, "ultimate");
  const before = Object.keys(s.summons);
  ABILITY_CTX = { playerId: piece.playerId, kind: "ultimate" };
  const err = withAfflictionIf(abilityIsAffliction(def.id, "ultimate") ? def.ultimate.name : null, () => fn(TK, s, action, piece, def));
  ABILITY_CTX = null;
  tagAbilitySummons(s, before, "ultimate");
  return err;
}

// Generic data-driven effect: a pure damage ability (fixed amount, a multiple
// of the user's basic attack, or a dice multiple), optional splash radius.

function applyDamageEffectFor(s, action, piece, def, kind) {
  const ab = kind === "tactical" ? def.tactical : def.ultimate;
  const eff = ab && ab.effect;
  if (!eff || eff.type !== "damage") {
    return `This hero's ${kind} is not implemented.`;
  }
  const t = validateTargetEnemy(s, piece, action, eff.range, kind);
  if (t.error) return t.error;
  consumeAbility(s, action, kind);
  let dmg;
  if (eff.amount != null) dmg = eff.amount;
  else if (eff.baMult) dmg = resolveBA(s, piece) * eff.baMult;
  else if (eff.diceMult) dmg = eff.diceMult * roll(s);
  else return "This ability is misconfigured.";
  const ref = { kind: piece.kind, id: piece.id };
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

function applyDamageEffect(s, action, kind) {
  const piece = getPiece(s, "hero", action.pieceId);
  const def = defOf(s, piece);
  return applyDamageEffectFor(s, action, piece, def, kind);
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

function doExtra(s, action) {
  const gTurn = guardPlayingTurn(s, action);
  if (gTurn) return gTurn;
  const gOwn = guardOwnPiece(s, action);
  if (gOwn) return gOwn;
  const piece = getPiece(s, action.pieceKind, action.pieceId);
  const fn = EXTRA_ACTIONS[action.key];
  if (!fn) return "Unknown extra action.";
  return fn(TK, s, action, piece);
}

function doEndTurn(s, action) {
  if (s.phase !== "playing") return "The game is not in the playing phase.";
  const player = s.players[s.turn.playerIndex];
  if (action.playerId !== player.id) return "It is not your turn.";
  if (s.turn.step === "draw") log(s, `${player.name} ends their turn without drawing cards.`);
  // the Quartermaster's arrangement ends with the turn
  UP.revertQuartermaster(TK, s, player.id);
  // possession ends with the turn
  if (s.turn.possession) s.turn.possession = null;
  // damage trackers reset at the END of your turn so retaliation-style
  // abilities can see everything dealt since your last turn
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.playerId === player.id) h.dmgFrom = {};
  });
  UP.endOfTurn(TK, s, player);
  // Crazy Eyes' Frenzy ends if he finishes his turn far from every enemy
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive || h.playerId !== player.id || h.defId !== "crazy_eyes" || !h.flags.frenzy) return;
    const enemyNear = allPieces(s).some((p) => p.playerId !== h.playerId && cheb(p.pos, h.pos) <= 10);
    if (!enemyNear) {
      h.flags.frenzy = false;
      h.effects = (h.effects || []).filter((e) => !e.fromFrenzy);
      log(s, `${h.name} ends his turn more than 10 spaces from every enemy — his Frenzy subsides.`);
    }
  });
  // Cursed Ground duration ticks down for the cursed side
  Object.values(s.heroes).concat(Object.values(s.summons)).forEach((p) => {
    if (!p.alive || p.playerId !== player.id) return;
    const curse = (p.effects || []).find((e) => e.kind === "cursedGround");
    if (curse) {
      curse.turns--;
      if (curse.turns <= 0) p.effects = (p.effects || []).filter((e) => e !== curse);
    }
    // effects lasting a set number of the carrier's own turns (Flashbang)
    (p.effects || []).forEach((e) => { if (e.ownTurnsLeft != null) e.ownTurnsLeft--; });
    p.effects = (p.effects || []).filter((e) => e.ownTurnsLeft == null || e.ownTurnsLeft > 0);
  });
  // Olaf's Rest Cycle
  const olaf = Object.values(s.heroes).find((h) => h.alive && h.playerId === player.id && h.defId === "olaf");
  if (olaf && !olaf.flags.actedThisTurn && !olaf.flags.sleeping && !hasEffect(olaf, "stun")) {
    const def = defOf(s, olaf);
    if (olaf.tacticalTokens < def.tactical.cooldown) {
      olaf.tacticalTokens++;
      log(s, `${olaf.name} rested this turn — +1 tactical token.`);
    } else if (def.ultimate.cap !== null && olaf.ultimateTokens < def.ultimate.cooldown) {
      olaf.ultimateTokens++;
      log(s, `${olaf.name} rested this turn — +1 ultimate token.`);
    } else {
      log(s, `${olaf.name} rests peacefully.`);
    }
  }
  // Grigri underground roll
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.playerId === player.id && h.defId === "grigri" && h.underground) {
      const r = roll(s);
      if (r >= 5) {
        log(s, `${h.name} rolls a ${r} — she stays underground until her next turn and cannot be damaged.`);
      } else {
        h.underground = false;
        if (buildingAt(s, h.pos.x, h.pos.y) || wallRecordAt(s, h.pos.x, h.pos.y)) {
          // she is squeezed out to the nearest unoccupied square
          const spot = randomFreeNear(s, h.pos, 10, true);
          if (spot) {
            h.pos = { x: spot.x, y: spot.y };
            log(s, `${h.name} rolls a ${r} — she surfaces under a building and is squeezed out to (${spot.x}, ${spot.y}).`);
            onEnterSquare(s, h);
          } else {
            h.underground = true;
            log(s, `${h.name} rolls a ${r} — there is no free square to surface at, so she stays underground.`);
          }
        } else {
          log(s, `${h.name} rolls a ${r} — she surfaces.`);
        }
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
  // placed objects burn too: Oakley's flowers and Hex's totem take ZOE damage
  (s.objects || []).forEach((o) => {
    if (o.hp == null || o.x == null || o.y == null || o.playerId !== player.id) return;
    if (!isZoeSquare(s, o.x, o.y)) {
      o.zoeStreak = 0;
      return;
    }
    const dmg = 5 * Math.pow(2, o.zoeStreak || 0);
    o.hp -= dmg;
    if (o.hp <= 0) {
      s.objects = s.objects.filter((q) => q.id !== o.id);
      log(s, `The ${o.type} at (${o.x}, ${o.y}) is destroyed by the Zone of Extinction!`);
    } else {
      o.zoeStreak = (o.zoeStreak || 0) + 1;
      log(s, `The ${o.type} at (${o.x}, ${o.y}) takes ${dmg} damage from the Zone of Extinction (${o.hp}hp left).`);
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

// ---------------------------------------------------------------- toolkit (shared with the ability modules)

const TK = {
  log,
  roll,
  cheb,
  inBounds,
  zoneAt,
  ultCost: (s, piece) => ultCost(s, piece),
  isZoeSquare,
  buildingAt,
  wallRecordAt,
  coalsAt,
  pieceAt,
  allPieces,
  getPiece,
  defOf,
  isAliveRef,
  applyDamage,
  coalBurn,
  heal,
  pushPiece,
  pullToward,
  onEnter: onEnterSquare,
  teleportTo,
  consumeAbility,
  validateTargetEnemy,
  validateTargetAlly,
  validateTargetAny,
  summonUnit,
  addEffect,
  randomFreeNear,
  randomFreeInZone,
  randomSquaresInZone,
  drawFromDeck: drawCardFromDeck,
  killPiece,
  respawn,
  setOptions: (s, choice) => { s.pendingChoice = choice; },
  runTactical: runTacticalByDef,
  afflictionImmune,
  afflictionShielded: (s, piece, label) => afflictionShielded(s, piece, label, log),
  resolveCard: (s2, id, ctx) => resolveCard(s2, id, ctx),
  applyEventCard: (s2, id, ctx) => applyEventCard(s2, id, ctx),
  baValue,
  applyZoeEvent: (s2, id, ctx) => applyZoeEvent(TK, s2, id, ctx),
  resolveBA,
  effMovement,
  effRange,
  losBlocked,
  cloneState: clone,
  nextTurnPlayerId,
  BOARD_W,
  BOARD_H
};

// ---------------------------------------------------------------- dispatch

const PENDING_ALLOWED = { chooseDrawnCard: doChooseDrawnCard, chooseOption: doChooseOption };

function afterActionSuccess(s, action) {
  const actor = action.pieceKind === "hero" && action.pieceId ? s.heroes[action.pieceId] : null;
  if (actor && actor.alive) {
    actor.flags.actedThisTurn = true;
    if (actor.flags.lastStand > 0 && POSSESSION_TYPES.includes(action.type)) {
      actor.flags.lastStand--;
      if (actor.flags.lastStand <= 0) {
        log(s, `${actor.name}'s Last Stand ends — he leaves the board.`);
        killPiece(s, { kind: "hero", id: actor.id }, null, "card");
      }
    }
  }
  if (s.turn && s.turn.possession && action.pieceId === s.turn.possession.heroId && POSSESSION_TYPES.includes(action.type)) {
    s.turn.possession.actionsLeft--;
    if (s.turn.possession.actionsLeft <= 0) {
      log(s, "The possession ends.");
      s.turn.possession = null;
    }
  }
  // a hero can never bank more ultimate tokens than their ultimate costs
  Object.values(s.heroes).forEach((h) => {
    const d = h.alive ? defOf(s, h) : null;
    if (d && d.ultimate.cap !== null) h.ultimateTokens = Math.min(h.ultimateTokens, d.ultimate.cooldown);
  });
}

export function applyAction(state, action) {
  const s = clone(state);
  ACTOR_ID = action && action.pieceKind === "hero" && action.pieceId ? action.pieceId : null;
  ABILITY_COUNTED = null;
  try {
    if (!action || !action.type) return { ok: false, error: "No action given.", state };
    // cards held behind an earlier choice resolve as soon as the table is clear
    if (!s.pendingChoice && (s.cardQueue || []).length) {
      const nextCard = s.cardQueue.shift();
      resolveCard(s, nextCard, s.turn ? s.players[s.turn.playerIndex].name : "The deck");
      if (s.pendingChoice) return { ok: true, state: s };
    }
    // games saved while the draw step still existed draw their cards and carry on
    if (!s.pendingChoice && s.phase === "playing" && s.turn && s.turn.step === "draw") {
      drawTurnCards(s);
      s.turn.step = "actions";
      if (s.pendingChoice) return { ok: true, state: s };
    }
    if (s.pendingChoice && !PENDING_ALLOWED[action.type]) {
      return { ok: false, error: "A choice must be resolved first.", state };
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
      case "extra":
        err = doExtra(s, action);
        break;
      case "endTurn":
        err = doEndTurn(s, action);
        break;
      case "chooseDrawnCard":
        err = doChooseDrawnCard(s, action);
        break;
      case "chooseOption":
        err = doChooseOption(s, action);
        break;
      case "resolvePos":
        err = doResolvePos(s, action);
        break;
      case "useItem":
        err = UP.consumeItem(TK, s, action);
        break;
      default: {
        const po = playoffAction(TK, s, action);
        err = po === undefined ? "Unknown action type: " + action.type : po;
      }
    }
    if (err) return { ok: false, error: err, state };
    afterActionSuccess(s, action);
    // cards held behind an answered prompt are drawn straight away, so a turn's
    // drawn cards arrive one after another instead of waiting on another action
    let qguard = 0;
    while (!s.pendingChoice && (s.cardQueue || []).length && qguard++ < 20) {
      resolveCard(s, s.cardQueue.shift(), s.turn ? s.players[s.turn.playerIndex].name : "The deck");
    }
    return { ok: true, state: s };
  } catch (e) {
    return { ok: false, error: (e && e.message) || String(e), state };
  }
}