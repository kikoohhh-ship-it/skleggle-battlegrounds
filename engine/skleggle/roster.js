// Skleggle — character roster overrides.
// The roster editor stores per-hero changes in the HeroOverride entity; every
// new game merges those saved values into the hero catalog before play starts.

const num = (v) => typeof v === "number" && !isNaN(v);

export function applyOverrides(heroes, overrides) {
  if (!overrides || !overrides.length) return heroes;
  const byId = {};
  overrides.forEach((o) => {
    if (o && o.heroId) byId[o.heroId] = o;
  });
  return heroes.map((h) => {
    const o = byId[h.id];
    if (!o) return h;
    const copy = JSON.parse(JSON.stringify(h));
    if (num(o.hp) && o.hp > 0) copy.hp = Math.floor(o.hp);
    if (num(o.movement) && o.movement >= 0) copy.movement = Math.floor(o.movement);
    if (num(o.range) && o.range >= 0) copy.range = Math.floor(o.range);
    if (o.baType === "dice") {
      copy.baDamage = { type: "dice", count: Math.max(1, Math.floor(num(o.baCount) ? o.baCount : 1)), mult: Math.max(1, Math.floor(num(o.baMult) ? o.baMult : 1)) };
    } else if (o.baType === "fixed" && num(o.baValue)) {
      copy.baDamage = { type: "fixed", value: Math.max(0, Math.floor(o.baValue)) };
    }
    if (o.passiveName) copy.passive = { ...copy.passive, name: o.passiveName };
    if (o.tacticalName) copy.tactical = { ...copy.tactical, name: o.tacticalName };
    if (o.ultimateName) copy.ultimate = { ...copy.ultimate, name: o.ultimateName };
    return copy;
  });
}

// the editable view of one hero for the roster editor
export function overridePayload(hero) {
  return {
    heroId: hero.id,
    hp: hero.hp,
    movement: hero.movement,
    range: hero.range,
    baType: hero.baDamage.type,
    baValue: hero.baDamage.value != null ? hero.baDamage.value : null,
    baCount: hero.baDamage.count != null ? hero.baDamage.count : null,
    baMult: hero.baDamage.mult != null ? hero.baDamage.mult : null,
    passiveName: hero.passive.name,
    tacticalName: hero.tactical.name,
    ultimateName: hero.ultimate.name
  };
}