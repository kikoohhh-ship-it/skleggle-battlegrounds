// Skleggle Battlegrounds — Upgrade and Item cards (transcribed from the
// Preseason 2 deck) plus every rule hook they need. The engine calls these
// functions at fixed moments (attacking, being damaged, killing, turn start,
// using an ability); each one returns plain numbers or applies its own effect
// through the shared toolkit, exactly like the ability modules do.
//
// Heroes start with 3 upgrade slots and can carry 1 item. Upgrades are
// permanent for the game; items are single use.

import { noteItemUse } from "./matchStats.js";

export const SLOTS_DEFAULT = 3;
export const MAX_ITEMS = 1;

// starred cards are the ones Troll Tax discards and Blood Bounty / Cheat Code
// look for. The star on the printed card is a graphic, so these are marked by
// the engine's best reading of the deck (see AMBIGUITIES).
const STARRED = [
  "dreams_nightmares",
  "greed",
  "double_strike",
  "overtrained",
  "rule_breaker",
  "blackjack",
  "the_last_dance",
  "dance_with_devil",
  "overcharged",
  "eagle_scout",
  "shanks_scythe",
  "too_cool",
  "double_tap",
  "inspiration",
  "perfect_patient",
  "hide_and_seek",
  "better_luck_next_time",
  "shank_you_very_much",
  "rival",
  "professional_shooter"
];

function U(id, name, text, extra) {
  return { id, type: "upgrade", name, text, starred: STARRED.includes(id), ...(extra || {}) };
}

function I(id, name, text, extra) {
  return { id, type: "item", name, text, ...(extra || {}) };
}

const LIST = [
  U("punch_buggy", "Punch Buggy, No Punch Back", "When damaged, do -2 hp of damage to the attacker."),
  U("scaredy_cat", "Scaredy Cat", "If an enemy is within 5 spaces of you when you attack, you can take movement without it costing an action point."),
  U("dreams_nightmares", "Dreams and Nightmares", "The first time you reach 0 hp: heal for 15 hp, permanently gain +3 BA damage, and discard this upgrade."),
  U("risk_biscuit", "Risk it for the Biscuit", "Every time you are attacked you get to draw an extra card on your next turn."),
  U("battle_forged", "Battle Forged", "Whenever your team kills an enemy hero, heal for 4 hp."),
  U("slayer_leviathans", "Slayer of Leviathans", "+4 basic attack damage to enemies over 20 hp."),
  U("fiery_personality", "Fiery Personality", "Enemies within 3 spaces of this character are burned for -2 hp. Enemies can only be burned once in a given turn."),
  U("summoners_rift", "Summoner's Rift", "+1 BA damage to enemy characters, +3 BA damage to summons."),
  U("shrapnel", "Shrapnel", "If an enemy you basic attack is within 3 spaces of other enemies, the other enemies get hit for ½ the damage."),
  U("far_sighted", "Far-sighted", "+1 basic attack damage for every 2 spaces between you and the enemy you are basic attacking."),
  U("lifelong_learner", "Lifelong Learner", "+1 basic attack damage every time a hero uses their tactical or ultimate ability."),
  U("calming_experience", "Calming Experience", "Immune to anything that could make you miss your turn, or that would cause this character to lose their upgrades."),
  U("no_witnesses", "No Witnesses", "If you basic attack an enemy who is more than 5 spaces away from one of their allies, the attack deals +2 damage."),
  U("longshot", "Longshot", "+2 basic attack range."),
  U("pill_popper", "Pill Popper", "Heal +1 hp every time someone else uses their ultimate."),
  U("stopping_power", "Stopping Power", "Each basic attack gets +3 basic attack damage if you roll a 4, 5, or 6."),
  U("wakeup_call", "Wakeup Call", "Gain 1 ultimate token every time a hero uses their ultimate ability."),
  U("rival", "Rival", "Choose one enemy hero to be your rival: do +3 basic attack damage to them. Once they die, choose a new rival."),
  U("bionic_fear", "Bionic Fear", "Enemies within 2 squares take +2 basic attack damage."),
  U("professional_shooter", "Professional Shooter", "Every time you basic attack, roll a die: on a 5 or 6, draw 2 cards."),
  U("temper_tantrum", "Temper Tantrum", "Above ½ max hp: +2 BA damage. Below ½ max hp: +4 BA damage."),
  U("adrenaline_rush", "Adrenaline Rush", "Above ½ max hp: +1 movement. Below ½ max hp: +3 movement."),
  U("greed", "Greed", "+2 upgrade slots. If your team kills an enemy hero, you can take one of their upgrades."),
  U("big_boned", "Big Boned", "+2 armor."),
  U("ultimate_fan", "Ultimate Fan", "If you die while holding this upgrade, heroes on your team heal +2 hp at the start of their turn for the rest of the game."),
  U("vengeance", "Vengeance", "+2 basic attack damage for every ally that is dead."),
  U("heros_soul", "Hero's Soul", "+1 basic attack damage now, plus +1 for every enemy hero that has died."),
  U("warming_up", "Warming Up", "Gain +1 basic attack damage every time you basic attack. This stacks."),
  U("the_last_dance", "The Last Dance", "If you basic attack an enemy at or below 15 hp, they automatically die if you roll a 4, 5, or 6."),
  U("big_boy_pants", "Put Your Big Boy Pants On", "+5 max hp and heal 5 hp now. Removing it loses the 5 hp and returns to normal max health."),
  U("necromancers_touch", "Necromancer's Touch", "+2 basic attack damage now, plus +1 for every hero that has died."),
  U("too_cool", "Too Cool for School", "Gain 1 ultimate token for every unique enemy you damage each turn."),
  U("vampires_appetite", "Vampire's Appetite", "Gain ¼ of the health you damage an enemy for."),
  U("cub_scout", "Cub Scout Badge", "+1 armor for every upgrade this character has."),
  U("eagle_scout", "Eagle Scout Badge", "+1 basic attack damage and +1 armor for every upgrade this character has."),
  U("stubborn_ox", "As Stubborn as an Ox", "+3 armor when below ½ health."),
  U("stronger_than_looks", "Stronger than you look", "Basic attacks push enemies back 2 spaces."),
  U("prodigy", "Prodigy", "Ultimate cooldown reduced by 1."),
  U("boy_scout", "Boy Scout Badge", "+1 basic attack damage for every upgrade this character has."),
  U("vengeful_shadows", "Vengeful Shadows", "Every time an ally hero reaches 0 hp, gain +1 movement and +3 BA damage. This stacks, and cannot be applied retroactively."),
  U("sore_winner", "Sore Winner", "Do +2 basic attack damage when above ½ hp."),
  U("double_tap", "Double Tap", "If you hit an enemy with a basic attack, you attack them again if you roll a 4, 5, or 6 — free of action points."),
  U("blackjack", "Blackjack", "Each time you BA, roll a die: a 6 doubles the damage."),
  U("running_shoes", "Running Shoes", "+2 movement."),
  U("juggernaut", "Juggernaut", "+8 max hp, heal 8 hp now, -1 movement."),
  U("overtrained", "Overtrained", "Your ultimate and tactical abilities do not cost an action point."),
  U("shanks_prerogative", "Shank's Prerogative", "Every time you kill a summon, it becomes part of your team."),
  U("shanks_scythe", "Shank's Scythe", "+4 BA damage. Heal the lowest-health character on your team by 2 every time your team kills an enemy."),
  U("scatterbrained", "Scatterbrained", "Do ½ BA damage, but damage all enemies within range when you basic attack."),
  U("inspiration", "Inspiration", "When a hero dies you may immediately basic attack without it costing an action point."),
  U("rule_breaker", "Rule Breaker", "Attacks from this character ignore all abilities, events, upgrades or items that prevent enemy characters from being attacked."),
  U("boxing_glove", "Boxing Glove", "Punching does not cost an action."),
  U("bounty_hunter", "Bounty Hunter", "Do +3 BA damage to the enemy hero with the highest BA damage."),
  U("perfect_patient", "Perfect Patient", "Any healing that happens to the hero holding this upgrade is doubled."),
  U("hide_and_seek", "Hide and Seek", "If there are no enemies within 8 spaces of you at the end of your turn, your tactical is available."),
  U("overcharged", "Overcharged", "You may use your ultimate before you have enough tokens: lose 5 hp per missing token."),
  U("better_luck_next_time", "Better Luck Next Time", "Enemies hit with a basic attack discard one ultimate token (not if you hit the same enemy on 2 turns in a row)."),
  U("double_strike", "Double Strike", "Basic attack twice every turn — the attacks must target different enemies, and the second counts as a separate action."),
  U("dig_deeper", "Dig Deeper", "+1 action every turn."),
  U("anger_issues", "Anger Issues", "If you lost health since your last turn, do +2 basic attack damage."),
  U("dance_with_devil", "Dance with the Devil", "Lose ½ of your current hp but do 2x basic attack damage."),
  U("shank_you_very_much", "Shank You Very Much", "Enemy characters your team kills get turned into zombies."),

  I("dig_deep", "Dig Deep", "Get 2 extra actions for 1 turn."),
  I("energy_bar", "Energy Bar", "Get 2x movement for 1 turn."),
  I("stun_gun", "Stun Gun", "When used, the enemy you basic attack misses their next turn."),
  I("chrono_stone", "Chrono Stone", "Gain 2 ultimate tokens."),
  I("shield_of_dishonor", "Shield of Dishonor", "You cannot take basic attack damage until the start of your next turn."),
  I("sigil_of_death", "Sigil of Death", "10R, line of sight: the character hit takes +2 damage from all sources until the start of their next turn."),
  I("chaos_potion", "Chaos Potion", "Double basic attack damage for 1 turn (all buffs are applied before doubling)."),
  I("not_done_yet", "You're Not Done Yet", "Summon a zombie of any dead hero within 1 space of you.")
];

