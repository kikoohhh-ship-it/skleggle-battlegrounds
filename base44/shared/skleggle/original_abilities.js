// Skleggle — abilities for the original nine heroes. Handlers receive
// (tk, s, action, piece, def) with the engine toolkit and return an error
// string or null, exactly like the 2026-roster abilities module.

import { equipPrompt } from "./upgrades.js";

// where a 5-square push would leave someone (used for Monk Clazo's preview)
function pushDest(tk, s, target, dx, dy) {
  let cur = { x: target.pos.x, y: target.pos.y };
  for (let i = 0; i < 5; i++) {
    const nx = cur.x + dx;
    const ny = cur.y + dy;
    if (!tk.inBounds(nx, ny)) return { off: true, pos: cur };
    if (tk.buildingAt(s, nx, ny) || tk.wallRecordAt(s, nx, ny)) return { blocked: true, pos: cur };
    cur = { x: nx, y: ny };
  }
  return { pos: cur };
}

export const TACTICALS_9 = {
  upgrade_master: (tk, s, action, piece) => {
    const drawn = [];
    for (let i = 0; i < 3; i++) {
      const c = tk.drawFromDeck(s);
      if (!c) break;
      drawn.push(c);
    }
    if (!drawn.length) return "The deck is empty.";
    tk.consumeAbility(s, action, "tactical");
    s.pendingChoice = { type: "umDraw", playerId: action.playerId, heroId: piece.id, cards: drawn };
    tk.log(s, `${piece.name} uses Gambler's Fortune and draws ${drawn.length} card(s) — choosing what to activate.`);
    return null;
  },
  // Deep Breath now previews where the enemy lands and asks before firing.
  monk_clazo: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 8, "tactical");
    if (t.error) return t.error;
    const dx = Math.sign(t.target.pos.x - piece.pos.x) || 1;
    const dy = Math.sign(t.target.pos.y - piece.pos.y);
    const pred = pushDest(tk, s, t.target, dx, dy);
    const where = pred.off
      ? "clean off the board (they respawn and take −5)"
      : pred.blocked
        ? `into the obstacle at (${pred.pos.x}, ${pred.pos.y}) and stop there`
        : `to (${pred.pos.x}, ${pred.pos.y})`;
    s.pendingChoice = {
      type: "options",
      playerId: piece.playerId,
      prompt: `Deep Breath: ${t.target.name} takes 3 damage and is pushed ${where}. Activate it?`,
      options: [
        { key: "confirm", label: "Activate Deep Breath" },
        { key: "cancel", label: "Cancel — keep the tokens" }
      ],
      meta: {
        about: "clazoPush",
        heroId: piece.id,
        targetId: t.target.id,
        dx,
        dy,
        dest: pred.off ? null : pred.pos,
        off: !!pred.off,
        blocked: !!pred.blocked
      }
    };
    return null;
  },
  shank: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} fires a Poison Dart at ${t.target.name}!`);
    tk.applyDamage(s, t.ref, 4, "tactical", { kind: "hero", id: piece.id }, "Poison Dart");
    if (tk.isAliveRef(s, t.ref)) {
      const r = tk.roll(s);
      tk.log(s, `Poison roll: ${r}${r >= 4 ? " — the poison spreads!" : " — the poison fades."}`);
      if (r >= 4) tk.applyDamage(s, t.ref, 3, "tactical", { kind: "hero", id: piece.id }, "lingering poison");
    }
    return null;
  },
  ramses: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "tactical");
    piece.baDamage.value += 2;
    tk.log(s, `${piece.name} uses Bucking Bronco — basic attack damage is now ${piece.baDamage.value}!`);
    return null;
  },
  valkyrie: (tk, s, action, piece) => {
    if (!action.pos || !tk.inBounds(action.pos.x, action.pos.y)) return "Choose a valid landing square.";
    if (tk.buildingAt(s, action.pos.x, action.pos.y)) return "You cannot land on a building.";
    tk.consumeAbility(s, action, "tactical");
    const from = { x: piece.pos.x, y: piece.pos.y };
    tk.teleportTo(s, piece, action.pos);
    tk.log(s, `${piece.name} uses Aerial Ascension and flies from (${from.x}, ${from.y}) to (${piece.pos.x}, ${piece.pos.y}).`);
    return null;
  },
  maggie: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "tactical");
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId === piece.playerId) {
        tk.addEffect(s, h, { kind: "ba", value: 3, untilOwnTurnStartOf: piece.playerId });
      }
    });
    tk.log(s, `${piece.name} uses Titanium Blitz — her whole team does +3 basic attack damage this turn.`);
    return null;
  },
  fernando: (tk, s, action, piece) => {
    // the four clicked corners draw the bed of coals out — any rectangle up to
    // 5x5, as long as every corner is near Fernando
    const picked = (Array.isArray(action.corners) ? action.corners : []).filter(
      (q) => q && Number.isFinite(q.x) && Number.isFinite(q.y)
    );
    let x0;
    let y0;
    let w;
    let h;
    if (picked.length === 4) {
      if (picked.some((q) => !tk.inBounds(q.x, q.y))) return "Every corner must be on the board.";
      if (picked.some((q) => tk.cheb(q, piece.pos) > 5)) return "Every corner must be within 5 squares of Fernando.";
      const xs = picked.map((q) => q.x);
      const ys = picked.map((q) => q.y);
      x0 = Math.min(...xs);
      y0 = Math.min(...ys);
      w = Math.max(...xs) - x0 + 1;
      h = Math.max(...ys) - y0 + 1;
      if (w > 5 || h > 5) return "The coals cover at most 5x5 squares — pick closer corners.";
    } else if (action.pos) {
      // a single click still drops the full 5x5 bed there
      const c = action.pos;
      if (tk.cheb(c, piece.pos) > 3) return "The coals must be placed around Fernando (within 3 squares).";
      x0 = Math.max(0, Math.min(tk.BOARD_W - 5, c.x - 2));
      y0 = Math.max(0, Math.min(tk.BOARD_H - 5, c.y - 2));
      w = 5;
      h = 5;
    } else {
      return "Pick the four corners of the coals.";
    }
    tk.consumeAbility(s, action, "tactical");
    s.objects = s.objects.filter((o) => !(o.type === "coals" && o.playerId === piece.playerId));
    s.objects.push({ id: "o" + s.nextId++, type: "coals", playerId: piece.playerId, ownerId: piece.id, x: x0, y: y0, w, h, size: Math.max(w, h) });
    tk.log(s, `${piece.name} draws out a ${w}x${h} bed of hot coals over (${x0},${y0}) to (${x0 + w - 1},${y0 + h - 1})!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && p.pos.x >= x0 && p.pos.x < x0 + w && p.pos.y >= y0 && p.pos.y < y0 + h) {
        tk.coalBurn(s, p, "caught in the new coals");
      }
    });
    return null;
  },
  moji: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 12, "tactical");
    if (t.error) return t.error;
    tk.consumeAbility(s, action, "tactical");
    tk.log(s, `${piece.name} uses Long Shot on ${t.target.name}!`);
    tk.applyDamage(s, t.ref, 12, "tactical", { kind: "hero", id: piece.id }, "Long Shot");
    return null;
  },
  grigri: (tk, s, action, piece) => {
    const picked = action.squares || (action.pos ? [action.pos] : []);
    const squares = [];
    picked.slice(0, 3).forEach((q) => {
      if (!squares.some((r) => r.x === q.x && r.y === q.y)) squares.push({ x: q.x, y: q.y });
    });
    if (!squares.length) return "Pick 1-3 connecting wall squares.";
    if (squares.some((q) => !tk.inBounds(q.x, q.y))) return "The wall must fit on the board.";
    if (squares.some((q) => tk.buildingAt(s, q.x, q.y))) return "The wall cannot overlap a building.";
    if (squares.some((q) => tk.pieceAt(s, q.x, q.y))) return "The wall cannot overlap a character.";
    if (squares.some((q) => tk.wallRecordAt(s, q.x, q.y))) return "The wall cannot overlap another wall.";
    if (squares.some((q) => tk.cheb(q, piece.pos) > 10)) return "The wall must be placed within 10 spaces.";
    // the new pieces only have to connect to each other — a wall raised later
    // does not need to touch an older one
    const touching = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) === 1;
    const linked = [squares[0]];
    let grew = true;
    while (grew) {
      grew = false;
      squares.forEach((q) => {
        if (linked.includes(q)) return;
        if (linked.some((r) => touching(q, r))) {
          linked.push(q);
          grew = true;
        }
      });
    }
    if (linked.length !== squares.length) return "The wall pieces must connect to each other.";
    const walls = s.objects.filter((o) => o.type === "wall" && o.playerId === piece.playerId);
    if (walls.length >= 3) s.objects = s.objects.filter((o) => o.id !== walls[0].id);
    tk.consumeAbility(s, action, "tactical");
    s.objects.push({ id: "o" + s.nextId++, type: "wall", playerId: piece.playerId, ownerId: piece.id, squares, hp: 10 * squares.length });
    tk.log(s, `${piece.name} raises a stone wall covering ${squares.map((q) => `(${q.x},${q.y})`).join(", ")} — ${10 * squares.length} HP total.`);
    return null;
  }
};

