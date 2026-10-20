// Skleggle — client helpers. The server engine is authoritative; these
// lightweight copies of the geometry rules only drive highlights and
// suggestions. Every action is re-validated server-side.

import { base44 } from "@/api/base44Client";

export const BOARD_W = 24;
export const BOARD_H = 16;
export const CELL = 38;

const ZONE_LAYOUT = [[1, 6, 3], [4, 5, 2]];
export const ZONE_COLORS = { 1: "#D32F2F", 6: "#2E7D32", 3: "#0288D1", 4: "#1565C0", 5: "#7B1FA2", 2: "#F9A825" };

export const TEAM_COLORS = [
  { name: "Red", hex: "#DC2626" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Green", hex: "#16A34A" },
  { name: "Yellow", hex: "#EAB308" },
  { name: "Purple", hex: "#7C3AED" },
  { name: "Orange", hex: "#EA580C" },
  { name: "Cyan", hex: "#0891B2" },
  { name: "Pink", hex: "#DB2777" }
];

export const k = (x, y) => x + "," + y;
export const zoneAt = (x, y) => ZONE_LAYOUT[Math.floor(y / 8)][Math.floor(x / 8)];
export const inB = (x, y) => x >= 0 && x < BOARD_W && y >= 0 && y < BOARD_H;
export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export async function skCreateGame(config) {
  const r = await base44.functions.invoke("skleggleAction", { type: "createGame", config });
  return r.data;
}
export async function skGetState(gameId) {
  const r = await base44.functions.invoke("skleggleAction", { type: "getState", gameId });
  return r.data;
}
export async function skDoAction(gameId, action) {
  const r = await base44.functions.invoke("skleggleAction", { type: "action", gameId, action });
  return r.data;
}

export function allPieces(state) {
  const arr = [];
  Object.values(state.heroes).forEach((h) => {
    if (h.alive && h.pos) arr.push({ ...h, kind: "hero" });
  });
  Object.values(state.summons).forEach((m) => {
    if (m.alive && m.pos) arr.push({ ...m, kind: "summon" });
  });
  return arr;
}

export function pieceAt(state, x, y) {
  return allPieces(state).find((p) => p.pos.x === x && p.pos.y === y) || null;
}

export function piecesAt(state, x, y) {
  return allPieces(state).filter((p) => p.pos.x === x && p.pos.y === y);
}

export function getPiece(state, ref) {
  if (!ref) return null;
  const src = ref.kind === "summon" ? state.summons : state.heroes;
  const p = src[ref.id];
  return p ? { ...p, kind: ref.kind } : null;
}

export function heroDef(state, piece) {
  if (piece.kind === "summon") return null;
  return state.catalog.heroes.find((d) => d.id === piece.defId);
}

export function effMovement(state, piece) {
  if (piece.kind === "summon") return piece.movement;
  let m = piece.movement;
  const valk = Object.values(state.heroes).find(
    (h) => h.alive && h.defId === "valkyrie" && h.playerId === piece.playerId && h.id !== piece.id
  );
  if (valk) m += 1;
  return Math.max(1, m);
}

export function buildingAt(state, x, y) {
  return (state.buildings || []).some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

export function wallAt(state, x, y) {
  return (state.objects || []).find((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y)) || null;
}

export function coalsAt(state, x, y) {
  return (
    (state.objects || []).find((o) => o.type === "coals" && x >= o.x && x < o.x + 5 && y >= o.y && y < o.y + 5) || null
  );
}

export function losBlocked(state, from, to, ignoreTerrain) {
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
    if (!ignoreTerrain && (buildingAt(state, x0, y0) || wallAt(state, x0, y0))) return true;
  }
  return false;
}

// BFS of legal single-step movement (orthogonal, passes through characters,
// blocked by buildings/walls unless underground).
export function reachable(state, piece, underground) {
  // a move action costs 1 action point and covers up to the character's movement
  const budget = piece.actionsLeft >= 1 ? effMovement(state, piece) : 0;
  const startKey = k(piece.pos.x, piece.pos.y);
  const map = { [startKey]: { x: piece.pos.x, y: piece.pos.y, parentKey: null } };
  if (budget < 1) return { budget: 0, map };
  const dist = { [startKey]: 0 };
  const queue = [{ x: piece.pos.x, y: piece.pos.y }];
  while (queue.length) {
    const cur = queue.shift();
    const d = dist[k(cur.x, cur.y)];
    if (d >= budget) continue;
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const nk = k(nx, ny);
      if (dist[nk] !== undefined) return;
      if (!inB(nx, ny)) return;
      if (!underground && (buildingAt(state, nx, ny) || wallAt(state, nx, ny))) return;
      dist[nk] = d + 1;
      map[nk] = { x: nx, y: ny, parentKey: k(cur.x, cur.y) };
      queue.push({ x: nx, y: ny });
    });
  }
  delete map[startKey];
  return { budget, map };
}

export function buildPath(map, destKey) {
  const path = [];
  let cur = map[destKey];
  while (cur && cur.parentKey) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = map[cur.parentKey];
  }
  return path;
}

export function attackTargets(state, piece) {
  const def = heroDef(state, piece);
  const moji = def && def.id === "moji";
  const out = [];
  allPieces(state).forEach((t) => {
    if (t.playerId === piece.playerId) return;
    if (t.kind === "hero" && t.underground) return;
    if (cheb(piece.pos, t.pos) > piece.range) return;
    if (!moji && losBlocked(state, piece.pos, t.pos, false)) return;
    out.push(t);
  });
  const wallKeys = [];
  (state.objects || []).forEach((o) => {
    if (o.type !== "wall") return;
    const center = o.squares[0];
    if (cheb(piece.pos, center) <= piece.range && (!moji ? !losBlocked(state, piece.pos, center, false) : true)) {
      o.squares.forEach((q) => wallKeys.push(q));
    }
  });
  return { targets: out, wallKeys };
}

export function punchTargets(state, piece) {
  return allPieces(state).filter(
    (t) => t.playerId !== piece.playerId && cheb(piece.pos, t.pos) <= 1 && !(t.kind === "hero" && t.underground)
  );
}

export function initials(name) {
  const words = name.split(" ").filter(Boolean);
  if (words.length >= 2) return words.map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

export function baLabel(piece) {
  const b = piece.baDamage;
  if (!b) return "—";
  if (b.type === "dice") return b.count > 1 ? `${b.count} dice${b.mult && b.mult > 1 ? " x" + b.mult : ""}` : `dice x${b.mult || 1}`;
  return String(b.value + ((piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0)));
}