export const UPGRADE_CATALOG = {};
export const ITEM_CATALOG = {};
LIST.forEach((c) => {
  if (c.type === "upgrade") UPGRADE_CATALOG[c.id] = c;
  else ITEM_CATALOG[c.id] = c;
});

export const UPGRADE_IDS = Object.keys(UPGRADE_CATALOG);
export const ITEM_IDS = Object.keys(ITEM_CATALOG);

// how many copies of each card the physical deck holds
export const CARD_COPIES = { dig_deep: 3, energy_bar: 3, stun_gun: 3, chrono_stone: 3, shield_of_dishonor: 3, sigil_of_death: 3, chaos_potion: 3, not_done_yet: 3 };

// ---------------------------------------------------------------- lookups

export function hasUpgrade(piece, id) {
  return !!piece && (piece.upgrades || []).includes(id);
}

// the deck editor can mark any upgrade as starred: the live catalog wins, the
// printed deck is the fallback
export function isStarred(s, cardId) {
  const live = s && s.catalog && s.catalog.cards ? s.catalog.cards[cardId] : null;
  if (live) return !!live.starred;
  const c = UPGRADE_CATALOG[cardId];
  return !!(c && c.starred);
}

// Luminara's Starlit Draw (Oathsmith carries the same passive): every starred
// upgrade drawn from the deck raises the hero's basic attack damage by 2 for the
// rest of the game
const STARLIT_DRAW_HEROES = ["luminara", "oathsmith"];

export function onStarredUpgradeDrawn(K, s, cardId, playerId) {
  if (!UPGRADE_CATALOG[cardId] || !isStarred(s, cardId)) return;
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive || !STARLIT_DRAW_HEROES.includes(h.defId)) return;
    K.addEffect(s, h, { kind: "ba", value: 2 });
    K.log(s, `${h.name}'s Starlit Draw — a starred upgrade was drawn from the deck, so their basic attack damage rises by 2 for the rest of the game.`);
  });
}

export function upgradeCount(piece) {
  return piece && piece.upgrades ? piece.upgrades.length : 0;
}

export function hasItem(hero, id) {
  return !!hero && (hero.items || []).includes(id);
}

export function slots(hero) {
  let n = SLOTS_DEFAULT + ((hero.flags && hero.flags.extraSlots) || 0);
  if (hasUpgrade(hero, "greed")) n += 2;
  return n;
}

export function freeSlot(hero) {
  return slots(hero) - upgradeCount(hero);
}

export function calming(piece) {
  return hasUpgrade(piece, "calming_experience");
}

// zombies (risen by Shank or raised by You're Not Done Yet) never hold upgrades
// or items — they keep only the abilities and tokens they had in life
export function canEquip(piece) {
  const f = (piece && piece.flags) || {};
  return !f.zombified && !f.zombieOf;
}

// is this hero standing within 1 square of a building?
export function nearBuilding(s, pos) {
  if (!pos) return false;
  return (s.buildings || []).some((b) => {
    const dx = Math.max(b.x - pos.x, 0, pos.x - (b.x + b.w - 1));
    const dy = Math.max(b.y - pos.y, 0, pos.y - (b.y + b.h - 1));
    return Math.max(dx, dy) <= 1;
  });
}

// Upgrade Master's Gauntlet of Advancement: the upgrades he can hand to the
// whole team — never a starred one, and never one that needs its own choice or
// charges its holder health.
const GAUNTLET_EXCLUDED = ["rival", "dance_with_devil"];

// Upgrade Master's Gauntlet of Advancement: the upgrade he was just given applies
// to his whole team. The choice is made in the equip prompt, and the team-wide
// upgrade stays in place until he receives a new one and it is switched.
export function canShareWithTeam(s, hero, cardId) {
  if (!hero || hero.defId !== "upgrade_master" || !canEquip(hero)) return false;
  const card = UPGRADE_CATALOG[cardId];
  return !!card && !isStarred(s, cardId) && !GAUNTLET_EXCLUDED.includes(cardId);
}

export function applyTeamUpgrade(K, s, piece, cardId) {
  const card = UPGRADE_CATALOG[cardId];
  if (!card) return "That upgrade is unknown.";
  piece.flags = piece.flags || {};
  const prev = piece.flags.teamUpgrade;
  if (prev && prev !== cardId) {
    Object.values(s.heroes).forEach((h) => {
      if (!h.alive || h.playerId !== piece.playerId || h.id === piece.id) return;
      const shared = (h.flags && h.flags.teamShared) || [];
      if (!shared.includes(prev)) return;
      h.flags.teamShared = shared.filter((c) => c !== prev);
      const i = (h.upgrades || []).lastIndexOf(prev);
      if (i !== -1) h.upgrades.splice(i, 1);
      h.flags.extraSlots = Math.max(0, (h.flags.extraSlots || 0) - 1);
      K.log(s, `"${cardName(prev)}" no longer applies to ${h.name}.`);
    });
  }
  piece.flags.teamUpgrade = cardId;
  let granted = 0;
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive || h.playerId !== piece.playerId || h.id === piece.id || hasUpgrade(h, cardId) || !canEquip(h)) return;
    h.flags = h.flags || {};
    h.upgrades.push(cardId);
    // the shared copy rides along outside the hero's own slots
    h.flags.extraSlots = (h.flags.extraSlots || 0) + 1;
    h.flags.teamShared = (h.flags.teamShared || []).concat([cardId]);
    applyEquipEffect(K, s, h, cardId);
    granted++;
  });
  K.log(
    s,
    `${piece.name}'s Gauntlet of Advancement applies "${card.name}" to the whole team${granted ? ` (${granted} teammate${granted === 1 ? "" : "s"})` : ""} — it takes no upgrade slot and stays until he receives a new upgrade.`
  );
  return null;
}

// ---------------------------------------------------------------- static modifiers

export function moveBonus(hero) {
  if (!hero || hero.kind !== "hero") return 0;
  let m = 0;
  if (hasUpgrade(hero, "running_shoes")) m += 2;
  if (hasUpgrade(hero, "juggernaut")) m -= 1;
  if (hasUpgrade(hero, "adrenaline_rush")) m += hero.hp > hero.maxHp / 2 ? 1 : 3;
  return m;
}

export function rangeBonus(hero) {
  if (!hero || hero.kind !== "hero") return 0;
  return hasUpgrade(hero, "longshot") ? 2 : 0;
}

export function armorBonus(hero, s) {
  if (!hero || hero.kind !== "hero") return 0;
  let a = 0;
  if (hasUpgrade(hero, "big_boned")) a += 2;
  if (hasUpgrade(hero, "cub_scout")) a += upgradeCount(hero);
  if (hasUpgrade(hero, "eagle_scout")) a += upgradeCount(hero);
  if (hasUpgrade(hero, "stubborn_ox") && belowHalf(hero, s)) a += 3;
  return a;
}

// As Stubborn as an Ox reads "below ½ health" — with Hex on the team the hero's
// own health never moves, so the shared vitality pool is what counts
function belowHalf(hero, s) {
  if (s) {
    const pool = Object.values(s.heroes).find((h) => h.alive && h.playerId === hero.playerId && h.defId === "hex");
    if (pool) return pool.hp < pool.maxHp / 2;
  }
  return hero.hp < hero.maxHp / 2;
}

export function ultCostReduce(hero) {
  if (!hero || hero.kind !== "hero") return 0;
  return hasUpgrade(hero, "prodigy") ? 1 : 0;
}

export function extraActions(hero) {
  return hasUpgrade(hero, "dig_deeper") ? 1 : 0;
}

export function freeAbility(hero, kind) {
  if (hasUpgrade(hero, "overtrained")) return true;
  return false;
}

export function freePunch(hero) {
  return hasUpgrade(hero, "boxing_glove");
}

export function doubleHeal(hero) {
  return hasUpgrade(hero, "perfect_patient");
}

export function ignoresProtection(piece) {
  return hasUpgrade(piece, "rule_breaker");
}

export function canOvercharge(piece) {
  return hasUpgrade(piece, "overcharged");
}

export function extraBasicAttackLeft(piece) {
  if (!hasUpgrade(piece, "double_strike")) return false;
  return ((piece.flags && piece.flags.baCount) || 0) < 2;
}

