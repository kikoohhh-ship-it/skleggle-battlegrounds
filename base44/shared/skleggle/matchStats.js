// Per-character match statistics for the end-of-game breakdown.
//
// Every number here is written by the engine at the moment the event actually
// resolves — never estimated afterwards — and the whole record rides along in
// the game state, so it survives the match and can be shown later.

export function statOf(s, piece) {
  if (!piece || piece.kind !== "hero" || !piece.id) return null;
  if (!s.stats) s.stats = {};
  let st = s.stats[piece.id];
  if (!st) {
    st = { dmgDealt: 0, kills: 0, dmgTaken: 0, healing: 0, tactical: 0, ultimate: 0, items: {} };
    s.stats[piece.id] = st;
  }
  return st;
}

// the hero a damage source belongs to: the character itself, or the owner of a
// summon an ability raised
export function creditHero(s, ref) {
  if (!ref) return null;
  if (ref.kind === "hero") return s.heroes[ref.id] || null;
  if (ref.kind === "summon") {
    const m = s.summons[ref.id];
    return m && m.ownerId ? s.heroes[m.ownerId] || null : null;
  }
  return null;
}

const HP_SOURCE = {
  basic: "Basic hit",
  punch: "Punch",
  tactical: "Tactical ability",
  ultimate: "Ultimate ability",
  zoe: "Zone of Extinction",
  push: "Push",
  coal: "Hot coals",
  penalty: "Missed card draw",
  card: "Card or passive"
};

// The HP history a character's damage log shows: every hit and heal, with the
// round it landed in and what caused it. It rides along on the character itself
// so it survives in the saved game state.
export function noteHp(s, piece, delta, source) {
  if (!delta || !piece || piece.kind !== "hero") return;
  if (!piece.hpLog) piece.hpLog = [];
  piece.hpLog.push({ round: s.round || 1, delta, source: source || "Unknown" });
  if (piece.hpLog.length > 80) piece.hpLog.splice(0, piece.hpLog.length - 80);
}

// who or what a hit came from, in the words a player reads in the log
function hpSourceText(s, attacker, info) {
  let who = null;
  if (attacker) {
    const atk = creditHero(s, attacker);
    if (atk) who = atk.name;
    else if (attacker.kind === "summon") who = (s.summons[attacker.id] || {}).name || "Summon";
    else if (attacker.kind === "wall") who = "Stone wall";
    else if (attacker.kind === "object") who = "Placed object";
  }
  const type = info && info.sourceType;
  const base = who || HP_SOURCE[type] || "Damage";
  const note = info && info.note;
  return note ? `${base} (${note})` : base;
}

// HP actually taken off a character, credited to the enemy character that caused it
export function noteDamage(s, target, amount, attacker, info) {
  if (!(amount > 0) || !target || target.kind !== "hero") return;
  const t = statOf(s, target);
  if (t) t.dmgTaken += amount;
  noteHp(s, target, -amount, hpSourceText(s, attacker, info));
  const atk = creditHero(s, attacker);
  const a = statOf(s, atk);
  if (a && atk.playerId !== target.playerId) a.dmgDealt += amount;
}

// HP actually restored to a teammate by a healing effect
export function noteHealing(s, healer, target, amount) {
  if (!(amount > 0) || !healer || !target) return;
  if (healer.id === target.id || healer.playerId !== target.playerId) return;
  const st = statOf(s, healer);
  if (st) st.healing += amount;
}

// the final blow on an enemy character
export function noteElimination(s, killer, victim) {
  if (!killer || !victim || killer.id === victim.id || killer.playerId === victim.playerId) return;
  const st = statOf(s, killer);
  if (st) st.kills += 1;
}

export function noteAbility(s, hero, kind) {
  const st = statOf(s, hero);
  if (!st) return;
  if (kind === "tactical") st.tactical += 1;
  else if (kind === "ultimate") st.ultimate += 1;
}

// an item counts only when it is activated, never when it is equipped or held
export function noteItemUse(s, hero, itemId) {
  if (!itemId) return;
  const st = statOf(s, hero);
  if (!st) return;
  st.items[itemId] = (st.items[itemId] || 0) + 1;
}