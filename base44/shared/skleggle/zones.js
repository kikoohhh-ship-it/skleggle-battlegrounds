// Skleggle Battlegrounds — Zone of Extinction placement.
// A new Zone of Extinction may never cut the characters apart: the board is
// walked square by square, and any roll that would leave two groups of
// characters unable to reach each other through safe squares is rerolled.
// Every helper comes in through the engine's toolkit (TK), so this module has
// no imports of its own.

export function zoeCutsBoard(TK, s, addedZone) {
  const blocked = s.zoeZones.concat([addedZone]);
  const open = (x, y) => TK.inBounds(x, y) && !blocked.includes(TK.zoneAt(x, y));
  const occupied = [];
  TK.allPieces(s).forEach((p) => {
    if (!p.pos || !open(p.pos.x, p.pos.y)) return;
    const key = p.pos.x + "," + p.pos.y;
    if (!occupied.some((q) => q.key === key)) occupied.push({ key, x: p.pos.x, y: p.pos.y });
  });
  if (occupied.length < 2) return false;
  const seen = [occupied[0].key];
  const queue = [{ x: occupied[0].x, y: occupied[0].y }];
  while (queue.length) {
    const cur = queue.pop();
    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        if (!dx && !dy) continue;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (!open(nx, ny)) continue;
        const key = nx + "," + ny;
        if (seen.includes(key)) continue;
        seen.push(key);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return occupied.some((q) => !seen.includes(q.key));
}

export function applyZoeEvent(TK, s, cardId, contextText) {
  const d = TK.roll(s);
  TK.log(s, `${contextText} — the Zone of Extinction takes effect! (dice roll: ${d})`);
  if (s.zoeZones.length >= 6) {
    TK.log(s, "All 6 zones are already Zones of Extinction.");
  } else {
    let z = d;
    let guard = 0;
    while ((s.zoeZones.includes(z) || zoeCutsBoard(TK, s, z)) && guard < 60) {
      const r = TK.roll(s);
      TK.log(
        s,
        s.zoeZones.includes(z)
          ? `Zone ${z} is already a ZOE — rerolling... (${r})`
          : `Zone ${z} would cut the characters off from each other — rerolling... (${r})`
      );
      z = r;
      guard++;
    }
    // the dice never found a safe zone: seal any zone that keeps the board
    // connected rather than splitting the characters in two
    if (s.zoeZones.includes(z) || zoeCutsBoard(TK, s, z)) {
      const safe = [1, 2, 3, 4, 5, 6].filter((q) => !s.zoeZones.includes(q) && !zoeCutsBoard(TK, s, q));
      z = safe.length ? safe[0] : 0;
      if (z) TK.log(s, `Zone ${z} is the only zone that keeps every character reachable — it becomes the Zone of Extinction.`);
    }
    if (z && !s.zoeZones.includes(z)) {
      s.zoeZones.push(z);
      TK.log(s, `Zone ${z} becomes a ZONE OF EXTINCTION! Entering it deals -5, and ending consecutive turns inside it takes -5, -10, -20...`);
      TK.checkTwoTeamZoe(s);
    } else if (!z) {
      TK.log(s, "No zone can be sealed without cutting the board in two — the Zone of Extinction fizzles out.");
    }
  }
  s.discard.push(cardId);
}