export function incomingBonus(s, target, sourceType) {
  let b = 0;
  (target.effects || []).forEach((e) => {
    if (e.kind === "vuln") b += e.value || 2;
  });
  // Bionic Fear: anyone within 2 squares of an enemy holding it takes +2 from basics
  if (target.kind === "hero" && sourceType === "basic" && target.pos) {
    const feared = Object.values(s.heroes).some(
      (h) =>
        h.alive &&
        h.pos &&
        h.playerId !== target.playerId &&
        hasUpgrade(h, "bionic_fear") &&
        Math.max(Math.abs(h.pos.x - target.pos.x), Math.abs(h.pos.y - target.pos.y)) <= 2
    );
    if (feared) b += 2;
  }
  const shrine = target.flags && target.flags.shrineCursed;
  if (shrine && sourceType === "basic") b += 3;
  // The Architect's Building Bastion: +2 armor next to a building
  if (target.kind === "hero" && target.defId === "architect" && sourceType === "basic" && nearBuilding(s, target.pos)) b -= 2;
  return b;
}

// ---------------------------------------------------------------- attacking

export function baBonus(K, s, hero, target, dist) {
  if (!hero || hero.kind !== "hero") return 0;
  let b = 0;
  const enemiesAlive = Object.values(s.heroes).filter((h) => h.alive && h.playerId !== hero.playerId);
  if (hasUpgrade(hero, "slayer_leviathans") && target && target.kind === "hero" && target.hp > 20) b += 4;
  if (hasUpgrade(hero, "summoners_rift")) {
    if (target && target.kind === "summon") b += 3;
    else if (target && target.kind === "hero") b += 1;
  }
  if (hasUpgrade(hero, "far_sighted") && dist) b += Math.floor(dist / 2);
  if (hasUpgrade(hero, "lifelong_learner")) b += (hero.flags && hero.flags.lifelong) || 0;
  if (hasUpgrade(hero, "no_witnesses") && target && target.kind === "hero") {
    const allies = Object.values(s.heroes).filter((h) => h.alive && h.playerId === target.playerId && h.id !== target.id);
    if (allies.every((a) => K.cheb(a.pos, target.pos) > 5)) b += 2;
  }
  if (hasUpgrade(hero, "stopping_power")) {
    const r = K.roll(s);
    if (r >= 4) {
      b += 3;
      K.log(s, `Stopping Power — rolled ${r}, +3 basic attack damage.`);
    }
  }
  if (hasUpgrade(hero, "rival") && target && hero.flags && hero.flags.rivalId === target.id) {
    b += 3;
    K.log(s, `Rival — ${target.name} is ${hero.name}'s rival, so the blow lands +3 harder.`);
  }
  // Bionic Fear is an aura the TARGET feels — see incomingBonus
  if (hasUpgrade(hero, "temper_tantrum")) b += hero.hp > hero.maxHp / 2 ? 2 : 4;
  if (hasUpgrade(hero, "sore_winner") && hero.hp > hero.maxHp / 2) b += 2;
  if (hasUpgrade(hero, "anger_issues") && hero.flags && (hero.flags.angerActive || hero.flags.lostHealth)) b += 2;
  if (hasUpgrade(hero, "vengeance")) b += 2 * Object.values(s.heroes).filter((h) => h.playerId === hero.playerId && !h.alive).length;
  if (hasUpgrade(hero, "heros_soul")) b += 1 + Object.values(s.heroes).filter((h) => h.playerId !== hero.playerId && !h.alive).length;
  if (hasUpgrade(hero, "necromancers_touch")) b += 2 + Object.values(s.heroes).filter((h) => !h.alive).length;
  if (hasUpgrade(hero, "warming_up")) b += (hero.flags && hero.flags.warming) || 0;
  if (hasUpgrade(hero, "boy_scout")) b += upgradeCount(hero);
  if (hasUpgrade(hero, "eagle_scout")) b += upgradeCount(hero);
  if (hasUpgrade(hero, "shanks_scythe")) b += 4;
  if (hasUpgrade(hero, "vengeful_shadows")) b += 3 * ((hero.flags && hero.flags.vengeful) || 0);
  if (hasUpgrade(hero, "bounty_hunter") && target && target.kind === "hero" && enemiesAlive.length) {
    const top = Math.max(...enemiesAlive.map((e) => K.baValue(e)));
    if (K.baValue(target) === top) b += 3;
  }
  return b;
}

export function baMultiplier(hero, dmg) {
  let d = dmg;
  if (hasUpgrade(hero, "dance_with_devil")) d *= 2;
  if (hasUpgrade(hero, "scatterbrained")) d = Math.floor(d / 2);
  if (hasUpgrade(hero, "blackjack")) {
    // the printed card has you call a lucky number; the engine rolls it for you
    if (K_LAST_ROLL === 6) d *= 2;
  }
  return Math.max(0, Math.floor(d));
}

// baMultiplier has no state access, so the engine hands it the Blackjack die
let K_LAST_ROLL = 0;
export function blackjackRoll(K, s, hero) {
  K_LAST_ROLL = 0;
  if (!hasUpgrade(hero, "blackjack")) return 0;
  const r = K.roll(s);
  K_LAST_ROLL = r;
  if (r === 6) K.log(s, "Blackjack — the lucky number comes up 6! Double damage.");
  return r;
}

// A character's ultimate tokens never climb past what their ultimate costs.
// Maggie banks tokens with no cap (def.ultimate.cap === null).
export function capUltTokens(K, s, hero) {
  if (!hero || hero.kind === "summon") return;
  const def = K && K.defOf ? K.defOf(s, hero) : null;
  if (!def || !def.ultimate || def.ultimate.cap === null) return;
  if (hero.ultimateTokens > def.ultimate.cooldown) hero.ultimateTokens = def.ultimate.cooldown;
}

// Scaredy Cat: attacking with an enemy within 5 spaces offers a free move
function maybeScaredy(K, s, hero) {
  if (!hero || hero.kind !== "hero" || !hero.alive || !hero.pos) return;
  if (!hasUpgrade(hero, "scaredy_cat") || hero.flags.scaredyMove) return;
  if (s.pendingChoice) return;
  const close = K.allPieces(s).some((q) => q.playerId !== hero.playerId && q.pos && K.cheb(q.pos, hero.pos) <= 5);
  if (!close) return;
  K.setOptions(s, {
    type: "options",
    playerId: hero.playerId,
    prompt: `Scaredy Cat: an enemy is within 5 spaces. Take movement without spending an action point?`,
    options: [
      { key: "move", label: "Yes — take the free move" },
      { key: "stay", label: "No, stay put" }
    ],
    meta: { about: "scaredy", heroId: hero.id }
  });
}

// Too Cool for School: one ultimate token per unique enemy damaged this turn
function tooCoolToken(K, s, hero, target) {
  if (!hero || hero.kind !== "hero" || !hasUpgrade(hero, "too_cool") || !target) return;
  hero.flags.tcHits = hero.flags.tcHits || [];
  if (hero.flags.tcHits.includes(target.id)) return;
  hero.flags.tcHits.push(target.id);
  hero.ultimateTokens += 1;
  capUltTokens(K, s, hero);
  K.log(s, `Too Cool for School — ${hero.name} gains 1 ultimate token for damaging a new enemy.`);
}

// a punch damages an enemy too, so it feeds the same upgrade
export function afterPunch(K, s, hero, target) {
  tooCoolToken(K, s, hero, target);
}

