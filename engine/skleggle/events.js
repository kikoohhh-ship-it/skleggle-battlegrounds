// Skleggle Battlegrounds — Event card effects.
// Every event in the printed deck has an effect here. Cards that hand out
// upgrades or items use the upgrade module's equip prompts, so the same
// choices the drawer sees when a card is drawn work for events too.

import { UPGRADE_CATALOG, ITEM_CATALOG, equipPrompt, hasUpgrade, isStarred, capUltTokens } from "./upgrades.js";

// Every negative affliction a character can be carrying. Prayer to the Gods
// clears these off the drawer's team; the engine negates the next one applied.
const NEGATIVE_KINDS = ["stun", "curse", "abilityLock", "banBA", "cursedGround", "baHalf", "focus", "zoneLock", "vuln", "moveMult"];
const NEGATIVE_LABELS = {
  stun: "Stunned (misses their turn)",
  curse: "Curse of Wasting",
  abilityLock: "Silenced (no abilities)",
  banBA: "Blade Bound (no basic attacks)",
  cursedGround: "Cursed Ground",
  baHalf: "Damage halved",
  focus: "Focus Fire",
  zoneLock: "Zone-locked",
  vuln: "Sigil of Death (+2 damage taken)",
  moveMult: "Movement reduced"
};

function isNegative(e) {
  if (!NEGATIVE_KINDS.includes(e.kind)) return false;
  // a movement bonus (frenzy, energy bar) is not an affliction
  if (e.kind === "moveMult") return (e.value != null ? e.value : 1) < 1;
  return true;
}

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

function numberedSquare(s, zone) {
  const sq = (s.numberedSpaces || []).find((n) => n.zone === zone) || (s.numberedSpaces || [])[0];
  return sq ? { x: sq.x, y: sq.y } : null;
}

