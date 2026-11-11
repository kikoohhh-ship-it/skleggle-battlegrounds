// Skleggle Battlegrounds — Event card effects.
// Every function here runs on the server engine's state. Cards that need the
// upgrade/item deck (which is not built yet) are listed in PENDING_EVENTS and
// simply show their printed text when drawn.

const NEGATIVE_KINDS = ["stun", "curse", "abilityLock", "banBA", "cursedGround", "baHalf", "focus", "zoneLock"];

function drawerId(s) {
  return s.turn ? s.players[s.turn.playerIndex].id : null;
}

function aliveHeroes(s) {
  return Object.values(s.heroes).filter((h) => h.alive && h.pos);
}

function teamHeroes(s, playerId) {
  return aliveHeroes(s).filter((h) => h.playerId === playerId);
}

function baStatic(piece) {
  const b = piece.baDamage || { type: "fixed", value: 0 };
  const base = b.type === "dice" ? Math.floor((b.count || 1) * 3.5) * (b.mult || 1) : b.value || 0;
  return base;
}

function opponentPlayers(s, playerId) {
  return s.players.filter((p) => p.id !== playerId && !p.eliminated);
}

function heroOptions(heroes) {
  return heroes.map((h) => ({ key: h.id, label: `${h.name} (${h.hp} hp)` }));
}

function ask(s, playerId, prompt, options, meta) {
  s.pendingChoice = { type: "options", playerId, prompt, options, meta: { about: "event", ...meta } };
}