// everything that happens after a basic attack lands
export function afterBasicAttack(K, s, hero, target, dmg) {
  if (!hero || hero.kind !== "hero") return;
  if (hasUpgrade(hero, "warming_up")) {
    hero.flags.warming = (hero.flags.warming || 0) + 1;
    K.log(s, `${hero.name} is Warming Up — +${hero.flags.warming} basic attack damage.`);
  }
  // Scaredy Cat asks its question as soon as the attack goes off
  maybeScaredy(K, s, hero);
  tooCoolToken(K, s, hero, target);
  if (!target || !target.alive) return;
  if (hasUpgrade(hero, "better_luck_next_time") && target.kind === "hero" && !K.afflictionImmune(target)) {
    if (hero.flags.blTarget === target.id) {
      hero.flags.blTarget = null;
      K.log(s, `Better Luck Next Time — the same enemy was hit on consecutive turns, so no token is lost.`);
    } else {
      hero.flags.blTarget = target.id;
      target.ultimateTokens = Math.max(0, target.ultimateTokens - 1);
      K.log(s, `${target.name} discards 1 ultimate token (Better Luck Next Time).`);
    }
  }
  if (hasUpgrade(hero, "professional_shooter")) {
    const r = K.roll(s);
    if (r >= 5) {
      K.log(s, `Professional Shooter — rolled ${r}, draw 2 cards!`);
      for (let i = 0; i < 2; i++) {
        const c = K.drawFromDeck(s);
        if (c) K.resolveCard(s, c, hero.name);
      }
    }
  }
  if (hero.flags && hero.flags.stunGun && target.kind === "hero") {
    if (K.afflictionImmune(target)) {
      K.log(s, `${target.name} is immune to negative afflictions — the Stun Gun has no effect.`);
    } else {
      const reduced = hero.flags.stunGun === "half";
      hero.flags.stunGun = false;
      if (reduced) {
        K.addEffect(s, target, { kind: "actionPenalty", value: 2, untilOwnTurnStartOf: target.playerId });
        K.log(s, `${target.name} is zapped by the Stun Gun — 2 fewer actions on their next turn.`);
      } else {
        K.addEffect(s, target, { kind: "stun" });
        K.log(s, `${target.name} is zapped by the Stun Gun and will miss their next turn.`);
      }
    }
  }
  if (hasUpgrade(hero, "stronger_than_looks") && target.pos) {
    const dx = Math.sign(target.pos.x - hero.pos.x);
    const dy = Math.sign(target.pos.y - hero.pos.y);
    if (dx || dy) {
      K.log(s, `Stronger than you look — ${target.name} is pushed back 2 spaces.`);
      K.pushPiece(s, { kind: target.kind, id: target.id }, dx, dy, 2);
    }
  }
  if (hasUpgrade(hero, "shrapnel") && target.pos) {
    K.allPieces(s).forEach((q) => {
      if (q.playerId === hero.playerId || q.id === target.id || !q.pos) return;
      if (K.cheb(q.pos, target.pos) <= 3) {
        K.log(s, `Shrapnel catches ${q.name} for ${Math.floor(dmg / 2)}.`);
        K.applyDamage(s, { kind: q.kind, id: q.id }, Math.floor(dmg / 2), "card", { kind: "hero", id: hero.id }, "Shrapnel");
      }
    });
  }
  if (hasUpgrade(hero, "scatterbrained")) {
    // only enemies the blow could legally reach: inside the hero's basic attack
    // range, in line of sight, and not hidden
    const range = K.effRange(s, hero);
    K.allPieces(s).forEach((q) => {
      if (q.playerId === hero.playerId || q.id === target.id || !q.pos) return;
      if (q.kind === "hero" && q.underground) return;
      if ((q.effects || []).some((e) => e.kind === "invisible")) return;
      if (K.cheb(hero.pos, q.pos) > range) return;
      if (K.losBlocked(s, hero.pos, q.pos, false)) return;
      K.log(s, `Scatterbrained — the blow also reaches ${q.name}.`);
      K.applyDamage(s, { kind: q.kind, id: q.id }, dmg, "basic", { kind: "hero", id: hero.id }, "Scatterbrained");
    });
  }
  if (hasUpgrade(hero, "fiery_personality")) {
    K.allPieces(s).forEach((q) => {
      if (q.playerId === hero.playerId || !q.pos) return;
      if (K.cheb(q.pos, hero.pos) <= 3 && !q.burnedThisTurn) {
        q.burnedThisTurn = true;
        K.log(s, `Fiery Personality burns ${q.name} for 2.`);
        K.applyDamage(s, { kind: q.kind, id: q.id }, 2, "card", { kind: "hero", id: hero.id }, "Fiery Personality");
      }
    });
  }
  if (hasUpgrade(hero, "the_last_dance") && target.kind === "hero" && target.alive && target.hp <= 15) {
    const r = K.roll(s);
    if (r >= 4) {
      K.log(s, `The Last Dance — rolled ${r}, ${target.name} falls.`);
      K.applyDamage(s, { kind: "hero", id: target.id }, target.hp + 1, "card", { kind: "hero", id: hero.id }, "The Last Dance");
    }
  }
  if (hasUpgrade(hero, "double_tap") && target.alive && target.pos) {
    const r = K.roll(s);
    if (r >= 4) {
      K.log(s, `Double Tap — rolled ${r}, ${hero.name} strikes again for free.`);
      K.applyDamage(s, { kind: target.kind, id: target.id }, K.resolveBA(s, hero), "basic", { kind: "hero", id: hero.id }, "Double Tap");
    }
  }
  // Orcs for Hire: the attacker's owner picks which card to take from the victim
  if (hero.flags && hero.flags.orcsHire && target.kind === "hero") {
    hero.flags.orcsHire = false;
    if (!canEquip(hero)) {
      K.log(s, `${hero.name} is a zombie — Orcs for Hire finds nothing it can carry.`);
      return;
    }
    const options = [];
    if (!calming(target) && freeSlot(hero) > 0) {
      (target.upgrades || []).forEach((u) => options.push({ key: u, label: `Upgrade: ${cardName(u)}` }));
    }
    if ((hero.items || []).length < MAX_ITEMS) {
      (target.items || []).forEach((i) => options.push({ key: i, label: `Item: ${cardName(i)}` }));
    }
    if (options.length) {
      options.push({ key: "skip", label: "Take nothing" });
      s.pendingChoice = {
        type: "options",
        playerId: hero.playerId,
        prompt: `Orcs for Hire — choose the card ${hero.name} takes from ${target.name}.`,
        options,
        meta: { about: "orcsHire", heroId: hero.id, targetId: target.id }
      };
      K.log(s, `Orcs for Hire — ${hero.name} may take a card from ${target.name}.`);
    } else {
      K.log(s, `Orcs for Hire — ${target.name} has nothing ${hero.name} can take right now.`);
    }
  }
}

export function applyOrcsHireChoice(K, s, action) {
  const pc = s.pendingChoice;
  s.pendingChoice = null;
  const hero = s.heroes[pc.meta.heroId];
  const victim = s.heroes[pc.meta.targetId];
  if (!hero || !hero.alive) return null;
  if (!canEquip(hero)) return `${hero.name} is a zombie and cannot take cards.`;
  if (action.choiceKey === "skip") {
    K.log(s, `${hero.name} takes nothing${victim ? " from " + victim.name : ""}.`);
    return null;
  }
  if (!victim) return "That hero is gone.";
  if ((victim.upgrades || []).includes(action.choiceKey)) {
    if (freeSlot(hero) <= 0) return `${hero.name} has no free upgrade slot.`;
    victim.upgrades = victim.upgrades.filter((u) => u !== action.choiceKey);
    hero.upgrades.push(action.choiceKey);
    K.log(s, `Orcs for Hire — ${hero.name} takes "${cardName(action.choiceKey)}" from ${victim.name}.`);
    return null;
  }
  if ((victim.items || []).includes(action.choiceKey)) {
    if ((hero.items || []).length >= MAX_ITEMS) return `${hero.name} cannot carry another item.`;
    victim.items = victim.items.filter((i) => i !== action.choiceKey);
    hero.items = hero.items || [];
    hero.items.push(action.choiceKey);
    K.log(s, `Orcs for Hire — ${hero.name} takes the item "${cardName(action.choiceKey)}" from ${victim.name}.`);
    return null;
  }
  return "That card is no longer there.";
}

// ---------------------------------------------------------------- damage taken / dealt

export function onDamageDealt(K, s, attackerRef, amount) {
  if (!attackerRef || attackerRef.kind !== "hero" || amount <= 0) return;
  const a = s.heroes[attackerRef.id];
  if (!a || !a.alive) return;
  if (hasUpgrade(a, "vampires_appetite")) {
    const heal = Math.max(1, Math.floor(amount / 4));
    K.heal(s, { kind: "hero", id: a.id }, heal);
  }
}

export function onDamageTaken(K, s, target, amount, attackerRef, sourceType) {
  if (!target || amount <= 0) return;
  // Punch Buggy, No Punch Back
  if (hasUpgrade(target, "punch_buggy") && attackerRef && (attackerRef.kind === "hero" || attackerRef.kind === "summon")) {
    K.log(s, `Punch Buggy, No Punch Back — ${target.name} hits back for 2.`);
    K.applyDamage(s, attackerRef, 2, "card", { kind: target.kind, id: target.id }, "Punch Buggy, No Punch Back");
  }
  // Risk it for the Biscuit
  if (hasUpgrade(target, "risk_biscuit")) target.flags.riskDraw = (target.flags.riskDraw || 0) + 1;
  // Anger Issues bookkeeping
  target.flags.lostHealth = true;
}

export function preventDeath(K, s, hero) {
  if (!hero || hero.kind !== "hero" || !hasUpgrade(hero, "dreams_nightmares")) return false;
  hero.upgrades = hero.upgrades.filter((u) => u !== "dreams_nightmares");
  hero.hp = Math.min(hero.maxHp, 15);
  K.addEffect(s, hero, { kind: "ba", value: 3 });
  K.log(s, `Dreams and Nightmares! ${hero.name} claws back to ${hero.hp} hp with +3 basic attack damage — the upgrade is spent.`);
  return true;
}

// ---------------------------------------------------------------- kills and deaths

export function onSummonDeath(K, s, summon, attackerRef, deathPos) {
  const killerTeam = killerTeamOf(s, attackerRef);
  if (!killerTeam || killerTeam === summon.playerId) return;
  const killer =
    attackerRef.kind === "hero"
      ? s.heroes[attackerRef.id]
      : Object.values(s.heroes).find((h) => h.alive && h.playerId === killerTeam && hasUpgrade(h, "shanks_prerogative"));
  applyKillRewards(K, s, killerTeam);
  if (!killer || !killer.alive || !hasUpgrade(killer, "shanks_prerogative")) return;
  // the conquered summon joins at FULL health
  summon.alive = true;
  summon.hp = summon.maxHp;
  summon.pos = deathPos || { x: 0, y: 0 };
  summon.playerId = killer.playerId;
  summon.ownerId = killer.id;
  K.log(s, `${killer.name}'s Shank's Prerogative turns the slain ${summon.name} to their side at FULL health (${summon.hp} hp).`);
}