function cardName(id) {
  const c = UPGRADE_CATALOG[id] || ITEM_CATALOG[id];
  return c ? c.name : id;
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
      if (allies.every((a) => K.cheb(a.pos, h.pos) > 5)) {
        h.ultimateTokens += 1;
        capUltTokens(K, s, h);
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
      capUltTokens(K, s, h);
    });
    K.log(s, `Each of ${s.players.find((p) => p.id === owner).name}'s heroes gains 2 ultimate tokens.`);
    s.discard.push("march_of_time");
  },

  prayer_to_gods(K, s) {
    const owner = drawerId(s);
    s.negateAffliction = s.negateAffliction || {};
    s.negateAffliction[owner] = true;
    const team = teamHeroes(s, owner).concat(Object.values(s.summons).filter((m) => m.alive && m.playerId === owner));
    const lifted = [];
    team.forEach((p) => {
      const kept = [];
      (p.effects || []).forEach((e) => {
        if (isNegative(e)) lifted.push(`${NEGATIVE_LABELS[e.kind]} off ${p.name}`);
        else kept.push(e);
      });
      p.effects = kept;
    });
    K.log(
      s,
      lifted.length
        ? `The gods answer — ${lifted.join(", ")}. The next negative affliction that would hit the team (stun, curse, silence, blade bind, cursed ground, halved damage, focus fire) is negated.`
        : "The gods answer — the team carried no negative afflictions. The next one that would hit them (stun, curse, silence, blade bind, cursed ground, halved damage, focus fire) is negated."
    );
    s.discard.push("prayer_to_gods");
  },

  selfish_deity(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("selfish_deity");
      return;
    }
    ask(s, owner, "Selfish Deity — choose the character who becomes immune to basic attacks (they lose 5 hp).", heroOptions(team), {
      eventId: "selfish_deity"
    });
  },

  weight_of_world(K, s) {
    // only the team that drew it carries the weight
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (team.length) {
      const top = team.reduce((a, b) => (baStatic(b) > baStatic(a) ? b : a));
      K.log(s, `${top.name} is the hardest hitter on the drawing team (BA ${baStatic(top)}) — Weight of the World hits them for 5.`);
      K.applyDamage(s, { kind: "hero", id: top.id }, 5, "card", null, "Weight of the World");
    }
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
    ask(s, owner, "Lightning Strike — choose the enemy hero to hit for 7 hp.", heroOptions(enemies), { eventId: "lightning_strike" });
  },

  gas_leak(K, s) {
    const r = K.roll(s);
    const odd = r % 2 === 1;
    const zones = odd ? [1, 3, 5] : [2, 4, 6];
    // the gas lingers for a turn — it is drawn over the affected zones
    (s.objects || []).push({ id: "o" + s.nextId++, type: "gas", zones, untilOwnTurnStartOf: drawerId(s) });
    K.log(s, `Gas Leak — rolled ${r}, so green gas fills ${odd ? "odd" : "even"}-numbered Zones ${zones.join(", ")} for 1 turn.`);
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
    ask(s, owner, "Orb of Anomaly — choose the hero who is teleported away.", heroOptions(team), { eventId: "orb_of_anomaly" });
  },

  naturally_gifted(K, s) {
    const heroes = aliveHeroes(s).filter((h) => !(h.upgrades || []).length);
    heroes.forEach((h) => K.addEffect(s, h, { kind: "rangeAdd", value: 2 }));
    K.log(s, `${heroes.length} hero${heroes.length === 1 ? "" : "es"} without an upgrade gain +2 basic attack range for the rest of the game.`);
    s.discard.push("naturally_gifted");
  },

  grav_fluctuations(K, s) {
    // one full round: it lapses when the team who drew it begins their next turn
    const until = drawerId(s);
    aliveHeroes(s).forEach((h) => {
      const m = K.effMovement(s, h);
      if (m < 3) K.addEffect(s, h, { kind: "moveAdd", value: 4 - m, untilOwnTurnStartOf: until });
      else if (m > 3) K.addEffect(s, h, { kind: "moveAdd", value: 2 - m, untilOwnTurnStartOf: until });
    });
    K.log(s, "Gravity shifts — slow heroes move 4, fast heroes move 2 for this full round (until the drawer's next turn).");
    s.discard.push("grav_fluctuations");
  },

  round_em_up(K, s) {
    const z = K.roll(s);
    const pieces = K.allPieces(s).filter((p) => p.alive && p.pos);
    const spots = K.randomSquaresInZone(s, z, pieces.length);
    K.log(s, `Round Em Up — rolled ${z}. Every character is dragged into Zone ${z}.`);
    if (!spots.length || !pieces.length) {
      K.log(s, "There is no free square in that zone.");
      s.discard.push("round_em_up");
      return;
    }
    // this event overrides every other active event: its own zone rule replaces
    // whatever lock (healing zone, earlier Round Em Up) was already in place
    // this event overrides every other active event: its own zone rule replaces
    // whatever lock (healing zone, earlier Round Em Up) was already in place.
    // The lock holds for a FULL ROUND — it lifts when the drawer's next turn begins.
    const until = drawerId(s);
    pieces.forEach((p, i) => {
      const spot = spots[i % spots.length];
      K.teleportTo(s, p, spot, true);
      if (!p.alive || !p.pos) return;
      p.effects = (p.effects || []).filter((e) => e.kind !== "zoneLock");
      K.addEffect(s, p, { kind: "zoneLock", zone: z, untilOwnTurnStartOf: until });
      K.log(s, `${p.name} is placed on (${spot.x}, ${spot.y}) and must stay in Zone ${z} until ${s.players.find((q) => q.id === until).name}'s next turn.`);
    });
    s.discard.push("round_em_up");
  },

  inequivalent_exchange(K, s) {
    // only living drafted heroes trade: summoned units and zombies are never swapped
    const everyone = aliveHeroes(s).filter((h) => !(h.flags && (h.flags.zombified || h.flags.zombieOf)));
    // Hex's shared pool is her team's health, so a teammate is never the high side of
    // the exchange. When the pool itself is the lowest health on the board it still
    // rises to the strongest hero (teammates included), as it always has.
    const poolOf = (playerId) =>
      Object.values(s.heroes).find((h) => h.alive && h.playerId === playerId && h.defId === "hex") || null;
    const effOf = (h) => (h.defId === "hex" ? Math.floor(h.hp / 3) : h.hp);
    const poolIsLowest = everyone.some(
      (hx) => hx.defId === "hex" && everyone.every((h) => h === hx || effOf(h) >= effOf(hx))
    );
    const heroes = poolIsLowest ? everyone : everyone.filter((h) => !(h.defId !== "hex" && poolOf(h.playerId)));
    if (heroes.length < 2) {
      K.log(s, "Fewer than two heroes are alive — the exchange does nothing.");
      s.discard.push("inequivalent_exchange");
      return;
    }
    // Hex's shared vitality is judged on a THIRD of its size: only one third of the
    // pool is exchanged, the other two thirds stay with the team
    const eff = (h) => (h.defId === "hex" ? Math.floor(h.hp / 3) : h.hp);
    const low = heroes.reduce((a, b) => (eff(b) < eff(a) ? b : a));
    const high = heroes.reduce((a, b) => (eff(b) > eff(a) ? b : a));
    if (low.id === high.id || eff(low) === eff(high)) {
      K.log(s, "Everyone is level on health — the exchange does nothing.");
      s.discard.push("inequivalent_exchange");
      return;
    }
    const lowBefore = low.hp;
    const highBefore = high.hp;
    // Hex's shared vitality: only ONE THIRD of the pool is exchanged, measured
    // before the swap. The hero trading with her takes that third and her other
    // two thirds stay with the team — the same in both directions.
    const hexPiece = low.defId === "hex" ? low : high.defId === "hex" ? high : null;
    if (hexPiece) {
      const third = Math.floor(hexPiece.hp / 3);
      const rest = hexPiece.hp - third;
      const other = hexPiece === low ? high : low;
      const otherBefore = other.hp;
      other.hp = Math.min(other.maxHp, third);
      hexPiece.hp = Math.min(hexPiece.maxHp, rest + otherBefore);
      K.log(s, "Hex's shared vitality is exchanged on one third of its total — the other two thirds stay with the team.");
    } else {
      low.hp = Math.min(low.maxHp, highBefore);
      high.hp = Math.min(high.maxHp, lowBefore);
    }
    K.log(s, `${low.name} (${lowBefore} hp) and ${high.name} (${highBefore} hp) switch health — now ${low.hp} hp and ${high.hp} hp.`);
    // the swap is announced on screen so nobody misses who traded with whom
    s.announcement = {
      id: "a" + s.nextId++,
      title: "Inequivalent Exchange",
      text: "The weakest and the strongest hero trade health. Zombies and summons are never swapped.",
      rows: [
        { name: low.name, from: `${lowBefore} hp`, to: `${low.hp} hp` },
        { name: high.name, from: `${highBefore} hp`, to: `${high.hp} hp` }
      ]
    };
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
    s.pendingChoice = { type: "umDraw", playerId: owner, cards, meta: { eventPick: 1, about: "bankHeist" } };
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
    s.pendingChoice = { type: "umDraw", playerId: owner, cards, meta: { eventPick: 2, about: "gamblersParadise" } };
  },

  sacrifice_to_gods(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("sacrifice_to_gods");
      return;
    }
    ask(
      s,
      owner,
      "Sacrifice to the gods — let it pass, or pick the hero who becomes a demigod (their allies die).",
      [...heroOptions(team), { key: "skip", label: "Let this event pass" }],
      { eventId: "sacrifice_to_gods" }
    );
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
  },

  // ---------------------------------------------------------------- upgrades & items

  dirty_high_roller(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    if (!team.length) {
      s.discard.push("dirty_high_roller");
      return;
    }
    ask(s, owner, "Dirty High Roller — choose the hero who gets +1 upgrade slot.", heroOptions(team), { eventId: "dirty_high_roller" });
  },

  your_lucky_day(K, s) {
    const owner = drawerId(s);
    const team = teamHeroes(s, owner);
    // only upgrades equipped when the event is drawn may be discarded — anything
    // gained during the event stays out of reach
    const eligible = [];
    team.forEach((h) => (h.upgrades || []).forEach((u) => eligible.push({ heroId: h.id, cardId: u })));
    s.discard.push("your_lucky_day");
    if (!eligible.length) {
      K.log(s, "Your Lucky Day — your characters have no upgrades equipped, so nothing can be discarded.");
      return;
    }
    s.luckyDay = { owner, eligible };
    K.log(s, "Your Lucky Day — choose which equipped upgrades to discard; each one is replaced by the first upgrade in the deck.");
    promptLuckyDay(K, s);
  },

  cheat_code(K, s) {
    const owner = drawerId(s);
    K.log(s, "Cheat Code — drawing until a starred card appears. Zones of Extinction activate immediately.");
    let found = null;
    let guard = 0;
    while (guard++ < 60) {
      const c = K.drawFromDeck(s);
      if (!c) break;
      const up = UPGRADE_CATALOG[c];
      if (c === "zoe") {
        K.applyZoeEvent(s, c, "Cheat Code");
        continue;
      }
      if (up && isStarred(s, c)) {
        found = c;
        break;
      }
      s.discard.push(c);
      K.log(s, `"${cardName(c)}" is ignored.`);
    }
    s.discard.push("cheat_code");
    if (found) equipPrompt(K, s, owner, found);
    else K.log(s, "No starred card turned up — the deck is exhausted.");
  },

  slot_machine(K, s) {
    const owner = drawerId(s);
    const others = opponentPlayers(s, owner);
    if (!others.length) {
      s.discard.push("slot_machine");
      return;
    }
    const cards = [];
    for (let i = 0; i < 3; i++) {
      const c = K.drawFromDeck(s);
      if (!c) break;
      cards.push(c);
    }
    if (!cards.length) {
      s.discard.push("slot_machine");
      return;
    }
    const rival = others[0];
    s.pendingChoice = {
      type: "options",
      playerId: rival.id,
      prompt: `Slot Machine — choose which of these three cards ${s.players.find((p) => p.id === owner).name} receives (or which event happens to them).`,
      // every drawn card is spelled out in full so the chooser knows exactly what they hand over
      options: cards.map((c) => {
        const card = UPGRADE_CATALOG[c] || ITEM_CATALOG[c] || (s.catalog && s.catalog.cards ? s.catalog.cards[c] : null) || { name: c, type: "event" };
        return {
          key: c,
          label: `${card.name} (${card.type || "event"})`,
          description: card.text || "No further text on this card."
        };
      }),
      meta: { about: "event", eventId: "slot_machine", ownerId: owner, cards }
    };
  },

  troll_tax(K, s) {
    let count = 0;
    Object.values(s.heroes).forEach((h) => {
      if (!h.alive) return;
      const kept = [];
      (h.upgrades || []).forEach((u) => {
        if (UPGRADE_CATALOG[u] && isStarred(s, u)) {
          s.discard.push(u);
          count++;
        } else kept.push(u);
      });
      h.upgrades = kept;
    });
    K.log(s, `Troll Tax — ${count} starred upgrade${count === 1 ? "" : "s"} sent to the discard pile.`);
    s.discard.push("troll_tax");
  },

  orcs_for_hire(K, s) {
    const owner = drawerId(s);
    teamHeroes(s, owner).forEach((h) => {
      h.flags.orcsHire = true;
    });
    K.log(s, "Orcs for Hire — your heroes will take an upgrade or item from the next hero they basic attack.");
    s.discard.push("orcs_for_hire");
  },

  blood_bounty(K, s) {
    s.bloodBountyTeam = drawerId(s);
    K.log(s, "Blood Bounty — the first team to kill an enemy hero draws a starred upgrade.");
    s.discard.push("blood_bounty");
  },

  sacred_promise(K, s) {
    s.sacredPromiseTeam = drawerId(s);
    K.log(s, "Sacred Promise — if the next hero to die is not on this team, all of its heroes heal 4 hp.");
    s.discard.push("sacred_promise");
  },

  blessed_existence(K, s) {
    const owner = drawerId(s);
    s.blessings = s.blessings || [];
    s.blessings.push({ playerId: owner, round: s.round + 3, heroes: teamHeroes(s, owner).map((h) => h.id) });
    K.log(s, "Blessed Existence — if every hero on the team is still alive in 3 rounds, the whole team heals 5 hp.");
    s.discard.push("blessed_existence");
  },

  shanks_revenge(K, s) {
    s.shanksRevenge = true;
    K.log(s, "Shank's Revenge — the next character killed rises as a zombie for the team who killed them.");
    s.discard.push("shanks_revenge");
  },

  thunderstorm(K, s) {
    s.players.forEach((p) => {
      if (p.eliminated) return;
      const r = K.roll(s);
      if (r <= 2) {
        K.log(s, `${p.name} rolls ${r} — lightning strikes their whole team for 5 and they cannot move next turn!`);
        teamHeroes(s, p.id).forEach((h) => {
          K.applyDamage(s, { kind: "hero", id: h.id }, 5, "card", null, "Thunderstorm");
          if (h.alive) K.addEffect(s, h, { kind: "moveMult", value: 0, untilOwnTurnStartOf: p.id });
        });
      } else {
        K.log(s, `${p.name} rolls ${r} — the storm passes over their team.`);
      }
    });
    s.discard.push("thunderstorm");
  },

  // ---------------------------------------------------------------- board events

  pop_up_shop(K, s) {
    const z = K.roll(s);
    const pos = numberedSquare(s, z);
    if (!pos) {
      s.discard.push("pop_up_shop");
      return;
    }
    // the shop stays a full round: each team may use it once, and it only closes
    // when the drawer's next turn begins
    (s.objects || []).push({ id: "o" + s.nextId++, type: "shop", x: pos.x, y: pos.y, zone: z, playerId: drawerId(s), untilOwnTurnStartOf: drawerId(s), usedBy: [] });
    K.log(s, `Pop-up Shop — a shop appears on numbered square ${z} at (${pos.x}, ${pos.y}). Every team may get a hero there once before the drawer's next turn to draw 3 cards.`);
    s.discard.push("pop_up_shop");
  },

  surprise_party(K, s) {
    const z = K.roll(s);
    const pos = numberedSquare(s, z);
    if (!pos) {
      s.discard.push("surprise_party");
      return;
    }
    // the party stays up for a full round: each team may reach it once, and it is
    // only cleared when the drawer's next turn begins
    (s.objects || []).push({ id: "o" + s.nextId++, type: "party", x: pos.x, y: pos.y, zone: z, playerId: drawerId(s), untilOwnTurnStartOf: drawerId(s), usedBy: [] });
    K.log(s, `Surprise Party — the party appears on numbered square ${z} at (${pos.x}, ${pos.y}). Anyone there before the drawer's next turn heals 5 and gains +2 BA damage for all their heroes.`);
    s.discard.push("surprise_party");
  },

  celestial_shrine(K, s) {
    const z = K.roll(s);
    const pos = numberedSquare(s, z);
    if (!pos) {
      s.discard.push("celestial_shrine");
      return;
    }
    const shrine = { id: "o" + s.nextId++, type: "shrine", x: pos.x, y: pos.y, zone: z };
    (s.objects || []).push(shrine);
    K.log(s, `Celestial Shrine — the shrine stands on numbered square ${z} at (${pos.x}, ${pos.y}). The first character there is immune to enemy tacticals and ultimates for the rest of the game, but takes +3 damage from basic attacks.`);
    s.discard.push("celestial_shrine");
    // a character already standing on the square receives the blessing at once
    const standing = K.allPieces(s).filter((p) => p.pos && p.pos.x === pos.x && p.pos.y === pos.y);
    if (standing.length) claimShrine(K, s, shrine, standing[0]);
  },

  race_against_time(K, s) {
    const z = K.roll(s);
    // live for exactly one round — it closes when the drawer's next turn begins
    (s.objects || []).push({ id: "o" + s.nextId++, type: "race", zone: z, reached: [], untilOwnTurnStartOf: drawerId(s) });
    K.log(s, `Race Against Time — Zone ${z} is live for this round only. The first hero from each team to reach it before the drawer's next turn gets their ultimate.`);
    s.discard.push("race_against_time");
  },

  zone_of_healing(K, s) {
    const z = K.roll(s);
    // the healing and fresh-lock window lasts one round — until the drawer's next turn
    (s.objects || []).push({ id: "o" + s.nextId++, type: "healing_zone", zone: z, lockLifted: false, healsUntil: drawerId(s) });
    K.log(s, `Zone of Healing — Zone ${z}. For this round, heroes who reach it heal 4 hp and are locked in. After that it is just a zone: no healing, no lock.`);
    // characters already standing in the zone are locked in as well
    K.allPieces(s).forEach((p) => {
      if (!p.alive || !p.pos || K.zoneAt(p.pos.x, p.pos.y) !== z) return;
      if ((p.effects || []).some((e) => e.kind === "zoneLock" && e.fromHealZone)) return;
      K.addEffect(s, p, { kind: "zoneLock", zone: z, fromHealZone: true });
      K.log(s, `${p.name} is already in the Zone of Healing and cannot leave it.`);
    });
    s.discard.push("zone_of_healing");
  },

  swap_meet(K, s) {
    const owner = drawerId(s);
    const mine = teamHeroes(s, owner).filter((h) => (h.upgrades || []).length);
    if (!mine.length) {
      K.log(s, "Swap Meet — your heroes have no upgrades to swap.");
      s.discard.push("swap_meet");
      return;
    }
    ask(s, owner, "Swap Meet — choose which of your heroes gives up an upgrade.", heroOptions(mine), {
      eventId: "swap_meet",
      step: "mine"
    });
  }
};

