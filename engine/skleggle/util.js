// Skleggle Battlegrounds — dice and the running commentary.
// Shared by the rules engine and the ability modules.

function rawRoll(sides) {
  return 1 + Math.floor(Math.random() * (sides || 6));
}

// Die roll with the Lucky Roll passive: on the owner's own turn a 1 counts as a 6.
// Every roll is also recorded so the board can show the dice being thrown.
export function roll(s, sides) {
  const r = rawRoll(sides);
  let value = r;
  if (r === 1 && s && s.turn) {
    const player = s.players[s.turn.playerIndex];
    const lucky = Object.values(s.heroes).some((h) => h.alive && h.playerId === player.id && h.defId === "uno");
    if (lucky) {
      value = 6;
      // Lucky Roll is a passive: its sound goes on the shared state so every
      // player in the lobby hears it, exactly like the ability sounds
      const list = Array.isArray(s.sfx) ? s.sfx : [];
      const i = (list.length ? list[list.length - 1].i : 0) + 1;
      s.sfx = [...list.slice(-7), { i, defId: "uno", kind: "passive" }];
    }
  }
  if (s) {
    s.rolls = s.rolls || [];
    s.rollSeq = (s.rollSeq || 0) + 1;
    s.rolls.push({ id: s.rollSeq, v: value, sides: sides || 6 });
    if (s.rolls.length > 12) s.rolls.shift();
  }
  return value;
}

export const clone = (o) => JSON.parse(JSON.stringify(o));

// every entry is filed under one of three histories: combat, cards, or the
// running commentary. The board shows combat and card draws in their own boxes.
function logKind(text, kind) {
  if (kind) return kind;
  if (/damage|hp left|heals|healed|eliminated|punches|attacks|dies|slain|stabbed/i.test(text)) return "combat";
  if (/card|draws|drew|deck|discard|upgrade|item|event/i.test(text)) return "card";
  return "system";
}

export function log(s, text, playerId, kind) {
  s.log.push({ i: s.log.length, round: s.round, playerId: playerId || null, text, kind: logKind(text, kind) });
  if (s.log.length > 400) s.log.splice(0, s.log.length - 400);
}