// The team of whoever landed the killing blow (hero OR summon — a dog's kill
// still counts for its team).
function killerTeamOf(s, attackerRef) {
  if (!attackerRef || (attackerRef.kind !== "hero" && attackerRef.kind !== "summon")) return null;
  const killer = attackerRef.kind === "hero" ? s.heroes[attackerRef.id] : s.summons[attackerRef.id];
  return killer ? killer.playerId : null;
}

// Battle Forged and Shank's Scythe fire on every kill the team lands, whether
// the fallen character was a hero or a summon.
function applyKillRewards(K, s, killerTeam) {
  if (!killerTeam) return;
  const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === killerTeam);
  team.forEach((h) => {
    if (hasUpgrade(h, "battle_forged")) {
      K.log(s, `Battle Forged — ${h.name} heals 4 hp for the team's kill.`);
      K.heal(s, { kind: "hero", id: h.id }, 4);
    }
    if (hasUpgrade(h, "shanks_scythe")) {
      const lowest = Object.values(s.heroes)
        .filter((q) => q.alive && q.playerId === h.playerId)
        .sort((a, b) => a.hp - b.hp)[0];
      if (lowest) K.heal(s, { kind: "hero", id: lowest.id }, 2);
    }
  });
}

export function onEnemyHeroDeath(K, s, victim, attackerRef) {
  const killerTeam = killerTeamOf(s, attackerRef);
  if (!killerTeam || killerTeam === victim.playerId) return;
  const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === killerTeam);
  applyKillRewards(K, s, killerTeam);
  // Greed: choose one of the dead hero's upgrades to take
  const greedy = team.find((h) => hasUpgrade(h, "greed") && freeSlot(h) > 0);
  if (greedy && (victim.upgrades || []).length && !calming(victim) && !s.pendingChoice) {
    const cards = [...victim.upgrades];
    const options = cards.map((u, i) => ({ key: String(i), label: cardName(u) }));
    options.push({ key: "skip", label: "Let them be lost" });
    s.pendingChoice = {
      type: "options",
      playerId: killerTeam,
      prompt: `Greed — ${greedy.name} may take one of the fallen ${victim.name}'s upgrades. Which one?`,
      options,
      meta: { about: "greed", heroId: greedy.id, cards, victimName: victim.name }
    };
    K.log(s, `Greed — ${victim.name}'s upgrades are up for grabs; ${greedy.name} chooses one.`);
  }
  // Rival: pick a new one when the marked hero dies
  team.forEach((h) => {
    if (hasUpgrade(h, "rival") && h.flags.rivalId === victim.id) {
      h.flags.rivalId = null;
      const next = Object.values(s.heroes).find((q) => q.alive && q.playerId !== h.playerId);
      if (next) {
        h.flags.rivalId = next.id;
        K.log(s, `${h.name}'s Rival is now ${next.name}.`);
      }
    }
  });
  // Blood Bounty: the first team to kill an enemy hero draws the next starred
  // upgrade off the top of the deck — the deck decides which one, not the player
  if (s.bloodBountyTeam && !s.pendingChoice) {
    s.bloodBountyTeam = null;
    const hero = team[0];
    if (hero) {
      K.log(s, `Blood Bounty is claimed by ${hero.name}'s team — they draw from the deck until a starred upgrade turns up.`);
      let found = null;
      let guard = 0;
      while (guard++ < 60) {
        const c = K.drawFromDeck(s);
        if (!c) break;
        if (isStarred(s, c)) {
          found = c;
          break;
        }
        s.discard.push(c);
        K.log(s, `"${cardName(c)}" is not starred — it goes to the discard pile.`);
      }
      if (found) equipPrompt(K, s, killerTeam, found);
      else K.log(s, "No starred upgrade turned up — the deck is exhausted.");
    }
  }
}

// Inspiration: when a hero dies, every teammate holding the upgrade is spurred
// into a free basic attack. Each one asks for a target in range and line of
// sight (one prompt at a time — the rest wait their turn).
function inspirationTargets(K, s, hero) {
  const range = K.effRange(s, hero);
  return K.allPieces(s).filter(
    (q) =>
      q.alive &&
      q.pos &&
      q.playerId !== hero.playerId &&
      !(q.kind === "hero" && q.underground) &&
      !(q.effects || []).some((e) => e.kind === "invisible" || e.kind === "baImmune") &&
      K.cheb(hero.pos, q.pos) <= range &&
      !K.losBlocked(s, hero.pos, q.pos, false)
  );
}

function promptInspiration(K, s, hero) {
  const targets = inspirationTargets(K, s, hero);
  if (!targets.length) {
    K.log(s, `${hero.name} is inspired — but no enemy is within range and line of sight.`);
    return false;
  }
  s.pendingChoice = {
    type: "options",
    playerId: hero.playerId,
    prompt: `${hero.name} is inspired! Choose a character within basic attack range and line of sight to strike — it costs no action point.`,
    options: targets
      .map((t) => ({ key: t.kind + ":" + t.id, label: `${t.name} (${t.hp} hp)` }))
      .concat([{ key: "skip", label: "Hold the attack" }]),
    meta: { about: "inspiration", heroId: hero.id }
  };
  K.log(s, `${hero.name} is INSPIRED — a free basic attack is waiting.`);
  return true;
}

export function queueInspiration(K, s, hero) {
  if (!hero || !hero.alive || !hero.pos) return;
  s.inspoQueue = s.inspoQueue || [];
  if (s.pendingChoice || s.inspoQueue.length) {
    if (!s.inspoQueue.includes(hero.id)) s.inspoQueue.push(hero.id);
    return;
  }
  promptInspiration(K, s, hero);
}

// the next inspired teammate gets their prompt once the last one is answered
export function nextInspiration(K, s) {
  s.inspoQueue = s.inspoQueue || [];
  while (s.inspoQueue.length) {
    const hero = s.heroes[s.inspoQueue.shift()];
    if (!hero || !hero.alive || !hero.pos) continue;
    if (promptInspiration(K, s, hero)) return;
  }
}

export function onAllyDeath(K, s, dead, deathPos) {
  if (!dead || dead.kind !== "hero") return;
  // remember the tokens the hero died holding — You're Not Done Yet's zombie inherits them
  dead.flags = dead.flags || {};
  dead.flags.deathTokens = { tactical: dead.tacticalTokens || 0, ultimate: dead.ultimateTokens || 0 };
  const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === dead.playerId && h.id !== dead.id);
  team.forEach((h) => {
    if (hasUpgrade(h, "vengeful_shadows")) {
      h.flags.vengeful = (h.flags.vengeful || 0) + 1;
      h.movement += 1;
      K.log(s, `Vengeful Shadows — ${h.name} gains +1 movement and +3 BA damage (stack ${h.flags.vengeful}).`);
    }
    if (hasUpgrade(h, "inspiration")) queueInspiration(K, s, h);
  });
  // Ultimate Fan keeps healing the team from beyond the grave
  team.forEach((h) => {
    if (hasUpgrade(dead, "ultimate_fan")) {
      const p = s.players.find((pl) => pl.id === dead.playerId);
      if (p) {
        p.fanHeal = 2;
        K.log(s, `Ultimate Fan — ${dead.name}'s team heals 2 hp at the start of each of their turns for the rest of the game.`);
      }
    }
  });
  // Sacred Promise
  const owner = s.sacredPromiseTeam;
  if (owner && owner !== dead.playerId) {
    s.sacredPromiseTeam = null;
    const team2 = Object.values(s.heroes).filter((h) => h.alive && h.playerId === owner);
    team2.forEach((h) => K.heal(s, { kind: "hero", id: h.id }, 4));
    K.log(s, `Sacred Promise kept — the team heals 4 hp each.`);
  } else if (owner === dead.playerId) {
    s.sacredPromiseTeam = null;
    K.log(s, "Sacred Promise is broken — the next hero to die was on the promise-keeper's team.");
  }
  // Zone of Healing locks are released when a hero dies inside the zone
  const fallenAt = deathPos || dead.pos;
  (s.objects || []).forEach((o) => {
    if (o.type !== "healing_zone" || !fallenAt || !o.zone || o.lockLifted) return;
    if (K.zoneAt(fallenAt.x, fallenAt.y) === o.zone) {
      K.log(s, `A hero has died in the Zone of Healing — everyone may leave it now.`);
      o.lockLifted = true;
      Object.values(s.heroes).forEach((h) => {
        if (h.alive) h.effects = (h.effects || []).filter((e) => !(e.kind === "zoneLock" && e.fromHealZone));
      });
    }
  });
}

// ---------------------------------------------------------------- turn hooks

export function onOwnTurnStart(K, s, hero, playerId) {
  // Anger Issues looks back at the health lost since this hero's last turn
  hero.flags.angerActive = !!hero.flags.lostHealth;
  hero.flags.lostHealth = false;
  hero.flags.tcHits = [];
  hero.burnedThisTurn = false;
  if (hero.flags.riskDraw > 0) {
    const n = hero.flags.riskDraw;
    hero.flags.riskDraw = 0;
    for (let i = 0; i < n; i++) {
      const c = K.drawFromDeck(s);
      if (c) K.resolveCard(s, c, hero.name);
    }
    K.log(s, `Risk it for the Biscuit — ${hero.name} draws ${n} extra card${n === 1 ? "" : "s"}.`);
  }
  const p = s.players.find((pl) => pl.id === hero.playerId);
  if (p && p.fanHeal) K.heal(s, { kind: "hero", id: hero.id }, p.fanHeal);
  // Zone of Healing: roll a 6 to be released
  if (hero.effects && hero.effects.some((e) => e.kind === "zoneLock" && e.fromHealZone)) {
    const r = K.roll(s);
    if (r === 6) {
      hero.effects = hero.effects.filter((e) => !(e.kind === "zoneLock" && e.fromHealZone));
      K.log(s, `${hero.name} rolls a 6 and may leave the Zone of Healing.`);
    }
  }
}