// Your Lucky Day: the drawer picks one equipped upgrade at a time (or ends the
// event), and each discarded upgrade is replaced before the next choice.
function luckyEligible(s) {
  const ld = s.luckyDay;
  if (!ld) return [];
  return ld.eligible
    .map((e, i) => ({ i, heroId: e.heroId, cardId: e.cardId }))
    .filter((e) => {
      const h = s.heroes[e.heroId];
      return h && h.alive && (h.upgrades || []).includes(e.cardId);
    });
}

export function promptLuckyDay(K, s) {
  const ld = s.luckyDay;
  if (!ld) return;
  const left = luckyEligible(s);
  if (!left.length) {
    s.luckyDay = null;
    K.log(s, "Your Lucky Day ends — no more equipped upgrades can be discarded.");
    return;
  }
  const options = left.map((e) => ({
    key: "e" + e.i,
    label: `${s.heroes[e.heroId].name} — ${cardName(e.cardId)}`
  }));
  options.push({ key: "done", label: "End Your Lucky Day — keep the remaining upgrades" });
  s.pendingChoice = {
    type: "options",
    playerId: ld.owner,
    prompt: "Your Lucky Day — choose an equipped upgrade to discard and replace, or end the event without discarding.",
    options,
    meta: { about: "luckyDay" }
  };
}

