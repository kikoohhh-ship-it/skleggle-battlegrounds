// Skleggle Battlegrounds — the full Preseason 2 deck.
// Every card in the printed deck is here: 38 Event cards, 62 Upgrade cards and
// 8 Item cards (three copies of each item, twelve Zones of Extinction unless the
// host changes the count). Flip Flop, Blacksmith's Sale and Blacksmith's Present
// were taken out of the deck by request.

import { UPGRADE_CATALOG, ITEM_CATALOG, CARD_COPIES } from "./upgrades.js";

export const EVENT_CATALOG = {
  zoe: {
    id: "zoe",
    type: "event",
    name: "Zone of Extinction",
    allTeams: true,
    text: "Roll to see which zone of the board is eliminated from play. Entering a ZOE does -5hp of damage. Characters who end their turn in the zone take -5hp, doubling every consecutive turn (-5, -10, -20...)."
  },
  blessed_poor: { id: "blessed_poor", type: "event", name: "Blessed are the Poor", text: "Heroes who do not have an upgrade heal for 5hp." },
  banished_incentive: { id: "banished_incentive", type: "event", name: "Banished Incentive", text: "Heroes that are more than 5 spaces away from an ally gain 1 ult token." },
  dirty_high_roller: { id: "dirty_high_roller", type: "event", name: "Dirty High Roller", text: "Choose a hero on your team to get +1 upgrade slot." },
  power_up: { id: "power_up", type: "event", name: "Power-up", text: "Choose one of your characters to gain one of the following attributes for the rest of the game: +3 Basic attack damage, +2 basic attack range, +1 movement, reduce ultimate cooldown by 1." },
  your_lucky_day: { id: "your_lucky_day", type: "event", name: "Your Lucky Day", text: "Remove any number of upgrades from your characters that you no longer want. You must replace them with the first upgrade you see in the deck. Event cards can be ignored during this time." },
  march_of_time: { id: "march_of_time", type: "event", name: "The March of Time", text: "Each hero on your team gets 2 ultimate tokens." },
  prayer_to_gods: { id: "prayer_to_gods", type: "event", name: "Prayer to the gods", text: "All negative afflictions on your team go away. In addition, the next negative affliction that is applied to your team is negated." },
  selfish_deity: { id: "selfish_deity", type: "event", name: "Selfish Deity", text: "Choose a character on your team to be immune to BAs until after your next turn. The character you choose loses -5hp." },
  weight_of_world: { id: "weight_of_world", type: "event", name: "Weight of the World", text: "The hero on your team with the highest basic attack damage takes -5hp." },
  pop_up_shop: { id: "pop_up_shop", type: "event", name: "Pop-up Shop", text: "Roll to see where the shop appears. It appears on the numbered square rolled. Players who get a hero on their team there within 1 turn get to draw 3 cards." },
  sacrifice_to_gods: { id: "sacrifice_to_gods", type: "event", name: "Sacrifice to the gods", text: "You get to choose if this event occurs. Choose a hero on your team to become a demigod. Their allies die. The demigod gets allies' remaining hp, basic attack damage, and +2 upgrade slots." },
  cheat_code: { id: "cheat_code", type: "event", name: "Cheat Code", text: "Draw cards until you get one marked with a star. All events can be ignored during this time. DO NOT IGNORE ZOEs. ALL ZOEs ARE IMMEDIATELY ACTIVATED." },
  surprise_party: { id: "surprise_party", type: "event", name: "Surprise Party", text: "Roll to see where the party appears. It appears on the numbered square rolled. Players who get there within 1 turn get, for all of their heroes: heal 5hp and +2 BA damage." },
  gamblers_paradise: { id: "gamblers_paradise", type: "event", name: "Gambler's Paradise", text: "Roll a die and draw that many cards. Choose 0-2 cards to take. If you take an Event card, it must be used immediately. ZOEs must take place immediately if drawn." },
  gotta_tinkle: { id: "gotta_tinkle", type: "event", name: "Gotta Tinkle", text: "Choose one of your heroes to have 1 less action this turn." },
  poop_your_pants: { id: "poop_your_pants", type: "event", name: "Poop Your Pants", text: "Choose one of your heroes to have 2 less actions this turn." },
  meteor_shower: { id: "meteor_shower", type: "event", name: "Meteor Shower", text: "Meteors rain down on the board. All teams roll to see who got hit by one. If you roll a 2 or below, your team takes -5 damage." },
  slot_machine: { id: "slot_machine", type: "event", name: "Slot Machine", text: "Choose an opponent to draw 3 cards. This opponent chooses which upgrade or item you receive, or which event takes place." },
  lightning_strike: { id: "lightning_strike", type: "event", name: "Lightning Strike", text: "Hits an enemy hero of your choice for -7hp. The character hit is not allowed to equip new upgrades or Items during their next turn." },
  sacred_promise: { id: "sacred_promise", type: "event", name: "Sacred Promise", text: "If the next hero to die is not on your team, then all your heroes heal for +4hp." },
  swap_meet: { id: "swap_meet", type: "event", name: "Swap Meet", text: "Swap 1 upgrade with an enemy hero of your choice." },
  gas_leak: { id: "gas_leak", type: "event", name: "Gas Leak", text: "Roll to determine where the gas leak is active. Odd roll: all odd-numbered zones are affected. Even roll: all even-numbered zones. All characters in those zones take 5 damage." },
  bank_heist: { id: "bank_heist", type: "event", name: "Bank Heist", text: "Pick up the next 3 cards and select 1. If you choose an event card, the event must take place now." },
  orb_of_anomaly: { id: "orb_of_anomaly", type: "event", name: "Orb of Anomaly", text: "Choose one of your heroes to be teleported to a different location on the board. Roll the dice to see where they were teleported to." },
  naturally_gifted: { id: "naturally_gifted", type: "event", name: "Naturally Gifted", text: "All heroes without an upgrade gain +2 BA range for the rest of the game." },
  blessed_existence: { id: "blessed_existence", type: "event", name: "Blessed Existence", text: "If all heroes currently alive on your team survive 3 more rounds, then the whole team heals for 5hp." },
  thunderstorm: { id: "thunderstorm", type: "event", name: "Thunderstorm", text: "Everyone rolls to see if they got struck by lightning. If you roll a 1 or 2, all your heroes take -5hp of damage and they cannot use movement as an action during your next turn." },
  troll_tax: { id: "troll_tax", type: "event", name: "Troll Tax", text: "All starred upgrade cards are sent to the discard pile." },
  orcs_for_hire: { id: "orcs_for_hire", type: "event", name: "Orcs for Hire", text: "Take an upgrade or item from the next hero you basic attack. Give this upgrade or item to whichever character performed the basic attack." },
  grav_fluctuations: { id: "grav_fluctuations", type: "event", name: "Gravitational Fluctuations", text: "For the next turn, heroes who have a movement < 3 spaces now have a movement of 4. Heroes who have movement > 3 spaces now have a movement of 2. Characters with 3 movement still have 3 movement." },
  celestial_shrine: { id: "celestial_shrine", type: "event", name: "Celestial Shrine", text: "A shrine appears on the battlefield. The first character who gets there is immune to enemy tactical and ultimate abilities for the rest of the game, and takes an extra 3 damage from BAs." },
  race_against_time: { id: "race_against_time", type: "event", name: "Race Against Time", text: "Roll to see which zone this event is active in. First hero from each team to get to this zone within 1 turn gets access to their ultimate ability." },
  zone_of_healing: { id: "zone_of_healing", type: "event", name: "Zone of Healing", text: "Roll to see which zone this event is active in. Heroes who get to this zone within 1 turn heal for +4hp, but they must stay in it until 1 hero in the zone dies or until they roll a 6." },
  blood_bounty: { id: "blood_bounty", type: "event", name: "Blood Bounty", text: "First team to kill an enemy character gets to draw a starred upgrade." },
  round_em_up: { id: "round_em_up", type: "event", name: "Round Em Up", text: "Roll to see which zone this event is active in. All heroes teleport to this zone and must remain in it for at least 1 turn. Place characters in the zone in serpentine order starting with the player who drew this card." },
  inequivalent_exchange: { id: "inequivalent_exchange", type: "event", name: "Inequivalent Exchange", text: "The lowest health character and highest health character immediately switch HP." },
  shanks_revenge: { id: "shanks_revenge", type: "event", name: "Shank's Revenge", text: "The next character that is killed becomes a zombie for the team who killed them. They may use the zombie immediately." },
  regenerative_medicine: { id: "regenerative_medicine", type: "event", name: "Regenerative Medicine", text: "Heroes with an upgrade heal for 3hp." }
};