export function endOfTurn(K, s, player) {
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive || h.playerId !== player.id) return;
    h.flags.scaredyMove = false;
    if (hasUpgrade(h, "hide_and_seek")) {
      if (hasUpgrade(h, "calming_experience")) return;
      const close = K.allPieces(s).some((q) => q.playerId !== h.playerId && h.pos && q.pos && K.cheb(q.pos, h.pos) <= 8);
      if (!close) {
        const def = K.defOf(s, h);
        h.tacticalUsed = false;
        if (def) h.tacticalTokens = Math.max(h.tacticalTokens, def.tactical.cooldown);
        K.log(s, `Hide and Seek — ${h.name}'s tactical is ready again.`);
      }
    }
  });
}

// ---------------------------------------------------------------- ultimate hooks

export function onUltimateUsed(K, s, user) {
  Object.values(s.heroes).forEach((h) => {
    if (!h.alive) return;
    if (hasUpgrade(h, "lifelong_learner")) h.flags.lifelong = (h.flags.lifelong || 0) + 1;
    if (hasUpgrade(h, "wakeup_call")) {
      h.ultimateTokens += 1;
      capUltTokens(K, s, h);
      K.log(s, `Wakeup Call — ${h.name} gains 1 ultimate token.`);
    }
    if (hasUpgrade(h, "pill_popper") && h.id !== user.id) K.heal(s, { kind: "hero", id: h.id }, 1);
  });
}

export function payOvercharge(K, s, hero, missing) {
  if (missing <= 0) return;
  if (!canOvercharge(hero)) return;
  K.log(s, `Overcharged — ${hero.name} pays ${5 * missing} hp for the missing token${missing === 1 ? "" : "s"}.`);
  K.applyDamage(s, { kind: "hero", id: hero.id }, 5 * missing, "card", null, "Overcharged");
}

// ---------------------------------------------------------------- equipping

export function cardName(cardId) {
  const c = UPGRADE_CATALOG[cardId] || ITEM_CATALOG[cardId];
  return c ? c.name : cardId;
}

// hand an upgrade to a hero: at their limit they pick which equipped upgrade
// they throw away to make room for the new one
export function giveUpgrade(K, s, hero, cardId) {
  hero.upgrades = hero.upgrades || [];
  if (freeSlot(hero) <= 0) {
    s.pendingChoice = {
      type: "options",
      playerId: hero.playerId,
      prompt: `${hero.name} already holds ${upgradeCount(hero)}/${slots(hero)} upgrades — choose which one to discard for "${cardName(cardId)}".`,
      options: [
        ...hero.upgrades.map((u, i) => ({ key: String(i), label: cardName(u) })),
        { key: "cancel", label: "Cancel — keep the current upgrades" }
      ],
      meta: { about: "equipSwap", heroId: hero.id, cardId }
    };
    K.log(s, `${hero.name} is at their upgrade limit — pick an upgrade to discard for "${cardName(cardId)}".`);
    return;
  }
  hero.upgrades.push(cardId);
  applyEquipEffect(K, s, hero, cardId);
}

export function applyEquipSwapChoice(K, s, action) {
  const pc = s.pendingChoice;
  const hero = s.heroes[pc.meta.heroId];
  s.pendingChoice = null;
  if (!hero || !hero.alive) return "That hero is gone.";
  if (action.choiceKey === "cancel") {
    // the new upgrade is given up: the hero keeps their three upgrades
    s.discard.push(pc.meta.cardId);
    K.log(s, `${hero.name} keeps their upgrades — "${cardName(pc.meta.cardId)}" goes to the discard pile.`);
    return null;
  }
  const dropped = (hero.upgrades || [])[Number(action.choiceKey)];
  if (dropped === undefined) return "That upgrade is no longer equipped.";
  hero.upgrades.splice(Number(action.choiceKey), 1);
  s.discard.push(dropped);
  K.log(s, `${hero.name} discards "${cardName(dropped)}" to make room for "${cardName(pc.meta.cardId)}".`);
  hero.upgrades.push(pc.meta.cardId);
  applyEquipEffect(K, s, hero, pc.meta.cardId);
  return null;
}

// Irina's Pickpocket: the successful roll lets her owner pick which of the
// victim's upgrades she takes
export function applyIrinaStealChoice(K, s, action) {
  const pc = s.pendingChoice;
  const thief = s.heroes[pc.meta.thiefId];
  const victim = s.heroes[pc.meta.victimId];
  s.pendingChoice = null;
  if (!thief || !thief.alive) return "Irina is no longer on the board.";
  if (!victim || !victim.alive) return "The target is gone.";
  const card = (victim.upgrades || [])[Number(action.choiceKey)];
  if (card === undefined) return "That upgrade is no longer there.";
  victim.upgrades.splice(Number(action.choiceKey), 1);
  K.log(s, `${thief.name} steals "${cardName(card)}" from ${victim.name}!`);
  giveUpgrade(K, s, thief, card);
  return null;
}

export function equipPrompt(K, s, playerId, cardId) {
  const card = UPGRADE_CATALOG[cardId] || ITEM_CATALOG[cardId];
  if (!card) {
    s.discard.push(cardId);
    return;
  }
  const isUpgrade = card.type === "upgrade";
  const heroes = Object.values(s.heroes).filter((h) => h.alive && h.playerId === playerId && canEquip(h));
  // an upgrade or an item may go to a hero at their limit too — they swap one out
  const able = heroes;
  K.log(s, `${card.type === "upgrade" ? "Upgrade" : "Item"} drawn: "${card.name}" — ${card.text}`);
  if (!able.length) {
    s.discard.push(cardId);
    K.log(s, `No character can take "${card.name}", so it goes to the discard pile.`);
    return;
  }
  const options = able.map((h) => ({
    key: h.id,
    label: isUpgrade
      ? `${h.name} (${upgradeCount(h)}/${slots(h)} upgrades${freeSlot(h) > 0 ? "" : " — swap one out"})`
      : `${h.name} (${(h.items || []).length}/${MAX_ITEMS} items${(h.items || []).length >= MAX_ITEMS ? " — swap one out" : ""})`
  }));
  // Upgrade Master decides right here whether the upgrade applies to his team
  able.forEach((h) => {
    if (!canShareWithTeam(s, h, cardId)) return;
    const prev = h.flags && h.flags.teamUpgrade;
    const swap = prev && prev !== cardId ? ` — replaces "${cardName(prev)}" team-wide` : "";
    options.push({ key: h.id + "|team", label: `${h.name} — apply "${card.name}" to the whole team${swap}` });
  });
  options.push({ key: "discard", label: "Send it to the discard pile" });
  let prompt = `${card.name} — ${card.text} Who takes it?`;
  if (isUpgrade && able.some((h) => h.defId === "upgrade_master") && isStarred(s, cardId)) {
    prompt += " A starred upgrade can never be applied to Upgrade Master's whole team.";
  }
  s.pendingChoice = {
    type: "options",
    playerId,
    prompt,
    options,
    meta: { about: "equip", cardId }
  };
}

export function applyEquipChoice(K, s, action) {
  const pc = s.pendingChoice;
  const cardId = pc.meta.cardId;
  const card = UPGRADE_CATALOG[cardId] || ITEM_CATALOG[cardId];
  s.pendingChoice = null;
  if (action.choiceKey === "discard") {
    s.discard.push(cardId);
    K.log(s, `"${card.name}" goes to the discard pile.`);
    return null;
  }
  // "…|team" is Upgrade Master applying the upgrade to his whole team
  const teamWide = typeof action.choiceKey === "string" && action.choiceKey.endsWith("|team");
  const heroId = teamWide ? action.choiceKey.slice(0, -5) : action.choiceKey;
  const hero = s.heroes[heroId];
  if (!hero || !hero.alive) return "That hero is gone.";
  if (!canEquip(hero)) return `${hero.name} is a zombie and cannot take upgrades or items.`;
  if (card.type === "upgrade") {
    if (teamWide && !canShareWithTeam(s, hero, cardId)) return "That upgrade cannot be applied to the whole team.";
    giveUpgrade(K, s, hero, cardId);
    if (teamWide) applyTeamUpgrade(K, s, hero, cardId);
  } else {
    // the new item takes the slot: whatever the character already carries is
    // discarded to make room for it
    hero.items = hero.items || [];
    while (hero.items.length >= MAX_ITEMS) {
      const dropped = hero.items.shift();
      s.discard.push(dropped);
      if (hero.flags && hero.flags.itemReuse === dropped) hero.flags.itemReuse = null;
      K.log(s, `${hero.name} discards "${cardName(dropped)}" to make room.`);
    }
    hero.items.push(cardId);
    K.log(s, `${hero.name} takes the item "${card.name}".`);
  }
  return null;
}

