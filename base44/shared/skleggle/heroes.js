// Skleggle Battlegrounds — hero catalog.
// Stats transcribed from the designer's character cards (attached card images).
// Fields marked provisional were unreadable on the card and need designer confirmation.

const ART = "https://media.base44.com/images/public/user_6ad6aba730f051e84ca3d470/";

export const HEROES = [
  {
    id: "upgrade_master",
    name: "Upgrade Master",
    art: ART + "ec726ba8c_UpgradeMaster.jpg",
    hp: 50,
    movement: 3,
    range: 5,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: {
      name: "Gauntlet of Advancement",
      text: "Apply one of his equipped upgrades to the whole team. Cannot be a starred upgrade."
    },
    tactical: {
      name: "Gambler's Fortune",
      cooldown: 2,
      text: "Draw 3 cards and choose which ones you want to use / become active. Event cards do not have to take place at this time and can be discarded if you choose so."
    },
    ultimate: {
      name: "Gift from the Stars",
      cooldown: 6,
      text: "Draw a starred upgrade."
    }
  },
  {
    id: "monk_clazo",
    name: "Monk Clazo",
    art: ART + "68c1e37b9_MonkClazo2.jpg",
    hp: 45,
    movement: 4,
    range: 3,
    baDamage: { type: "dice", count: 1, mult: 2 },
    armor: 0,
    passive: {
      name: "Zen Mindset",
      text: "Not affected by negative afflictions."
    },
    tactical: {
      name: "Deep Breath",
      cooldown: 3,
      text: "3hp, 8R. Blow wind at enemies pushing them back 5 spaces. If pushed into a building, take -3hp. If blown off the board, -5hp."
    },
    ultimate: {
      name: "Bad Karma",
      cooldown: 5,
      text: "All enemy heroes take damage equal to their current basic attack."
    }
  },
  {
    id: "shank",
    name: "Shank",
    art: ART + "a01ae9d35_Shank.jpg",
    hp: 45,
    movement: 3,
    range: 4,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: {
      name: "Undying Allegiance",
      text: "Summon a zombie every time your team kills an enemy hero. Max 4 controllable characters on his team at a time."
    },
    tactical: {
      name: "Poison Dart",
      cooldown: 2,
      text: "-4hp initially, does an additional -3hp if you roll a 4, 5, or 6. 10R."
    },
    ultimate: {
      name: "Life Exchange",
      cooldown: 6,
      text: "Switch the health of any hero on his team with any enemy hero."
    }
  },
  {
    id: "ramses",
    name: "Ramses",
    art: ART + "8ac2e2306_Ramses.jpg",
    hp: 65,
    movement: 4,
    range: 1,
    baDamage: { type: "fixed", value: 1 },
    armor: 0,
    provisional: {
      field: "range",
      value: 1,
      note: "Ramses' range was unreadable on the card. Provisionally 1 — please confirm."
    },
    passive: {
      name: "Running of the Bulls",
      text: "Basic attacks do not cost an action. You can basic attack multiple times a turn. Cannot damage the same enemy multiple times a turn with basic attacks. His basic attack range cannot be increased."
    },
    tactical: {
      name: "Bucking Bronco",
      cooldown: 3,
      text: "+2 basic attack damage for the rest of the game. This stacks."
    },
    ultimate: {
      name: "RAMping Up",
      cooldown: 5,
      text: "Permanently increase movement by 1."
    }
  },
  {
    id: "valkyrie",
    name: "Valkyrie",
    art: ART + "5afeecc97_Valkyrie.jpg",
    hp: 55,
    movement: 4,
    range: 3,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: {
      name: "Winged Dash",
      text: "+1 movement to team (does not apply to herself or to summons)."
    },
    tactical: {
      name: "Aerial Ascension",
      cooldown: 3,
      text: "Fly anywhere on the board."
    },
    ultimate: {
      name: "Air Taxi",
      cooldown: 6,
      text: "Fly all heroes within 3 spaces of Valkyrie anywhere on the board. They land within 1 space of Valkyrie."
    }
  },
  {
    id: "maggie",
    name: "Maggie",
    art: ART + "7418e2254_Maggie.jpg",
    hp: 55,
    movement: 3,
    range: 10,
    baDamage: { type: "dice", count: 2, mult: 1 },
    armor: 0,
    passive: {
      name: "Metal Gambit Shield",
      text: "Take -3 damage from tacticals. Take -5 damage from ultimates."
    },
    tactical: {
      name: "Titanium Blitz",
      cooldown: 3,
      text: "Whole team does +3 basic attack damage for 1 turn."
    },
    ultimate: {
      name: "Metal Gambit Retaliation",
      cooldown: 1,
      cap: null,
      text: "10R. Damage = amount of ultimate tokens you have x 4. Always available. When she ults, she must use all of her ultimate tokens."
    }
  },
  {
    id: "fernando",
    name: "Fernando",
    art: ART + "c1798856a_Fernando.jpg",
    hp: 50,
    movement: 3,
    range: 5,
    baDamage: { type: "fixed", value: 9 },
    armor: 0,
    passive: {
      name: "Burn It Down",
      text: "Once per game, Fernando can burn down a building, causing it to be removed from the board."
    },
    tactical: {
      name: "Ember Snare",
      cooldown: 2,
      text: "Place a 5x5 square of hot coals within 1 square of him. Enemies take -4hp of damage if within the square when placed, if they start their turn in it, or if they enter it. Allies are unaffected. Lasts until he places a new one."
    },
    ultimate: {
      name: "Firestorm",
      cooldown: 5,
      text: "15hp damage. Range = enemies within 3 squares."
    }
  },
  {
    id: "moji",
    name: "Moji",
    art: ART + "aee3e0d4f_Moji.jpg",
    hp: 50,
    movement: 3,
    range: 8,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: {
      name: "Wallpiercer",
      text: "Can attack through walls."
    },
    tactical: {
      name: "Long Shot",
      cooldown: 3,
      text: "12hp damage, 12R."
    },
    ultimate: {
      name: "Chrono Collapse",
      cooldown: 7,
      text: "Reset all enemies' cooldowns."
    }
  },
  {
    id: "grigri",
    name: "Grigri",
    art: ART + "7124121b1_Grigri.jpg",
    hp: 50,
    movement: 3,
    range: 9,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: {
      name: "Burrow",
      text: "Can move underground, passing through walls, buildings, and other board terrain. After each turn, roll a die. On a 5 or 6, she stays underground until her next turn. While underground, she can't be damaged."
    },
    tactical: {
      name: "Stonewall",
      cooldown: 2,
      text: "10R. Create a stone wall that covers 3 squares. Max 3 at a time. Walls have 10hp."
    },
    ultimate: {
      name: "Earthshatter",
      cooldown: 5,
      text: "Send a ripple of earth 8 spaces in each direction. If hit, enemies are pushed back 3 spaces and take -8hp of damage."
    }
  }
];

export const ZOMBIE_STATS = {
  hp: 15,
  movement: 2,
  range: 1,
  baDamage: { type: "fixed", value: 3 },
  actions: 2,
  note: "Zombie stats are provisional — the rulebook says zombies cannot use items or upgrades and cannot act the turn they are summoned, but does not give their stats. Awaiting designer confirmation."
};