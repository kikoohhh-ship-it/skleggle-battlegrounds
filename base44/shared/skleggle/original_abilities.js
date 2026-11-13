// Skleggle — abilities for the original nine heroes. Handlers receive
// (tk, s, action, piece, def) with the engine toolkit and return an error
// string or null, exactly like the 2026-roster abilities module.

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
    const pos = action.pos;
    if (!pos) return "Choose where to place the hot coals.";
    if (pos.x < 0 || pos.y < 0 || pos.x + 5 > tk.BOARD_W || pos.y + 5 > tk.BOARD_H) return "The 5x5 coals must fit on the board.";
    let nearest = 99;
    for (let x = pos.x; x < pos.x + 5; x++) {
      for (let y = pos.y; y < pos.y + 5; y++) {
        nearest = Math.min(nearest, tk.cheb({ x, y }, piece.pos));
      }
    }
    if (nearest > 1) return "The coals must be placed within 1 square of Fernando.";
    tk.consumeAbility(s, action, "tactical");
    s.objects = s.objects.filter((o) => !(o.type === "coals" && o.playerId === piece.playerId));
    s.objects.push({ id: "o" + s.nextId++, type: "coals", playerId: piece.playerId, ownerId: piece.id, x: pos.x, y: pos.y, size: 5 });
    tk.log(s, `${piece.name} places a 5x5 bed of hot coals at (${pos.x}, ${pos.y})!`);
    tk.allPieces(s).forEach((p) => {
      if (p.playerId !== piece.playerId && p.pos.x >= pos.x && p.pos.x < pos.x + 5 && p.pos.y >= pos.y && p.pos.y < pos.y + 5) {
        tk.applyDamage(s, { kind: p.kind, id: p.id }, 4, "tactical", { kind: "hero", id: piece.id }, "caught in the new coals");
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
    // every piece after the first must connect to the chain or to an existing own
    // wall — pieces may also touch DIAGONALLY
    const touchesOwnWall = (x, y) =>
      (s.objects || []).some(
        (o) => o.type === "wall" && o.playerId === piece.playerId && o.squares.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) === 1)
      );
    for (let i = 0; i < squares.length; i++) {
      const q = squares[i];
      const chainOk =
        i === 0
          ? (s.objects || []).every((o) => o.type !== "wall" || o.playerId !== piece.playerId) || touchesOwnWall(q.x, q.y)
          : Math.max(Math.abs(squares[i - 1].x - q.x), Math.abs(squares[i - 1].y - q.y)) === 1;
      if (!chainOk) return "The wall pieces must connect to each other or to an existing wall.";
    }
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
    tk.setOptions(s, {
      type: "options",
      playerId: piece.playerId,
      prompt: `Gift from the Stars — who takes "${s.catalog.cards[cardId].name}"?`,
      options: Object.values(s.heroes)
        .filter((h) => h.alive && h.playerId === piece.playerId)
        .map((h) => ({ key: h.id, label: `${h.name} (${(h.upgrades || []).length} upgrades)` }))
        .concat([{ key: "discard", label: "Send it to the discard pile" }]),
      meta: { about: "equip", cardId }
    });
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
    const t = tk.validateTargetEnemy(s, piece, action, 999, "ultimate");
    if (t.error) return t.error;
    if (!t.target || t.target.kind !== "hero") return "You must target an enemy hero.";
    tk.consumeAbility(s, action, "ultimate");
    const a = ally.hp;
    const b = t.target.hp;
    ally.hp = b;
    t.target.hp = a;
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