function applyEquipEffect(K, s, hero, cardId) {
  if (cardId === "big_boy_pants") {
    hero.maxHp += 5;
    hero.hp += 5;
  }
  if (cardId === "juggernaut") {
    hero.maxHp += 8;
    hero.hp += 8;
  }
  if (cardId === "dance_with_devil") {
    hero.hp = Math.max(1, Math.ceil(hero.hp / 2));
    K.log(s, `${hero.name} pays half their health to the devil — now ${hero.hp} hp, but double basic attack damage.`);
  }
  if (cardId === "rival") {
    const enemies = Object.values(s.heroes).filter((h) => h.alive && h.playerId !== hero.playerId);
    if (enemies.length) {
      s.pendingChoice = {
        type: "options",
        playerId: hero.playerId,
        prompt: `Rival — who is ${hero.name}'s rival (+3 basic attack damage against them)?`,
        options: enemies.map((e) => ({ key: e.id, label: `${e.name} (${e.hp} hp)` })),
        meta: { about: "rival", heroId: hero.id }
      };
      K.log(s, `${hero.name} takes the upgrade "${UPGRADE_CATALOG[cardId].name}".`);
      return;
    }
  }
  // Dig Deeper: the extra action applies to this turn as well when the card is
  // picked up mid-turn
  if (cardId === "dig_deeper" && s.turn && s.players[s.turn.playerIndex] && s.players[s.turn.playerIndex].id === hero.playerId) {
    hero.actionsLeft += 1;
    K.log(s, `${hero.name} digs deeper — +1 action this turn too.`);
  }
  K.log(s, `${hero.name} equips "${UPGRADE_CATALOG[cardId].name}" (${upgradeCount(hero)}/${slots(hero)} slots).`);
}

export function applyRivalChoice(K, s, action) {
  const pc = s.pendingChoice;
  const hero = s.heroes[pc.meta.heroId];
  const target = s.heroes[action.choiceKey];
  s.pendingChoice = null;
  if (!hero || !target) return "That hero is gone.";
  hero.flags.rivalId = target.id;
  K.log(s, `${hero.name}'s Rival is ${target.name} — +3 basic attack damage against them.`);
  return null;
}

// ---------------------------------------------------------------- items

// items that need a target ask for one before resolving
export function itemNeedsTarget(itemId) {
  return itemId === "sigil_of_death" || itemId === "not_done_yet";
}

// Old Man Jenkins' Frugal Gear: his team's gear survives its first use and can
// be used once more, with the weaker effects listed in consumeItem.
const FRUGAL_ITEMS = ["dig_deep", "energy_bar", "stun_gun", "chrono_stone", "shield_of_dishonor", "chaos_potion"];

export function jenkinsOnTeam(s, hero) {
  return Object.values(s.heroes).some((h) => h.alive && h.playerId === hero.playerId && h.defId === "old_man_jenkins");
}

// One use per item each turn — the gear is ready again at the owner's next turn.
export function itemReady(hero, itemId) {
  return !(((hero.flags && hero.flags.itemsUsedThisTurn) || []).includes(itemId));
}

export function markItemUsed(hero, itemId) {
  hero.flags = hero.flags || {};
  hero.flags.itemsUsedThisTurn = hero.flags.itemsUsedThisTurn || [];
  if (!hero.flags.itemsUsedThisTurn.includes(itemId)) hero.flags.itemsUsedThisTurn.push(itemId);
}

export function consumeItem(K, s, action) {
  const hero = s.heroes[action.pieceId];
  if (!hero || !hero.alive) return "That hero is not on the board.";
  if (hero.playerId !== action.playerId) return "That character is not on your team.";
  const itemId = action.itemId;
  if (!hasItem(hero, itemId)) return "That character is not carrying that item.";
  const item = ITEM_CATALOG[itemId];
  if (!item) return "Unknown item.";
  if (itemNeedsTarget(itemId) && !action.targetId && !action.pos) {
    if (itemId === "sigil_of_death") {
      const targets = K.allPieces(s).filter(
        (q) =>
          q.playerId !== hero.playerId &&
          q.alive &&
          q.pos &&
          (q.kind === "hero" || q.kind === "summon") &&
          K.cheb(hero.pos, q.pos) <= 10 &&
          !K.losBlocked(s, hero.pos, q.pos, false)
      );
      if (!targets.length) return "No enemy in line of sight is within 10 spaces for the Sigil of Death.";
      s.pendingChoice = {
        type: "options",
        playerId: hero.playerId,
        prompt: "Sigil of Death — choose a character in line of sight within 10 spaces to mark (+2 damage from all sources until the start of their next turn).",
        options: targets.map((t) => ({ key: t.kind + ":" + t.id, label: `${t.name} (${t.hp} hp)` })),
        meta: { about: "itemTarget", heroId: hero.id, itemId }
      };
      return null;
    }
    const dead = Object.values(s.heroes).filter((h) => !h.alive && h.flags && h.flags.wasHero);
    const deadAny = Object.values(s.heroes).filter((h) => !h.alive && !h.flags.zombified);
    const pool = deadAny.length ? deadAny : dead;
    if (!pool.length) return "No hero has died yet — there is no zombie to raise.";
    s.pendingChoice = {
      type: "options",
      playerId: hero.playerId,
      prompt: "You're Not Done Yet — choose the dead hero to raise as a zombie beside you.",
      options: pool.map((t) => ({ key: t.id, label: t.name })),
      meta: { about: "itemTarget", heroId: hero.id, itemId }
    };
    return null;
  }
  hero.flags = hero.flags || {};
  // an item can only be used once per turn
  if (!itemReady(hero, itemId)) return `${item.name} was already used this turn — it can be used again on your next turn.`;
  markItemUsed(hero, itemId);
  // the end-of-game breakdown counts a use, never an equip
  noteItemUse(s, hero, itemId);
  // Frugal Gear: with Jenkins on the team the gear stays in hand for one more,
  // weaker use instead of going straight to the discard pile
  const frugal = FRUGAL_ITEMS.includes(itemId) && jenkinsOnTeam(s, hero);
  const second = frugal && hero.flags.itemReuse === itemId;
  if (frugal && !second) {
    hero.flags.itemReuse = itemId;
  } else {
    hero.items = (hero.items || []).filter((i) => i !== itemId);
    s.discard.push(itemId);
    hero.flags.itemReuse = null;
  }
  K.log(s, `${hero.name} uses "${item.name}"${second ? " a second time" : ""} — ${item.text}`);
  switch (itemId) {
    case "dig_deep":
      hero.actionsLeft += second ? 1 : 2;
      K.log(s, `${hero.name} gains ${second ? "1 extra action" : "2 extra actions"}.`);
      return null;
    case "energy_bar":
      if (second) K.addEffect(s, hero, { kind: "moveMultCeil", value: 1.5, untilOwnTurnStartOf: hero.playerId });
      else K.addEffect(s, hero, { kind: "moveMult", value: 2, untilOwnTurnStartOf: hero.playerId });
      return null;
    case "chrono_stone":
      hero.ultimateTokens += second ? 1 : 2;
      capUltTokens(K, s, hero);
      K.log(s, `${hero.name} gains ${second ? "1 ultimate token" : "2 ultimate tokens"}.`);
      return null;
    case "shield_of_dishonor":
      if (second) K.addEffect(s, hero, { kind: "baResist", untilOwnTurnStartOf: hero.playerId });
      else K.addEffect(s, hero, { kind: "baImmune", untilOwnTurnStartOf: hero.playerId });
      return null;
    case "chaos_potion":
      if (second) K.addEffect(s, hero, { kind: "baMult", value: 1.5, untilOwnTurnStartOf: hero.playerId });
      else K.addEffect(s, hero, { kind: "baX2", untilOwnTurnStartOf: hero.playerId });
      return null;
    case "stun_gun":
      hero.flags.stunGun = second ? "half" : true;
      K.log(
        s,
        second
          ? `${hero.name} readies the Stun Gun again — the next enemy they basic attack loses 2 actions on their next turn.`
          : `${hero.name} readies the Stun Gun — the next enemy they basic attack misses their next turn.`
      );
      return null;
    case "sigil_of_death": {
      const [kind, id] = String(action.targetId || "").split(":");
      const target = K.getPiece(s, kind, id);
      if (!target || !target.alive) return "That target is gone.";
      if (K.cheb(hero.pos, target.pos) > 10) return "That target is out of range (10R).";
      if (K.losBlocked(s, hero.pos, target.pos, false)) return "No line of sight to that target.";
      // the mark lasts until the start of the marked character's own turn
      K.addEffect(s, target, { kind: "vuln", value: 2, untilOwnTurnStartOf: target.playerId });
      K.log(s, `${target.name} is marked by the Sigil of Death — +2 damage from all sources until the start of their turn.`);
      return null;
    }
    case "not_done_yet": {
      const dead = s.heroes[action.targetId];
      if (!dead) return "That hero is no longer available.";
      const spot = K.randomFreeNear(s, hero.pos, 1, true) || hero.pos;
      const tokens = (dead.flags && dead.flags.deathTokens) || { tactical: dead.tacticalTokens || 0, ultimate: dead.ultimateTokens || 0 };
      // the zombie is a full character of the dead hero: their passive, tactical
      // and ultimate all work, and it carries the tokens they died holding
      const id = "h" + s.nextId++;
      s.heroes[id] = {
        id,
        kind: "hero",
        alive: true,
        defId: dead.defId,
        playerId: hero.playerId,
        name: `${dead.name} (zombie)`,
        pos: { x: spot.x, y: spot.y },
        hp: 10,
        maxHp: 10,
        movement: dead.movement || 2,
        baDamage: JSON.parse(JSON.stringify(dead.baDamage || { type: "fixed", value: 3 })),
        range: dead.range || 1,
        armor: 0,
        tacticalTokens: tokens.tactical,
        ultimateTokens: tokens.ultimate,
        actionsLeft: 4,
        movesUsed: 0,
        basicAttackUsed: false,
        punchUsed: false,
        baTargets: [],
        itemUsed: false,
        tacticalUsed: false,
        ultimateUsed: false,
        effects: [],
        zoeStreak: 0,
        underground: false,
        upgrades: [],
        items: [],
        dmgFrom: {},
        flags: { zombieOf: dead.id }
      };
      K.log(
        s,
        `A zombie of ${dead.name} claws out of the ground beside ${hero.name} — it keeps ${dead.name}'s passive, tactical and ultimate, with ${tokens.tactical} tactical and ${tokens.ultimate} ultimate token(s), 10 hp and 4 actions.`
      );
      return null;
    }
    default:
      return null;
  }
}