export function applyLuckyDayChoice(K, s, action) {
  const ld = s.luckyDay;
  s.pendingChoice = null;
  if (!ld) return null;
  if (action.choiceKey === "done") {
    s.luckyDay = null;
    K.log(s, "Your Lucky Day ends — the remaining upgrades stay equipped.");
    return null;
  }
  const idx = Number(String(action.choiceKey).slice(1));
  const entry = ld.eligible[idx];
  if (!entry) return "That is not one of the options.";
  const hero = s.heroes[entry.heroId];
  const at = hero && hero.alive ? (hero.upgrades || []).indexOf(entry.cardId) : -1;
  if (at === -1) return "That upgrade is no longer equipped.";
  hero.upgrades.splice(at, 1);
  s.discard.push(entry.cardId);
  ld.eligible.splice(idx, 1);
  K.log(s, `Your Lucky Day — ${hero.name} discards "${cardName(entry.cardId)}". Drawing for a replacement upgrade.`);
  let found = null;
  let guard = 0;
  while (!found && guard++ < 100) {
    const c = K.drawFromDeck(s);
    if (!c) break;
    if (UPGRADE_CATALOG[c]) {
      found = c;
      break;
    }
    if (c === "zoe") {
      K.applyZoeEvent(s, c, "Your Lucky Day");
      continue;
    }
    if (!EVENT_EFFECTS[c] && c !== "zoe") s.discard.push(c);
  }
  if (!found) {
    s.luckyDay = null;
    K.log(s, "The deck held no upgrade — Your Lucky Day ends.");
    return null;
  }
  ld.awaitingEquip = true;
  equipPrompt(K, s, ld.owner, found);
  if (!s.pendingChoice) {
    // nobody could take the replacement — it was discarded, so ask again
    ld.awaitingEquip = false;
    promptLuckyDay(K, s);
  }
  return null;
}