export const ULTIMATES_9 = {
  upgrade_master: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    const idx = s.deck.map((c, i) => [c, i]).reverse().find(([c]) => {
      const card = s.catalog.cards[c];
      return card && card.type === "upgrade" && card.starred;
    });
    if (!idx) {
      tk.log(s, `${piece.name} reaches for a starred upgrade — the deck has none left.`);
      return null;
    }
    const [cardId, at] = idx;
    s.deck.splice(at, 1);
    tk.log(s, `${piece.name}'s Gift from the Stars draws the starred upgrade "${s.catalog.cards[cardId].name}".`);
    // the usual equip question, so slots and the discard pile work as normal
    equipPrompt(tk, s, piece.playerId, cardId);
    return null;
  },
  monk_clazo: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} unleashes BAD KARMA! All enemy heroes take damage equal to their own basic attack.`);
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId !== piece.playerId) {
        const dmg = tk.resolveBA(s, h);
        tk.applyDamage(s, { kind: "hero", id: h.id }, dmg, "ultimate", { kind: "hero", id: piece.id }, "Bad Karma");
      }
    });
    return null;
  },
  shank: (tk, s, action, piece) => {
    const ally = tk.getPiece(s, "hero", action.allyId);
    if (!ally || !ally.alive || ally.playerId !== piece.playerId) return "Choose one of your own heroes to swap.";
    // Life Exchange needs no line of sight
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate", true);
    if (t.error) return t.error;
    if (!t.target || t.target.kind !== "hero") return "You must target an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    const a = ally.hp;
    // Hex's team shares one pool: what is swapped is the pool's share per living
    // character (pool ÷ characters alive), and the pool then gives that share up
    // and takes the ally's health in its place
    const hex = Object.values(s.heroes).find((h) => h.alive && h.playerId === t.target.playerId && h.defId === "hex");
    if (hex) {
      const living = Object.values(s.heroes).filter((h) => h.alive && h.playerId === t.target.playerId).length;
      const share = Math.floor(hex.hp / Math.max(1, living));
      const before = hex.hp;
      ally.hp = Math.min(ally.maxHp, share);
      hex.hp = Math.min(hex.maxHp, before - share + a);
      tk.log(
        s,
        `${piece.name} uses LIFE EXCHANGE — ${ally.name}'s ${a}hp is traded for ${t.target.name}'s team share of ${share}hp (${before}hp ÷ ${living} alive). The shared pool is now ${Math.max(0, hex.hp)}hp.`
      );
      if (ally.hp <= 0) tk.killPiece(s, { kind: "hero", id: ally.id }, { kind: "hero", id: piece.id }, "ultimate");
      if (hex.hp <= 0) tk.killPiece(s, { kind: "hero", id: hex.id }, { kind: "hero", id: piece.id }, "ultimate");
      return null;
    }
    const b = t.target.hp;
    // neither side of the exchange may be pushed above their own maximum
    ally.hp = Math.min(ally.maxHp, b);
    t.target.hp = Math.min(t.target.maxHp, a);
    tk.log(s, `${piece.name} uses LIFE EXCHANGE — ${ally.name} and ${t.target.name} swap health (${a}hp ⇄ ${b}hp)!`);
    if (ally.hp <= 0) tk.killPiece(s, { kind: "hero", id: ally.id }, { kind: "hero", id: piece.id }, "ultimate");
    if (t.target.hp <= 0) tk.killPiece(s, { kind: "hero", id: t.target.id }, { kind: "hero", id: piece.id }, "ultimate");
    return null;
  },
  ramses: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    piece.movement += 1;
    tk.log(s, `${piece.name} uses RAMping Up — movement permanently increased to ${piece.movement}!`);
    return null;
  },
  valkyrie: (tk, s, action, piece) => {
    if (!action.pos || !tk.inBounds(action.pos.x, action.pos.y)) return "Choose a valid landing square.";
    if (tk.buildingAt(s, action.pos.x, action.pos.y)) return "You cannot land on a building.";
    const from = { x: piece.pos.x, y: piece.pos.y };
    const riders = Object.values(s.heroes).filter(
      (h) => h.alive && h.id !== piece.id && tk.cheb(h.pos, from) <= 3
    );
    tk.consumeAbility(s, action, "ultimate");
    tk.teleportTo(s, piece, action.pos);
    tk.log(s, `${piece.name} uses AIR TAXI — she flies to (${piece.pos.x}, ${piece.pos.y})${riders.length ? ` taking ${riders.length} hero(es) within 3 spaces along — teammates AND enemies!` : " (no heroes were within 3 spaces)."}`);
    riders.forEach((a) => {
      const spot = tk.randomFreeNear(s, piece.pos, 1);
      if (!spot) {
        tk.log(s, `${a.name} has no free landing square and stays behind.`);
        return;
      }
      tk.teleportTo(s, a, spot);
      tk.log(s, `${a.name} lands at (${spot.x}, ${spot.y}).`);
    });
    return null;
  },
  maggie: (tk, s, action, piece) => {
    const t = tk.validateTargetEnemy(s, piece, action, 10, "ultimate");
    if (t.error) return t.error;
    const tokens = piece.ultimateTokens;
    tk.consumeAbility(s, action, "ultimate");
    const dmg = tokens * 4;
    tk.log(s, `${piece.name} uses METAL GAMBIT RETALIATION with ${tokens} ultimate token${tokens === 1 ? "" : "s"} — ${dmg} damage!`);
    tk.applyDamage(s, t.ref, dmg, "ultimate", { kind: "hero", id: piece.id }, "Metal Gambit Retaliation");
    return null;
  },
  fernando: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} unleashes a FIRESTORM — all enemies within 3 spaces take 15 damage!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && tk.cheb(p.pos, piece.pos) <= 3) {
        tk.applyDamage(s, { kind: p.kind, id: p.id }, 15, "ultimate", { kind: "hero", id: piece.id }, "Firestorm");
      }
    });
    return null;
  },
  moji: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} uses CHRONO COLLAPSE — all enemies' cooldowns reset to 0 tokens!`);
    Object.values(s.heroes).forEach((h) => {
      if (h.alive && h.playerId !== piece.playerId) {
        h.tacticalTokens = 0;
        h.ultimateTokens = 0;
      }
    });
    return null;
  },
  grigri: (tk, s, action, piece) => {
    tk.consumeAbility(s, action, "ultimate");
    tk.log(s, `${piece.name} sends a ripple of EARTHSHATTER 8 spaces in every direction!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId === piece.playerId) return;
      if (tk.cheb(p.pos, piece.pos) > 8) return;
      const dx = Math.sign(p.pos.x - piece.pos.x);
      const dy = Math.sign(p.pos.y - piece.pos.y);
      tk.applyDamage(s, { kind: p.kind, id: p.id }, 8, "ultimate", { kind: "hero", id: piece.id }, "Earthshatter");
      if (tk.isAliveRef(s, { kind: p.kind, id: p.id })) tk.pushPiece(s, { kind: p.kind, id: p.id }, dx || 1, dy, 3);
    });
    return null;
  }
};