export const EVENT_EFFECTS = {
  blessed_poor(K, s) {
    const healed = aliveHeroes(s).filter((h) => !(h.upgrades || []).length);
    healed.forEach((h) => K.heal(s, { kind: "hero", id: h.id }, 5));
    K.log(s, `${healed.length} hero${healed.length === 1 ? "" : "es"} without an upgrade heal 5 hp.`);
    s.discard.push("blessed_poor");
  },

  banished_incentive(K, s) {
    let count = 0;
    aliveHeroes(s).forEach((h) => {
      const allies = teamHeroes(s, h.playerId).filter((a) => a.id !== h.id);
      const isolated = allies.every((a) => K.cheb(a.pos, h.pos) > 5);
      if (isolated) {
        h.ultimateTokens += 1;
        count++;
        K.log(s, `${h.name} is more than 5 spaces from every ally — +1 ultimate token.`);
      }
    });
    if (!count) K.log(s, "Every hero has an ally within 5 spaces — nothing happens.");
    s.discard.push("banished_incentive");
  },

  march_of_time(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    team.forEach((h) => {
      h.ultimateTokens += 2;
    });
    K.log(s, `Each of ${s.players.find((p) => p.id === owner).name}'s heroes gains 2 ultimate tokens.`);
    s.discard.push("march_of_time");
  },

  prayer_to_gods(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner).concat(Object.values(s.summons).filter((m) => m.alive && m.playerId === owner));
    let cleared = 0;
    team.forEach((p) => {
      const before = (p.effects || []).length;
      p.effects = (p.effects || []).filter((e) => !NEGATIVE_KINDS.includes(e.kind));
      cleared += before - p.effects.length;
    });
    K.log(s, `The gods answer — ${cleared} negative affliction${cleared === 1 ? "" : "s"} lifted from ${s.players.find((p) => p.id === owner).name}'s team.`);
    s.discard.push("prayer_to_gods");
  },

  selfish_deity(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("selfish_deity");
      return;
    }
    ask(
      s,
      owner,
      "Selfish Deity — choose the character who becomes immune to basic attacks (they lose 5 hp).",
      heroOptions(team),
      { eventId: "selfish_deity" }
    );
  },

  weight_of_world(K, s) {
    s.players.forEach((p) => {
      const team = teamHeroes(s, p.id);
      if (!team.length) return;
      const top = team.reduce((a, b) => (baStatic(b) > baStatic(a) ? b : a));
      K.log(s, `${p.name}'s hardest hitter is ${top.name} (BA ${baStatic(top)}) — Weight of the World hits them for 5.`);
      K.applyDamage(s, { kind: "hero", id: top.id }, 5, "card", null, "Weight of the World");
    });
    s.discard.push("weight_of_world");
  },

  gotta_tinkle(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("gotta_tinkle");
      return;
    }
    ask(s, owner, "Gotta Tinkle — choose the hero who loses an action this turn.", heroOptions(team), {
      eventId: "gotta_tinkle",
      loss: 1
    });
  },

  poop_your_pants(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("poop_your_pants");
      return;
    }
    ask(s, owner, "Poop Your Pants — choose the hero who loses 2 actions this turn.", heroOptions(team), {
      eventId: "poop_your_pants",
      loss: 2
    });
  },

  meteor_shower(K, s) {
    s.players.forEach((p) => {
      if (p.eliminated) return;
      const r = K.roll(s);
      if (r <= 2) {
        K.log(s, `${p.name} rolls ${r} — a meteor hits their team for 5 damage!`);
        teamHeroes(s, p.id).forEach((h) => K.applyDamage(s, { kind: "hero", id: h.id }, 5, "card", null, "Meteor Shower"));
      } else {
        K.log(s, `${p.name} rolls ${r} — the meteors miss their team.`);
      }
    });
    s.discard.push("meteor_shower");
  },

  lightning_strike(K, s) {
    const owner = drawerId(s);
    const enemies = opponentPlayers(s, owner).flatMap((p) => teamHeroes(s, p.id));
    if (!enemies.length) {
      s.discard.push("lightning_strike");
      return;
    }
    ask(s, owner, "Lightning Strike — choose the enemy hero to hit for 7 hp.", heroOptions(enemies), {
      eventId: "lightning_strike"
    });
  },

  gas_leak(K, s) {
    const r = K.roll(s);
    const odd = r % 2 === 1;
    K.log(s, `Gas Leak — rolled ${r}, so every ${odd ? "odd" : "even"}-numbered zone is affected.`);
    aliveHeroes(s).forEach((h) => {
      const z = K.zoneAt(h.pos.x, h.pos.y);
      if ((z % 2 === 1) === odd) K.applyDamage(s, { kind: "hero", id: h.id }, 5, "card", null, "Gas Leak");
    });
    s.discard.push("gas_leak");
  },

  orb_of_anomaly(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("orb_of_anomaly");
      return;
    }
    ask(s, owner, "Orb of Anomaly — choose the hero who is teleported away.", heroOptions(team), {
      eventId: "orb_of_anomaly"
    });
  },

  naturally_gifted(K, s) {
    const heroes = aliveHeroes(s).filter((h) => !(h.upgrades || []).length);
    heroes.forEach((h) => K.addEffect(s, h, { kind: "rangeAdd", value: 2 }));
    K.log(s, `${heroes.length} hero${heroes.length === 1 ? "" : "es"} without an upgrade gain +2 basic attack range for the rest of the game.`);
    s.discard.push("naturally_gifted");
  },

  grav_fluctuations(K, s) {
    aliveHeroes(s).forEach((h) => {
      const m = K.effMovement(s, h);
      if (m < 3) K.addEffect(s, h, { kind: "moveAdd", value: 4 - m, untilOwnTurnStartOf: h.playerId });
      else if (m > 3) K.addEffect(s, h, { kind: "moveAdd", value: 2 - m, untilOwnTurnStartOf: h.playerId });
    });
    K.log(s, "Gravity shifts — slow heroes move 4, fast heroes move 2 until their next turn.");
    s.discard.push("grav_fluctuations");
  },

  round_em_up(K, s) {
    const z = K.roll(s);
    const spot = K.randomFreeInZone(s, z);
    K.log(s, `Round Em Up — rolled ${z}, everyone is pulled into Zone ${z}.`);
    if (!spot) {
      K.log(s, "There is no free square in that zone.");
      s.discard.push("round_em_up");
      return;
    }
    const owner = drawerId(s);
    const start = s.players.findIndex((p) => p.id === owner);
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[(start + i) % s.players.length];
      teamHeroes(s, p.id).forEach((h) => {
        K.teleportTo(s, h, { x: spot.x, y: spot.y });
        K.addEffect(s, h, { kind: "zoneLock", zone: z, untilOwnTurnStartOf: p.id });
        K.log(s, `${h.name} is moved into Zone ${z} and must stay there.`);
      });
    }
    s.discard.push("round_em_up");
  },

  inequivalent_exchange(K, s) {
    const heroes = aliveHeroes(s);
    if (heroes.length < 2) {
      s.discard.push("inequivalent_exchange");
      return;
    }
    const low = heroes.reduce((a, b) => (b.hp < a.hp ? b : a));
    const high = heroes.reduce((a, b) => (b.hp > a.hp ? b : a));
    if (low.id === high.id || low.hp === high.hp) {
      K.log(s, "Everyone is level on health — the exchange does nothing.");
      s.discard.push("inequivalent_exchange");
      return;
    }
    const tmp = low.hp;
    low.hp = Math.min(low.maxHp, high.hp);
    high.hp = Math.min(high.maxHp, tmp);
    K.log(s, `${low.name} (${tmp} hp) and ${high.name} switch health — now ${low.hp} hp and ${high.hp} hp.`);
    s.discard.push("inequivalent_exchange");
  },

  regenerative_medicine(K, s) {
    const heroes = aliveHeroes(s).filter((h) => (h.upgrades || []).length > 0);
    const list = heroes.length ? heroes : aliveHeroes(s);
    list.forEach((h) => K.heal(s, { kind: "hero", id: h.id }, 3));
    K.log(s, `${list.length} hero${list.length === 1 ? "" : "es"} heal 3 hp.`);
    s.discard.push("regenerative_medicine");
  },

  bank_heist(K, s) {
    const owner = drawerId(s);
    const cards = [];
    for (let i = 0; i < 3; i++) {
      const c = K.drawFromDeck(s);
      if (!c) break;
      cards.push(c);
    }
    K.log(s, "Bank Heist — take a look at the next 3 cards and keep one.");
    if (!cards.length) {
      s.discard.push("bank_heist");
      return;
    }
    s.pendingChoice = {
      type: "umDraw",
      playerId: owner,
      cards,
      meta: { eventPick: 1, about: "bankHeist" }
    };
  },

  gamblers_paradise(K, s) {
    const owner = drawerId(s);
    const r = K.roll(s);
    const cards = [];
    for (let i = 0; i < r; i++) {
      const c = K.drawFromDeck(s);
      if (!c) break;
      cards.push(c);
    }
    K.log(s, `Gambler's Paradise — rolled ${r}, so ${cards.length} card${cards.length === 1 ? "" : "s"} are drawn. Keep up to 2.`);
    if (!cards.length) {
      s.discard.push("gamblers_paradise");
      return;
    }
    s.pendingChoice = {
      type: "umDraw",
      playerId: owner,
      cards,
      meta: { eventPick: 2, about: "gamblersParadise" }
    };
  },

  sacrifice_to_gods(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("sacrifice_to_gods");
      return;
    }
    ask(s, owner, "Sacrifice to the gods — let it pass, or pick the hero who becomes a demigod (their allies die).", [
      ...heroOptions(team),
      { key: "skip", label: "Let this event pass" }
    ], { eventId: "sacrifice_to_gods" });
  },

  power_up(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("power_up");
      return;
    }
    ask(s, owner, "Power-up — choose the character who is permanently changed.", heroOptions(team), {
      eventId: "power_up",
      step: "hero"
    });
  }
};