// after a replacement (or its swap) is resolved, the next choice opens
export function continueLuckyDay(K, s) {
  if (s.luckyDay && s.luckyDay.awaitingEquip && !s.pendingChoice) {
    s.luckyDay.awaitingEquip = false;
    promptLuckyDay(K, s);
  }
}

// no event cards are waiting on anything any more
export const PENDING_EVENTS = [];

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

  // Swap Meet runs over three questions before anything moves
  if (meta.eventId === "swap_meet" && meta.step === "mine") {
    const hero = s.heroes[action.choiceKey];
    if (!hero || !(hero.upgrades || []).length) return "That hero has no upgrades.";
    const enemies = opponentPlayers(s, pc.playerId).flatMap((p) => teamHeroes(s, p.id)).filter((h) => (h.upgrades || []).length);
    if (!enemies.length) {
      s.pendingChoice = null;
      K.log(s, "Swap Meet — no enemy hero is holding an upgrade.");
      s.discard.push("swap_meet");
      return null;
    }
    s.pendingChoice = {
      type: "options",
      playerId: pc.playerId,
      prompt: `Swap Meet — which of ${hero.name}'s upgrades do you trade away?`,
      options: hero.upgrades.map((u) => ({ key: u, label: cardName(u) })),
      meta: { about: "event", eventId: "swap_meet", step: "which", heroId: hero.id }
    };
    return null;
  }
  if (meta.eventId === "swap_meet" && meta.step === "which") {
    const mine = s.heroes[meta.heroId];
    if (!mine) return "That hero is gone.";
    const enemies = opponentPlayers(s, pc.playerId).flatMap((p) => teamHeroes(s, p.id)).filter((h) => (h.upgrades || []).length);
    // every enemy upgrade is on the table, so the drawer picks exactly what to steal
    const options = [];
    enemies.forEach((h) =>
      (h.upgrades || []).forEach((u, i) => options.push({ key: `${h.id}|${i}`, label: `${h.name} — ${cardName(u)}` }))
    );
    s.pendingChoice = {
      type: "options",
      playerId: pc.playerId,
      prompt: "Swap Meet — choose the enemy upgrade you want to steal.",
      options,
      meta: { about: "event", eventId: "swap_meet", step: "them", heroId: mine.id, upgradeId: action.choiceKey }
    };
    return null;
  }
  if (meta.eventId === "swap_meet" && meta.step === "them") {
    const mine = s.heroes[meta.heroId];
    const [theirId, theirIdx] = String(action.choiceKey || "").split("|");
    const theirHero = s.heroes[theirId];
    s.pendingChoice = null;
    if (!mine || !theirHero) return "That hero is gone.";
    const theirUpgrade = (theirHero.upgrades || [])[Number(theirIdx)];
    if (!theirUpgrade) return "That hero no longer has that upgrade.";
    if (!(mine.upgrades || []).includes(meta.upgradeId)) return "You no longer have that upgrade to trade.";
    mine.upgrades = mine.upgrades.filter((u) => u !== meta.upgradeId);
    theirHero.upgrades = theirHero.upgrades.filter((u) => u !== theirUpgrade);
    mine.upgrades.push(theirUpgrade);
    theirHero.upgrades.push(meta.upgradeId);
    K.log(s, `Swap Meet — ${mine.name} takes "${cardName(theirUpgrade)}" and ${theirHero.name} takes "${cardName(meta.upgradeId)}".`);
    s.discard.push("swap_meet");
    return null;
  }

  s.pendingChoice = null;
  const hero = action.choiceKey ? s.heroes[action.choiceKey] : null;

  switch (meta.eventId) {
    case "selfish_deity": {
      if (!hero || !hero.alive) return "That hero is gone.";
      // the blessing lasts the full round — it lapses when the drawer's next turn begins
      K.addEffect(s, hero, { kind: "baImmune", untilOwnTurnStartOf: pc.playerId });
      K.log(s, `${hero.name} becomes a Selfish Deity — immune to basic attacks until the player who drew it starts their next turn.`);
      K.applyDamage(s, { kind: "hero", id: hero.id }, 5, "card", null, "Selfish Deity");
      s.discard.push("selfish_deity");
      return null;
    }
    case "gotta_tinkle":
    case "poop_your_pants": {
      if (!hero || !hero.alive) return "That hero is gone.";
      if (K.afflictionShielded(s, hero, meta.eventId === "gotta_tinkle" ? "Gotta Tinkle" : "Poop Your Pants")) {
        s.discard.push(meta.eventId);
        return null;
      }
      hero.actionsLeft = Math.max(0, hero.actionsLeft - meta.loss);
      K.log(s, `${hero.name} loses ${meta.loss} action${meta.loss === 1 ? "" : "s"} this turn.`);
      s.discard.push(meta.eventId);
      return null;
    }
    case "lightning_strike": {
      if (!hero || !hero.alive) return "That hero is gone.";
      if (K.afflictionShielded(s, hero, "Lightning Strike")) {
        s.discard.push("lightning_strike");
        return null;
      }
      K.log(s, `Lightning strikes ${hero.name} for 7 hp!`);
      K.applyDamage(s, { kind: "hero", id: hero.id }, 7, "card", null, "Lightning Strike");
      hero.flags.noEquip = true;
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
      hero.flags.extraSlots = (hero.flags.extraSlots || 0) + 2;
      K.log(s, `${hero.name} is now a DEMIGOD — +${hp} hp, +${ba} basic attack damage and +2 upgrade slots.`);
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
    case "dirty_high_roller": {
      if (!hero || !hero.alive) return "That hero is gone.";
      hero.flags.extraSlots = (hero.flags.extraSlots || 0) + 1;
      K.log(s, `${hero.name} gains +1 upgrade slot.`);
      s.discard.push("dirty_high_roller");
      return null;
    }
    case "slot_machine": {
      const chosen = action.choiceKey;
      const owner = meta.ownerId;
      (meta.cards || []).forEach((c) => {
        if (c !== chosen) s.discard.push(c);
      });
      K.log(s, `Slot Machine — ${s.players.find((p) => p.id === owner).name} is given "${cardName(chosen)}".`);
      if (UPGRADE_CATALOG[chosen] || ITEM_CATALOG[chosen]) equipPrompt(K, s, owner, chosen);
      else K.resolveCard(s, chosen, s.players.find((p) => p.id === owner).name);
      return null;
    }
    default:
      return null;
  }
}