// Greed: the killer's team picks which of the fallen hero's upgrades to take.
// The card is already in the discard pile (the dead hero's gear is swept there),
// so claiming it pulls it back out.
export function applyGreedChoice(K, s, action) {
  const pc = s.pendingChoice;
  const meta = pc.meta || {};
  s.pendingChoice = null;
  const hero = s.heroes[meta.heroId];
  if (!hero || !hero.alive) return "That hero is gone.";
  if (action.choiceKey === "skip") {
    K.log(s, `${hero.name} lets the fallen hero's upgrades go.`);
    return null;
  }
  const cardId = (meta.cards || [])[Number(action.choiceKey)];
  if (!cardId) return "That upgrade is no longer available.";
  if (freeSlot(hero) <= 0) return `${hero.name} has no free upgrade slot.`;
  const at = s.discard.lastIndexOf(cardId);
  if (at >= 0) s.discard.splice(at, 1);
  hero.upgrades.push(cardId);
  applyEquipEffect(K, s, hero, cardId);
  K.log(s, `Greed — ${hero.name} claims "${cardName(cardId)}" from the fallen ${meta.victimName || "hero"}.`);
  return null;
}

export function applyItemTargetChoice(K, s, action) {
  const pc = s.pendingChoice;
  s.pendingChoice = null;
  return consumeItem(K, s, { ...action, pieceId: pc.meta.heroId, itemId: pc.meta.itemId, targetId: action.choiceKey });
}

// ---------------------------------------------------------------- Traitor Joe's Quartermaster
// Before Traitor Joe's turn begins he may rearrange every upgrade and item on
// his team. The arrangement only lasts that turn — when it ends, everyone gets
// their own cards back.

function teamSnapshot(s, playerId) {
  const snap = {};
  Object.values(s.heroes).forEach((h) => {
    if (h.alive && h.playerId === playerId) snap[h.id] = { upgrades: [...(h.upgrades || [])], items: [...(h.items || [])] };
  });
  return snap;
}

function movePrompt(K, s) {
  const qm = s.qm;
  const pc = s.pendingChoice;
  const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === qm.playerId && canEquip(h));
  const options = [];
  team.forEach((h) => {
    (h.upgrades || []).forEach((c, i) => options.push({ key: `u|${h.id}|${i}`, label: `${h.name}: ${cardName(c)}` }));
    (h.items || []).forEach((c, i) => options.push({ key: `i|${h.id}|${i}`, label: `${h.name}: ${cardName(c)} (item)` }));
  });
  options.push({ key: "done", label: "Done rearranging" });
  pc.prompt = "Quartermaster — which card do you want to move?";
  pc.options = options;
  pc.meta = { about: "quartermaster", step: "pick" };
  return null;
}

export function quartermasterPrompt(K, s, player) {
  const joe = Object.values(s.heroes).find((h) => h.alive && h.playerId === player.id && h.defId === "traitor_joe");
  if (!joe) return;
  const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === player.id);
  const cards = team.reduce((n, h) => n + (h.upgrades || []).length + (h.items || []).length, 0);
  if (team.length < 2 || cards < 1) return;
  s.qm = { playerId: player.id, snapshot: teamSnapshot(s, player.id) };
  s.pendingChoice = {
    type: "options",
    playerId: player.id,
    prompt: `${joe.name}'s Quartermaster — rearrange the upgrades and items on your team before the turn begins?`,
    options: [
      { key: "keep", label: "Leave them as they are" },
      { key: "move", label: "Rearrange cards" }
    ],
    meta: { about: "quartermaster", step: "start" }
  };
  K.log(s, `${joe.name}'s Quartermaster offers to rearrange the team's upgrades and items.`);
}

export function applyQuartermasterChoice(K, s, action) {
  const pc = s.pendingChoice;
  const qm = s.qm;
  if (!qm) {
    s.pendingChoice = null;
    return null;
  }
  if (pc.meta.step === "start") {
    if (action.choiceKey === "keep") {
      s.pendingChoice = null;
      s.qm = null;
      K.log(s, "The Quartermaster leaves the team's cards alone.");
      return null;
    }
    return movePrompt(K, s);
  }
  if (pc.meta.step === "pick") {
    if (action.choiceKey === "done") {
      s.pendingChoice = null;
      K.log(s, "The Quartermaster finishes rearranging.");
      return null;
    }
    const [kind, holderId, idxRaw] = action.choiceKey.split("|");
    const holder = s.heroes[holderId];
    const list = holder ? (kind === "u" ? holder.upgrades : holder.items) : null;
    const cardId = list ? list[Number(idxRaw)] : null;
    if (!cardId) {
      s.pendingChoice = null;
      return "That card is gone.";
    }
    const team = Object.values(s.heroes).filter((h) => h.alive && h.playerId === qm.playerId);
    const targets = team.filter((h) => {
      if (h.id === holderId || !canEquip(h)) return false;
      if (kind === "u") return (h.upgrades || []).length + 1 <= slots(h);
      return (h.items || []).length < MAX_ITEMS;
    });
    if (!targets.length) {
      K.log(s, `Nobody else on the team has room for ${cardName(cardId)}.`);
      return movePrompt(K, s);
    }
    pc.prompt = `Quartermaster — who takes ${cardName(cardId)} from ${holder.name}?`;
    pc.options = targets.map((h) => ({ key: `to|${h.id}`, label: h.name })).concat([{ key: "back", label: "Pick a different card" }]);
    pc.meta = { about: "quartermaster", step: "target", kind, holderId, cardId };
    return null;
  }
  if (pc.meta.step === "target") {
    if (action.choiceKey === "back") return movePrompt(K, s);
    const to = s.heroes[action.choiceKey.split("|")[1]];
    const from = s.heroes[pc.meta.holderId];
    const { kind, cardId } = pc.meta;
    if (!to || !from) {
      s.pendingChoice = null;
      return "That hero is gone.";
    }
    const list = kind === "u" ? from.upgrades : from.items;
    const at = list.indexOf(cardId);
    if (at === -1) return movePrompt(K, s);
    list.splice(at, 1);
    if (kind === "u") {
      to.upgrades = to.upgrades || [];
      to.upgrades.push(cardId);
      // Rival's mark travels with the card
      if (cardId === "rival") {
        to.flags.rivalId = from.flags.rivalId || null;
        from.flags.rivalId = null;
      }
    } else {
      to.items = to.items || [];
      to.items.push(cardId);
    }
    K.log(s, `Quartermaster — "${cardName(cardId)}" moves from ${from.name} to ${to.name}.`);
    return movePrompt(K, s);
  }
  s.pendingChoice = null;
  return null;
}

export function revertQuartermaster(K, s, playerId) {
  const qm = s.qm;
  if (!qm || qm.playerId !== playerId) return;
  ["upgrades", "items"].forEach((key) => {
    const team = Object.values(s.heroes).filter((h) => qm.snapshot[h.id]);
    const pool = [];
    team.forEach((h) => (h[key] || []).forEach((c) => pool.push({ c, holder: h.id, used: false })));
    team.forEach((h) => {
      const out = [];
      (qm.snapshot[h.id][key] || []).forEach((c) => {
        const found = pool.find((p) => !p.used && p.c === c);
        if (found) {
          found.used = true;
          out.push(c);
        }
      });
      h[key] = out;
    });
    // cards picked up during the turn stay where they are
    pool.forEach((p) => {
      if (p.used) return;
      const h = s.heroes[p.holder];
      if (h) {
        h[key] = h[key] || [];
        h[key].push(p.c);
      }
    });
  });
  K.log(s, "The Quartermaster's arrangement lapses — every card returns to the hero who began the turn with it.");
  s.qm = null;
}