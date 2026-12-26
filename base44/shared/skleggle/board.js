// Skleggle — board geometry and state queries shared by the rules engine and
// its ability modules. Everything here is a pure read (or read-only lookup) on
// the game state.

export const BOARD_W = 24;
export const BOARD_H = 16;

export function cheb(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
}

export function inBounds(x, y) {
  return x >= 0 && x < BOARD_W && y >= 0 && y < BOARD_H;
}

export function buildingAt(s, x, y) {
  return (s.buildings || []).some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

export function wallRecordAt(s, x, y) {
  return (s.objects || []).find((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y)) || null;
}

export function coalsAt(s, x, y) {
  return (
    (s.objects || []).find(
      (o) => o.type === "coals" && x >= o.x && x < o.x + (o.w || 5) && y >= o.y && y < o.y + (o.h || 5)
    ) || null
  );
}

export function getPiece(s, kind, id) {
  if (kind === "hero") return s.heroes[id] || null;
  if (kind === "summon") return s.summons[id] || null;
  return null;
}

export function allPieces(s) {
  const arr = [];
  for (const h of Object.values(s.heroes)) if (h.alive && h.pos) arr.push(h);
  for (const m of Object.values(s.summons)) if (m.alive && m.pos) arr.push(m);
  return arr;
}

export function pieceAt(s, x, y) {
  return allPieces(s).find((p) => p.pos.x === x && p.pos.y === y) || null;
}

export function hasEffect(p, kind) {
  return (p.effects || []).some((e) => e.kind === kind);
}

// the totem shielding a hero from basic attacks: Hex's totem covers his whole
// team, a totem placed through Copycat covers only the hero who placed it
// the totem shielding a hero from basic attacks covers only the hero who placed it
export function totemGuarding(s, target) {
  if (!target || target.kind !== "hero") return null;
  return (s.objects || []).find((o) => o.type === "totem" && o.ownerId === target.id) || null;
}

// every fractional result rounds to the nearest whole number, .5 going up
export function half(n) {
  return Math.round(n / 2);
}

// a diagonal step squeezes through the corner shared by the two squares beside
// it: when both of those squares are buildings, the gap is closed
export function cornerGap(s, px, py, nx, ny) {
  const dx = nx - px;
  const dy = ny - py;
  if (!dx || !dy || Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return false;
  // buildings AND Grigri's walls meeting diagonally at the corner close the gap
  const blocked = (x, y) => buildingAt(s, x, y) || !!wallRecordAt(s, x, y);
  return blocked(px + dx, py) && blocked(px, py + dy);
}

export function losBlocked(s, from, to, ignoreTerrain) {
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
    const px = x0;
    const py = y0;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    // a diagonal step squeezes through the corner shared by the two squares
    // either side of it: two buildings meeting at that corner close the gap
    if (!ignoreTerrain && cornerGap(s, px, py, x0, y0)) return true;
    if (x0 === x1 && y0 === y1) break;
    if (!ignoreTerrain && (buildingAt(s, x0, y0) || wallRecordAt(s, x0, y0))) return true;
  }
  return false;
}