// The Celestial Shrine blesses the first character standing on it — whether they
// walk onto it or it appears under them.
function claimShrine(K, s, o, piece) {
  o.used = true;
  piece.flags.shrineImmune = true;
  piece.flags.shrineCursed = true;
  K.log(s, `${piece.name} receives the Celestial Shrine's blessing — immune to enemy tacticals, ultimates and the summons they raise for the rest of the game, but takes +3 damage from basic attacks.`);
  s.objects = s.objects.filter((q) => q.id !== o.id);
}

// board objects (shop, party, shrine, race, healing zone) react when a
// character arrives on their square
export function onEnterBoardObject(K, s, piece) {
  if (!piece.alive || !piece.pos) return;
  (s.objects || []).forEach((o) => {
    if (o.type === "shop" && !(o.usedBy || []).includes(piece.playerId) && piece.pos.x === o.x && piece.pos.y === o.y) {
      o.usedBy = [...(o.usedBy || []), piece.playerId];
      K.log(s, `${piece.name} reaches the Pop-up Shop — 3 cards are drawn.`);
      for (let i = 0; i < 3; i++) {
        const c = K.drawFromDeck(s);
        if (c) K.resolveCard(s, c, piece.name);
      }
    }
    if (o.type === "party" && !(o.usedBy || []).includes(piece.playerId) && piece.pos.x === o.x && piece.pos.y === o.y) {
      o.usedBy = [...(o.usedBy || []), piece.playerId];
      K.log(s, `${piece.name} reaches the Surprise Party!`);
      Object.values(s.heroes).forEach((h) => {
        if (h.alive && h.playerId === piece.playerId) {
          K.heal(s, { kind: "hero", id: h.id }, 5);
          K.addEffect(s, h, { kind: "ba", value: 2 });
        }
      });
    }
    if (o.type === "shrine" && !o.used && piece.pos.x === o.x && piece.pos.y === o.y) {
      claimShrine(K, s, o, piece);
    }
    if (o.type === "race" && !(o.reached || []).includes(piece.playerId) && K.zoneAt(piece.pos.x, piece.pos.y) === o.zone) {
      o.reached = o.reached || [];
      o.reached.push(piece.playerId);
      const hero = s.heroes[piece.id];
      if (hero) {
        const def = K.defOf(s, hero);
        hero.ultimateTokens = def && def.ultimate.cap === null ? hero.ultimateTokens + 1 : def.ultimate.cooldown;
        K.log(s, `${piece.name} wins the Race Against Time for their team — their ultimate is ready!`);
      }
      if (o.reached.length >= s.players.filter((p) => !p.eliminated).length) s.objects = s.objects.filter((q) => q.id !== o.id);
    }
    if (o.type === "healing_zone" && !o.lockLifted && !o.healingOver && K.zoneAt(piece.pos.x, piece.pos.y) === o.zone) {
      if (!(piece.effects || []).some((e) => e.kind === "zoneLock" && e.fromHealZone)) {
        K.heal(s, { kind: piece.kind, id: piece.id }, 4);
        // the lock lasts until a character dies in the zone (or a 6 releases them)
        K.addEffect(s, piece, { kind: "zoneLock", zone: o.zone, fromHealZone: true });
        K.log(s, `${piece.name} reaches the Zone of Healing — +4 hp, but must stay until a hero dies here or they roll a 6.`);
      }
    }
  });
}