// cards that wait on the upgrade / item deck
export const PENDING_EVENTS = [
  "dirty_high_roller",
  "your_lucky_day",
  "pop_up_shop",
  "cheat_code",
  "surprise_party",
  "slot_machine",
  "sacred_promise",
  "swap_meet",
  "blessed_existence",
  "thunderstorm",
  "troll_tax",
  "orcs_for_hire",
  "celestial_shrine",
  "race_against_time",
  "zone_of_healing",
  "blood_bounty",
  "shanks_revenge"
];

const POWER_OPTIONS = [
  { key: "ba", label: "+3 basic attack damage" },
  { key: "range", label: "+2 basic attack range" },
  { key: "move", label: "+1 movement" },
  { key: "ult", label: "Ultimate cooldown reduced by 1" }
];

export function applyEventChoice(K, s, action) {
  const pc = s.pendingChoice;
  const meta = pc.meta || {};
  const opt = pc.options.find((o) => o.key === action.choiceKey);
  if (meta.eventId === "power_up" && meta.step === "hero") {
    const hero = s.heroes[action.choiceKey];
    if (!hero || !hero.alive) return "That hero is gone.";
    ask(s, pc.playerId, `Power-up — what does ${hero.name} gain for the rest of the game?`, POWER_OPTIONS, {
      eventId: "power_up",
      step: "attribute",
      heroId: hero.id
    });
    return null;
  }

  s.pendingChoice = null;
  const hero = action.choiceKey ? s.heroes[action.choiceKey] : null;

  switch (meta.eventId) {
    case "selfish_deity": {
      if (!hero || !hero.alive) return "That hero is gone.";
      const nextId = s.players[(s.players.findIndex((p) => p.id === pc.playerId) + 1) % s.players.length].id;
      K.addEffect(s, hero, { kind: "baImmune", untilOwnTurnStartOf: nextId });
      K.log(s, `${hero.name} becomes a Selfish Deity — immune to basic attacks until after their next turn.`);
      K.applyDamage(s, { kind: "hero", id: hero.id }, 5, "card", null, "Selfish Deity");
      s.discard.push("selfish_deity");
      return null;
    }
    case "gotta_tinkle":
    case "poop_your_pants": {
      if (!hero || !hero.alive) return "That hero is gone.";
      hero.actionsLeft = Math.max(0, hero.actionsLeft - meta.loss);
      K.log(s, `${hero.name} loses ${meta.loss} action${meta.loss === 1 ? "" : "s"} this turn.`);
      s.discard.push(meta.eventId);
      return null;
    }
    case "lightning_strike": {
      if (!hero || !hero.alive) return "That hero is gone.";
      K.log(s, `Lightning strikes ${hero.name} for 7 hp!`);
      K.applyDamage(s, { kind: "hero", id: hero.id }, 7, "card", null, "Lightning Strike");
      s.discard.push("lightning_strike");
      return null;
    }
    case "orb_of_anomaly": {
      if (!hero || !hero.alive) return "That hero is gone.";
      const z = K.roll(s);
      const spot = K.randomFreeInZone(s, z);
      K.log(s, `Orb of Anomaly — rolled ${z}, ${hero.name} is flung into Zone ${z}.`);
      if (spot) K.teleportTo(s, hero, spot);
      else K.log(s, `Zone ${z} has no free square — ${hero.name} stays put.`);
      s.discard.push("orb_of_anomaly");
      return null;
    }
    case "sacrifice_to_gods": {
      if (opt.key === "skip") {
        K.log(s, "The gods accept no sacrifice today — the event passes.");
        s.discard.push("sacrifice_to_gods");
        return null;
      }
      if (!hero || !hero.alive) return "That hero is gone.";
      const allies = teamHeroes(s, hero.playerId).filter((h) => h.id !== hero.id);
      let hp = 0;
      let ba = 0;
      allies.forEach((a) => {
        hp += Math.max(0, a.hp);
        ba += baStatic(a);
        K.log(s, `${a.name} is consumed by the ritual.`);
        K.killPiece(s, { kind: "hero", id: a.id }, null, "card");
      });
      hero.maxHp += hp;
      hero.hp += hp;
      if (ba > 0) K.addEffect(s, hero, { kind: "ba", value: ba });
      hero.flags.upgradeSlots = (hero.flags.upgradeSlots || 0) + 2;
      K.log(s, `${hero.name} is now a DEMIGOD — +${hp} hp and +${ba} basic attack damage. The other gods are watching.`);
      s.discard.push("sacrifice_to_gods");
      return null;
    }
    case "power_up": {
      const target = s.heroes[meta.heroId];
      if (!target || !target.alive) return "That hero is gone.";
      if (opt.key === "ba") {
        K.addEffect(s, target, { kind: "ba", value: 3 });
        K.log(s, `${target.name} gains +3 basic attack damage for the rest of the game.`);
      } else if (opt.key === "range") {
        K.addEffect(s, target, { kind: "rangeAdd", value: 2 });
        K.log(s, `${target.name} gains +2 basic attack range for the rest of the game.`);
      } else if (opt.key === "move") {
        target.movement += 1;
        K.log(s, `${target.name} gains +1 movement for the rest of the game.`);
      } else {
        target.flags.ultDiscount = (target.flags.ultDiscount || 0) + 1;
        K.log(s, `${target.name}'s ultimate cooldown drops by 1 for the rest of the game.`);
      }
      s.discard.push("power_up");
      return null;
    }
    default:
      return null;
  }
}