export const CARD_CATALOG = { ...EVENT_CATALOG, ...UPGRADE_CATALOG, ...ITEM_CATALOG };

export const EVENT_IDS = Object.keys(EVENT_CATALOG).filter((id) => id !== "zoe");

export const PENDING_DECK_NOTE =
  "The deck is the complete Preseason 2 deck: every Event card (except Flip Flop, Blacksmith's Sale and Blacksmith's Present), all 62 Upgrade cards and all 8 Item cards (three copies of each item), plus the host's Zone of Extinction count.";

// the physical deck: one of every event and upgrade, three of every item,
// plus the host's Zone of Extinction count
export function buildDeck(zoeCards, excluded) {
  const deck = [];
  // the deck editor can take any card out of the deck entirely
  const skip = new Set(excluded || []);
  // taken out of the deck in the editor, the Zone of Extinction cards stay out
  const count = skip.has("zoe") ? 0 : Math.max(0, Math.min(12, zoeCards === undefined ? 12 : zoeCards));
  for (let i = 0; i < count; i++) deck.push("zoe");
  EVENT_IDS.forEach((id) => {
    if (!skip.has(id)) deck.push(id);
  });
  Object.keys(UPGRADE_CATALOG).forEach((id) => {
    if (!skip.has(id)) deck.push(id);
  });
  Object.keys(ITEM_CATALOG).forEach((id) => {
    if (skip.has(id)) return;
    const copies = CARD_COPIES[id] || 1;
    for (let i = 0; i < copies; i++) deck.push(id);
  });
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = deck[i];
    deck[i] = deck[j];
    deck[j] = t;
  }
  return deck;
}