// upkeep for timed board events, called when a turn begins
export function boardEventsTurnStart(K, s, player) {
  (s.objects || []).forEach((o) => {
    if (o.untilOwnTurnStartOf === player.id && (o.type === "shop" || o.type === "party" || o.type === "race")) {
      o.expired = true;
    }
    // Zone of Healing: one round of healing and fresh locks, then the zone is inert
    if (o.type === "healing_zone" && !o.healingOver && o.healsUntil === player.id) {
      o.healingOver = true;
      K.log(s, "The Zone of Healing's first round is over — no more healing or new locks. Anyone still locked stays that way until a hero dies in the zone.");
    }
  });
  s.objects = (s.objects || []).filter((o) => !o.expired);
  // Blessed Existence matures 3 rounds after the event
  (s.blessings || []).forEach((b) => {
    if (b.round > s.round) return;
    b.done = true;
    const p = s.players.find((pl) => pl.id === b.playerId);
    if (!p) return;
    const alive = Object.values(s.heroes).filter((h) => h.alive && h.playerId === b.playerId);
    if (alive.length === b.heroes.length) {
      alive.forEach((h) => K.heal(s, { kind: "hero", id: h.id }, 5));
      K.log(s, `Blessed Existence — ${p.name}'s team survived 3 rounds, so every hero heals 5 hp.`);
    } else {
      K.log(s, `Blessed Existence — ${p.name}'s team lost a hero, so the blessing fades.`);
    }
  });
  s.blessings = (s.blessings || []).filter((b) => !b.done);
}

// helpers the engine uses for events that follow-up on later actions
export function applyNegatedAffliction(s, playerId) {
  if (s.negateAffliction && s.negateAffliction[playerId]) {
    s.negateAffliction[playerId] = false;
    return true;
  }
  return false;
}

export function hasShankRevenge(s, playerId) {
  return !!s.shanksRevenge;
}