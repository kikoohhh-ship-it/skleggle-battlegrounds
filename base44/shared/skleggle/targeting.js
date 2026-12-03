// Skleggle Battlegrounds — target validation shared by the rules engine and the
// ability modules. Pure helpers over the board geometry.

import { cheb, getPiece, wallRecordAt, hasEffect, losBlocked } from "./board.js";

export function enemyRef(s, action) {
  if (action.targetKind === "wall") {
    const wall = wallRecordAt(s, action.targetPos.x, action.targetPos.y);
    if (!wall) return { error: "No wall there." };
    return { ref: { kind: "wall", id: wall.id } };
  }
  if (action.targetKind === "object") {
    const o = (s.objects || []).find((q) => q.id === action.targetId && ["totem", "lantern", "flower"].includes(q.type));
    if (!o) return { error: "That object is gone." };
    return { ref: { kind: "object", id: o.id }, object: o, objPos: { x: o.x, y: o.y } };
  }
  const target = getPiece(s, action.targetKind, action.targetId);
  if (!target || !target.alive) return { error: "That target is not on the board." };
  return { ref: { kind: action.targetKind, id: action.targetId }, target };
}

export function validateTargetEnemy(s, piece, action, maxRange, kind, ignoreLos) {
  const t = enemyRef(s, action);
  if (t.error) return t;
  if (!t.target) return { error: "You must target a character, not a wall." };
  const poss = s.turn && s.turn.possession && s.turn.possession.heroId === piece.id;
  if (!poss && t.target.playerId === piece.playerId) return { error: "You cannot target your own team." };
  if (poss && t.target.playerId === s.players[s.turn.playerIndex].id) return { error: "A possessed hero cannot attack the possessing team." };
  if (t.target.kind === "hero" && t.target.underground) return { error: "That target is underground." };
  if (t.target.kind === "hero" && hasEffect(t.target, "invisible")) return { error: "That target is invisible and cannot be hit." };
  if (cheb(piece.pos, t.target.pos) > maxRange) return { error: `Target is out of range (${maxRange}R).` };
  const moji = piece.kind === "hero" && piece.defId === "moji";
  if (!moji && !ignoreLos && losBlocked(s, piece.pos, t.target.pos, false)) return { error: "No line of sight to the target." };
  return t;
}

export function validateTargetAlly(s, piece, action, maxRange, includeSelf) {
  const target = getPiece(s, action.targetKind, action.targetId);
  if (!target || !target.alive) return { error: "That ally is not on the board." };
  if (target.kind !== "hero") return { error: "You must target a hero." };
  if (target.playerId !== piece.playerId) return { error: "That hero is not on your team." };
  if (!includeSelf && target.id === piece.id) return { error: "You cannot target yourself." };
  if (cheb(piece.pos, target.pos) > maxRange) return { error: "That ally is out of range." };
  return { ref: { kind: "hero", id: target.id }, target };
}

export function validateTargetAny(s, piece, action, maxRange) {
  const target = getPiece(s, action.targetKind, action.targetId);
  if (!target || !target.alive) return { error: "That target is not on the board." };
  const poss = s.turn && s.turn.possession && s.turn.possession.heroId === piece.id;
  if (poss && target.playerId === s.players[s.turn.playerIndex].id) {
    return { error: "A possessed hero cannot use abilities on the possessing team." };
  }
  if (target.kind === "hero" && target.underground && target.id !== piece.id) return { error: "That target is underground." };
  if (cheb(piece.pos, target.pos) > maxRange) return { error: "Target is out of range." };
  return { ref: { kind: target.kind, id: target.id }, target };
}