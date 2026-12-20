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
      text: "Whenever he is given an upgrade, choose whether it applies to his whole team. It stays team-wide until he is given a new upgrade, and only a newly drawn upgrade can switch it. Starred upgrades can never be applied to the team."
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
      text: "Every enemy hero your team kills rises as a zombie on your team: 10 HP, 4 actions per turn, keeping their abilities and tokens. Upgrades and items are discarded and new ones cannot be equipped. Max 4 controllable characters at a time."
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
    range: 0,
    baDamage: { type: "fixed", value: 1 },
    armor: 0,
    passive: {
      name: "Running of the Bulls",
      text: "Basic attacks do not cost an action. You can basic attack multiple times a turn. Cannot damage the same enemy multiple times a turn with basic attacks. His basic attack range cannot be increased. Every basic attack automatically raises his basic attack damage by 1, and he automatically basic attacks any enemy sharing his square."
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
      text: "Fly ALL heroes within 3 spaces of Valkyrie — teammates AND enemies — anywhere on the board. They land within 1 space of Valkyrie."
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
      text: "Can move underground, passing through walls, buildings, and other board terrain. After each turn, roll a die. On a 5 or 6, she stays underground until her next turn. While underground, she can't be damaged. If she surfaces while under a building, she is pushed to the nearest free square."
    },
    tactical: {
      name: "Stonewall",
      cooldown: 2,
      text: "10R. Place wall pieces one square at a time (up to 3 per use) wherever they connect to each other or to your existing walls. Max 3 walls at a time. Each piece has 10 HP."
    },
    ultimate: {
      name: "Earthshatter",
      cooldown: 5,
      text: "Send a ripple of earth 8 spaces in each direction. If hit, enemies are pushed back 3 spaces and take -8hp of damage."
    }
  }
,
  // ---------------------------------------------------------------- 2026 roster expansion
  // Transcribed from the designer's SkleggleLeagueCharacters2026 roster (37 new
  // characters; the 8 roster heroes already in the game keep their entries above,
  // and Maggie is not in the roster). Ability names are provisional placeholders —
  // the roster lists descriptions only. art: null until artwork is provided.
  {
    id: "camo",
    name: "Camo",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/731f71153_generated_e38017b1.png",
    sprite: true,
    hp: 50,
    movement: 4,
    range: 5,
    baDamage: { type: "dice", count: 1, mult: 2 },
    armor: 0,
    passive: { name: "Chameleon Skin", text: "Automatically turns invisible until his next turn every time he loses 12 HP — even outside his turn. No button needed." },
    tactical: { name: "Tongue Grab", cooldown: 2, text: "10R; use tongue to bring an enemy within 1 space." },
    ultimate: { name: "Cloak Ally", cooldown: 4, text: "Make an ally invisible until next turn." }
  },
  {
    id: "ian",
    name: "Ian",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/fe4626212_generated_e8fb06bb.png",
    sprite: true,
    hp: 45,
    movement: 4,
    range: 2,
    baDamage: { type: "fixed", value: 10 },
    armor: 0,
    passive: { name: "Shockwave Punch", text: "When you punch an enemy, characters within 2 spaces of them take 2 damage." },
    tactical: { name: "Sprint", cooldown: 2, text: "Sprint exactly 10 spaces in one straight line — straight or diagonal." },
    ultimate: { name: "Stunning Blow", cooldown: 5, text: "Deal 17 damage; enemy hit misses their next turn; 10R." }
  },
  {
    id: "crazy_eyes",
    name: "Crazy Eyes",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/354f81edb_generated_7323eeb8.png",
    sprite: true,
    hp: 55,
    movement: 3,
    range: 2,
    baDamage: { type: "fixed", value: 12 },
    armor: 0,
    passive: { name: "Bloodlust", text: "When your team kills an enemy hero, tactical and ultimate become available." },
    tactical: { name: "Curse of Wasting", cooldown: 2, text: "Initially deal 5 damage, then 2 damage at the start of the affected hero's turn for the rest of the game; 1R." },
    ultimate: { name: "Frenzy", cooldown: 4, text: "+3 basic attack damage and double movement for 1 turn. Remains active while an enemy is within 10 spaces." }
  },
  {
    id: "rudy",
    name: "Rudy",
    art: null,
    hp: 55,
    movement: 2,
    range: 3,
    baDamage: { type: "dice", count: 1, mult: 3 },
    armor: 0,
    passive: { name: "Stone Frame", text: "Cannot be punched." },
    tactical: { name: "Bulwark", cooldown: 3, text: "Shield self or ally; blocks enemy basic attacks until your next turn." },
    ultimate: { name: "Team Bulwark", cooldown: 5, text: "Team cannot take basic attack damage until after your next turn." }
  },
  {
    id: "the_inspector",
    name: "The Inspector",
    art: null,
    hp: 50,
    movement: 3,
    range: 8,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Field Training", text: "Teammates' ultimate cooldowns are reduced by 1." },
    tactical: { name: "Copycat", cooldown: 2, text: "Repeat the tactical of the enemy you last basic attacked — the last target is shown under your action buttons. Attacking Apollo arms Slip: when attacked before your next turn, you may spend Copycat to try to dodge (4+). Attacking Uno arms Event Cancel: when an event is drawn while Copycat is ready, you may spend it to cancel the event." },
    ultimate: { name: "Flashbang", cooldown: 4, text: "8R grenade; characters within 6 squares cannot use abilities for 1 turn." }
  },
  {
    id: "major_dan",
    name: "Major Dan",
    art: null,
    hp: 50,
    movement: 3,
    range: 14,
    baDamage: { type: "fixed", value: 6 },
    armor: 0,
    passive: { name: "Field Medic", text: "Heal 2 HP at the start of his turn." },
    tactical: { name: "Split Shield", cooldown: 3, text: "Shield self or ally; while shielded, takes half basic attack damage and attacker receives the other half." },
    ultimate: { name: "Rally Cry", cooldown: 5, text: "Heal entire team for 7 HP and remove all negative afflictions." }
  },
  {
    id: "frost",
    name: "Frost",
    art: null,
    hp: 55,
    movement: 2,
    range: 5,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Cold Comfort", text: "Heal 4 HP when an enemy hero dies." },
    tactical: { name: "Summon Blizzard Buddy", cooldown: 2, text: "Summon a Blizzard Buddy within 1 square; maximum 3." },
    ultimate: { name: "Winter's Wrath", cooldown: 6, text: "Deal 10 damage to all enemies; halve their movement for 1 turn." }
  },
  {
    id: "irina",
    name: "Irina",
    art: null,
    hp: 50,
    movement: 4,
    range: 5,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Pickpocket", text: "Each turn, may attempt to steal an enemy upgrade by rolling 6. Rolling 4 or 5 deals 2 damage to target; target must have an upgrade." },
    tactical: { name: "Summon Attack Dog", cooldown: 3, text: "Summon an attack dog; maximum 2." },
    ultimate: { name: "Summon War Elephant", cooldown: 5, text: "Summon a war elephant and ride it: +1 movement and +1 basic attack damage while it lives; every enemy she moves through or lands on takes 6 damage (once each per turn). It collapses after she takes 20 HP of damage." }
  },
  {
    id: "swift_arrow",
    name: "Swift Arrow",
    art: null,
    hp: 50,
    movement: 3,
    range: 10,
    baDamage: { type: "fixed", value: 4 },
    armor: 0,
    passive: { name: "Volley Training", text: "Team gains +1 basic attack range. Swift Arrow's basic attack is a volley: pick up to 3 characters and each takes his normal basic attack damage, for one action." },
    tactical: {
      name: "Triple Shot",
      cooldown: 3,
      text: "Triple basic attack damage; 10R; shoot all 3 arrows at one target.",
      effect: { type: "damage", baMult: 3, range: 10 }
    },
    ultimate: { name: "Campfire", cooldown: 4, text: "Create a campfire teammates can teleport to within 1 square. Only one active; teleport costs 1 action point." }
  },
  {
    id: "old_man_jenkins",
    name: "Old Man Jenkins",
    art: null,
    hp: 50,
    movement: 4,
    range: 3,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: {
      name: "Frugal Gear",
      text: "His team's items can be used twice before discarding. Second use: Dig Deep +1 action, Energy Bar 1.5x movement (rounded up), Stun Gun −2 actions to the target on their next turn, Chrono Stone +1 token, Shield of Dishonor ½ basic attack damage, Chaos Potion 1.5x basic attack, vegetable heals 2."
    },
    tactical: { name: "Fresh Vegetable", cooldown: 2, text: "Give yourself or a teammate a vegetable item (+4 HP) — it fills an item slot and they choose when to eat it." },
    ultimate: { name: "Demolition Shockwave", cooldown: 5, text: "Enemies within 2 spaces of a building take 7 damage; can be damaged by multiple buildings." }
  },
  {
    id: "doppelganger",
    name: "Doppelganger",
    art: null,
    hp: 50,
    movement: 3,
    range: 5,
    baDamage: { type: "fixed", value: 5 },
    armor: 0,
    passive: { name: "Mirror Die", text: "Twice per game roll a die: even doubles basic attack damage for her and clones this turn; odd halves damage dealt." },
    tactical: { name: "Summon Clone", cooldown: 2, text: "Summon a clone within 1 space; maximum 3." },
    ultimate: { name: "Reflection Boost", cooldown: 5, text: "Gain +2 basic attack damage per living clone." }
  },
  {
    id: "apollo",
    name: "Apollo",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/09a8a20d1_generated_70835c6d.png",
    sprite: true,
    hp: 45,
    movement: 4,
    range: 3,
    baDamage: { type: "fixed", value: 11 },
    armor: 0,
    passive: { name: "Iron Fist", text: "Punching deals 5 damage." },
    tactical: { name: "Slip", cooldown: 2, text: "Dodge an attack when rolling 4, 5, or 6; used when an enemy attacks." },
    ultimate: { name: "Wrestling Takedown", cooldown: 4, text: "1R; wrestle an enemy, causing them to miss their next turn." }
  },
  {
    id: "telly",
    name: "Telly",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/c034d7260_generated_1c8ba66e.png",
    sprite: true,
    hp: 50,
    movement: 3,
    range: 11,
    baDamage: { type: "fixed", value: 9 },
    armor: 0,
    passive: { name: "Emergency Warp", text: "When he loses 12 HP, he immediately teleports — you pick the square, anywhere within 10 spaces of where he stood." },
    tactical: { name: "Short Hop", cooldown: 2, text: "Teleport anywhere within 7 spaces." },
    ultimate: { name: "Warp Beam", cooldown: 4, text: "Deal 5 damage; 11R. Then choose: teleport the target right next to Telly, anywhere within 7 spaces of where they stood, or off the board (-5 HP and they respawn)." }
  },
  {
    id: "krabulon",
    name: "Krabulon",
    art: null,
    hp: 55,
    movement: 2,
    range: 10,
    baDamage: { type: "fixed", value: 6 },
    armor: 0,
    passive: { name: "Blessing of the Deep", text: "+5 max HP to ally heroes." },
    tactical: { name: "Water Wave", cooldown: 3, text: "Deal 5 damage; 10R; water wave pushes or pulls enemies 3 spaces in a 3-square area. Into building: 3 damage; off-board: 5 damage." },
    ultimate: { name: "Whirlpool", cooldown: 4, text: "Deal 5 damage; 8R; whirlpool pulls in all enemies within 5 spaces." }
  },
  {
    id: "c137",
    name: "C-137",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/f3b2b5f12_generated_de2ae2fe.png",
    sprite: true,
    hp: 60,
    movement: 2,
    range: 10,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: { name: "Reactive Plating", text: "+1 armor against basic attacks from more than 3 spaces away." },
    tactical: {
      name: "Grenade",
      cooldown: 3,
      text: "Deal 13 damage; 4R; grenade damages targets within 2 spaces.",
      effect: { type: "damage", amount: 13, range: 4, splash: 2 }
    },
    ultimate: {
      name: "Dice Cannon",
      cooldown: 5,
      text: "10R; damage is 5 HP × dice roll.",
      effect: { type: "damage", diceMult: 5, range: 10 }
    }
  },
  {
    id: "machine_whisperer",
    name: "Machine Whisperer",
    art: null,
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "fixed", value: 6 },
    armor: 0,
    passive: { name: "Drone Support", text: "Each basic attack, roll a die; on 4, 5, or 6 the drone attacks for half basic attack damage after buffs." },
    tactical: { name: "Deploy Sentry", cooldown: 3, text: "Summon a Sentry 1.0 within 1 space: 15 HP, attacks once a turn for 7 at range 10, max 1 active." },
    ultimate: { name: "Sentry 2.0", cooldown: 5, text: "Upgrade Sentry 1.0 into a sentient robot: +20 HP, moves 4, attacks every turn for 14 at range 7. With no Sentry 1.0 active, summon a Sentry 2.0 with 20 HP." }
  },
  {
    id: "oakley",
    name: "Oakley",
    art: null,
    hp: 60,
    movement: 3,
    range: 3,
    baDamage: { type: "fixed", value: 3 },
    armor: 0,
    passive: { name: "Poisonous Aroma", text: "Deals 3 damage to everyone within 3 spaces; basic attack is not an action and can only hit each character once per turn; damage cannot be modified. On death, deals 15 damage to enemies within 4 spaces." },
    tactical: { name: "Plant Flowers", cooldown: 2, text: "Plant flowers within 1 square; they heal team +1 HP at start of turn. Destroyed after 3 damage; unlimited flowers." },
    ultimate: { name: "Pollen Burst", cooldown: 5, text: "Summon 2 flowers. Damage = current number of flowers × 3; affects everyone within 8 spaces." }
  },
  {
    id: "hex",
    name: "Hex",
    art: null,
    hp: 55,
    movement: 2,
    range: 3,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: { name: "Shared Vitality", text: "The whole team shares ONE health pool: the sum of everyone's max HP. Damage and healing drain and fill the pool; the team falls together only when it empties." },
    tactical: { name: "Totem", cooldown: 3, text: "Place a 10-HP totem within 1 space. Enemies must destroy it before basic attacking Hex." },
    ultimate: { name: "Possession", cooldown: 6, text: "Possess an enemy hero and perform 4 actions as them; can use their tactical/ultimate if they have tokens, which are not discarded." }
  },
  {
    id: "senshi",
    name: "Senshi",
    art: null,
    hp: 45,
    movement: 4,
    range: 4,
    baDamage: { type: "dice", count: 4, mult: 1 },
    armor: 0,
    passive: { name: "Edge Walker", text: "Can move off one board edge and continue movement on the opposite side." },
    tactical: { name: "Smoke Bomb", cooldown: 3, text: "5R; smoke bomb covers 3×3. Attacks on characters in smoke miss if targeted characters roll 4, 5, or 6 for 1 turn." },
    ultimate: { name: "Shadow Return", cooldown: 5, text: "When out of action points, teleport back to starting square; ultimate costs no action point." }
  },
  {
    id: "ambrosia",
    name: "Ambrosia",
    art: null,
    hp: 50,
    movement: 3,
    range: 10,
    baDamage: { type: "fixed", value: 5 },
    armor: 0,
    passive: { name: "Versatile Strike", text: "Each turn, choose to basic attack an enemy (5 damage) or heal a teammate for +2 HP (use the Heal Ally button)." },
    tactical: { name: "Blade Bind", cooldown: 2, text: "Choose an enemy hero who cannot basic attack your team until after your next turn — they can still be attacked normally. Does not work if only one enemy hero remains on a team." },
    ultimate: { name: "Wither", cooldown: 4, text: "Permanently reduce an enemy's basic attack damage by 3; minimum 1." }
  },
  {
    id: "insectus",
    name: "Insectus",
    art: null,
    hp: 50,
    movement: 3,
    range: 2,
    baDamage: { type: "fixed", value: 6 },
    armor: 0,
    passive: { name: "Cocoon", text: "First time dropping below 50% HP, become invulnerable until start of next turn." },
    tactical: { name: "Metamorphosis", cooldown: 2, text: "Choose a permanent buff: +5 HP, +2 basic attack damage, +1 basic attack range, or +1 movement." },
    ultimate: { name: "Metamorphosis Surge", cooldown: 5, text: "Immediately activate Cocoon and Metamorphosis; double the chosen Metamorphosis value." }
  },
  {
    id: "henry",
    name: "Henry",
    art: null,
    hp: 45,
    movement: 3,
    range: 15,
    baDamage: { type: "fixed", value: 7 },
    armor: 0,
    passive: { name: "Big Game Hunter", text: "+3 basic attack damage to enemy with highest HP and highest basic attack damage; if same character, +5 total." },
    tactical: { name: "Mark Target", cooldown: 3, text: "Mark an enemy; team's basic attacks deal +2 damage to them for rest of game or until mark changes." },
    ultimate: { name: "Focus Fire", cooldown: 5, text: "All characters deal +3 basic attack damage to marked character for 1 turn." }
  },
  {
    id: "captain_redfoot",
    name: "Captain Redfoot",
    art: null,
    hp: 50,
    movement: 3,
    range: 4,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Last Stand", text: "After dying, take 4 final actions before removal; then give allies equipped upgrades and items." },
    tactical: {
      name: "Cutlass Slash",
      cooldown: 2,
      text: "Deal 6 damage; 8R.",
      effect: { type: "damage", amount: 6, range: 8 }
    },
    ultimate: { name: "Summon Skeleton Crew", cooldown: 5, text: "Summon 5 Skeleton Pirates anywhere in a zone of your choosing. They share one 25 HP pool, move 5 spaces, and attack for 5 every turn." }
  },
  {
    id: "lord_of_extinction",
    name: "Lord of Extinction",
    art: null,
    hp: 50,
    movement: 4,
    range: 3,
    baDamage: { type: "fixed", value: 9 },
    armor: 0,
    passive: { name: "Extinction Born", text: "Take half damage from Zones of Extinction." },
    tactical: { name: "Zone Lock", cooldown: 3, text: "Choose a zone; enemy heroes there cannot leave for 1 turn." },
    ultimate: { name: "Declare Extinction", cooldown: 5, text: "Make a chosen zone a Zone of Extinction; enemies currently there immediately take its initial 5 damage." }
  },
  {
    id: "turtinator",
    name: "Turtinator",
    art: null,
    hp: 55,
    movement: 2,
    range: 10,
    baDamage: { type: "fixed", value: 5 },
    armor: 0,
    passive: { name: "Shell Aura", text: "+2 armor to allies within 2 spaces." },
    tactical: {
      name: "Snipe",
      cooldown: 3,
      text: "Deal 11 damage; 20R.",
      effect: { type: "damage", amount: 11, range: 20 }
    },
    ultimate: { name: "Shell Shelter", cooldown: 4, text: "Turtinator and allies within 3 spaces are immune to basic attacks until after next turn." }
  },
  {
    id: "luminara",
    name: "Luminara",
    art: null,
    hp: 50,
    movement: 3,
    range: 8,
    baDamage: { type: "fixed", value: 5 },
    armor: 0,
    passive: { name: "Starlit Draw", text: "Whenever a starred upgrade is drawn, basic attack damage increases by 2 for the rest of the game." },
    tactical: { name: "Summon Celestial Guardian", cooldown: 3, text: "Summon a Celestial Guardian and assign it to a hero (max 3). It takes their damage first — destroyed after absorbing 8 (overflow hits its ward) — and attacks for 4 within 6 spaces each turn." },
    ultimate: { name: "Summon Celestial Warden", cooldown: 5, text: "Summon a Celestial Warden: 20 HP, 15 damage, range 2, moves 10." }
  },
  {
    id: "max_fenrir",
    name: "Max Fenrir",
    art: null,
    hp: 50,
    movement: 4,
    range: 6,
    baDamage: { type: "fixed", value: 3 },
    armor: 0,
    passive: { name: "Territorial", text: "When an enemy enters his zone, immediately take movement without an action." },
    tactical: { name: "Wolf Dash", cooldown: 3, text: "Dash within 1 space of closest enemy and deal 10 damage." },
    ultimate: { name: "Werewolf Form", cooldown: 6, text: "Transform into a werewolf permanently: basic attack damage 15, range 2, movement 5." }
  },
  {
    id: "bite_bite",
    name: "Bite Bite",
    art: null,
    hp: 55,
    movement: 4,
    range: 1,
    baDamage: { type: "fixed", value: 12 },
    armor: 0,
    passive: { name: "Shadow Step", text: "If an enemy within 1 space moves, may follow and remain within 1 square." },
    tactical: { name: "Flail", cooldown: 2, text: "Deal half basic attack damage to all enemies within 2 spaces." },
    ultimate: { name: "Pounce", cooldown: 6, text: "Move to lowest-health enemy and deal double basic attack damage; heal 50% of damage dealt." }
  },
  {
    id: "uno",
    name: "Uno",
    art: null,
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "dice", count: 2, mult: 1 },
    armor: 0,
    passive: { name: "Lucky Roll", text: "When your team rolls a 1, it may count as a 6." },
    tactical: { name: "Event Cancel", cooldown: 3, text: "Prevent an event card from activating, including during another player's turn. When it's ready and any event is drawn, you are asked automatically — the button only shows readiness." },
    ultimate: { name: "Retaliation", cooldown: 4, text: "Deal 1.5× damage back to whoever dealt the most damage to Uno since last turn." }
  },
  {
    id: "traitor_joe",
    name: "Traitor Joe",
    art: null,
    hp: 45,
    movement: 4,
    range: 12,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Quartermaster", text: "Rearrange upgrades/items equipped by teammates at start of turn; arrangement lasts for that turn." },
    tactical: { name: "Siphon", cooldown: 3, text: "Steal up to 3 HP from each ally; heal twice the total HP stolen." },
    ultimate: { name: "Commandeer", cooldown: 5, text: "Steal remaining actions of ally heroes this turn. For each ally who has not used basic attack or punch, gain one extra basic attack and punch; may target same character." }
  },
  {
    id: "lantern_keeper",
    name: "Lantern Keeper",
    art: null,
    hp: 50,
    movement: 3,
    range: 5,
    baDamage: { type: "fixed", value: 4 },
    armor: 0,
    passive: { name: "Revealing Light", text: "Enemies in his line of sight take +2 basic attack damage from his allies." },
    tactical: { name: "Place Lantern", cooldown: 2, text: "Place a lantern within 1 space; allies within 2 spaces gain +3 basic attack range. Destroyed after 7 damage." },
    ultimate: { name: "Beacon of Infinity", cooldown: 4, text: "All characters on your team have unlimited basic attack range for 1 turn." }
  },
  {
    id: "olaf",
    name: "Olaf",
    art: null,
    hp: 60,
    movement: 2,
    range: 4,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Rest Cycle", text: "If he does nothing on his turn, collect an extra tactical or ultimate token." },
    tactical: { name: "Throw", cooldown: 3, text: "Pick up an enemy or ally within 1 space and throw up to 10 spaces — into a character (both take 10), a building (10 to the thrown), or off the board (-5 and they respawn)." },
    ultimate: { name: "Deep Sleep", cooldown: 4, text: "Sleep and take no actions until after next turn; heal 10 HP and allies gain +5 armor until then. If attacked before next turn, gain +5 basic attack damage and +2 movement permanently." }
  },
  {
    id: "blood_moon",
    name: "Blood Moon",
    art: null,
    hp: 45,
    movement: 4,
    range: 2,
    baDamage: { type: "fixed", value: 10 },
    armor: 0,
    passive: { name: "Vampiric", text: "Heal for one-fifth of damage dealt to enemies." },
    tactical: { name: "Grave Pull", cooldown: 2, text: "10R; make an enemy move 4 spaces toward Blood Moon." },
    ultimate: { name: "Cursed Ground", cooldown: 4, text: "Choose enemy; each space they move deals 3 damage for 2 turns." }
  },
  {
    id: "architect",
    name: "The Architect",
    art: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/dc26bbf48_generated_b7028a6a.png",
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "fixed", value: 8 },
    armor: 0,
    passive: { name: "Building Bastion", text: "+2 armor while within 1 square of a building." },
    tactical: {
      name: "Architect's Advantage",
      cooldown: 3,
      text: "While within 1 space of a building, use a hidden tunnel to travel to any other building on the board — pick the free square you step out on."
    },
    ultimate: {
      name: "Blueprint Migration",
      cooldown: 5,
      text: "8R: pick a building and drop it anywhere within 5 squares of where it stood. Enemies caught under it take 10 damage and are thrown clear — his own team is never harmed."
    }
  },
  {
    id: "oathsmith",
    name: "Oathsmith",
    art: null,
    hp: 50,
    movement: 3,
    range: 8,
    baDamage: { type: "fixed", value: 5 },
    armor: 0,
    passive: { name: "Starlit Draw", text: "Whenever a starred upgrade is drawn, basic attack damage increases by 2 for the rest of the game. (Roster text duplicates Luminara's — pending designer clarification.)" },
    tactical: { name: "Summon Celestial Guardian", cooldown: 3, text: "Summon a Celestial Guardian; maximum 3. (Roster text duplicates Luminara's — pending designer clarification.)" },
    ultimate: { name: "Summon Celestial Warden", cooldown: 5, text: "Summon a Celestial Warden. (Roster text duplicates Luminara's — pending designer clarification.)" }
  },
  {
    id: "howey",
    name: "Howey",
    art: null,
    hp: 50,
    movement: 4,
    range: 1,
    baDamage: { type: "fixed", value: 12 },
    armor: 0,
    passive: { name: "Shadow Step", text: "If an enemy within 1 space moves, may follow and remain within 1 square. (Roster text duplicates Bite Bite's — pending designer clarification.)" },
    tactical: { name: "Flail", cooldown: 2, text: "Deal half basic attack damage to all enemies within 2 spaces. (Roster text duplicates Bite Bite's — pending designer clarification.)" },
    ultimate: { name: "Pounce", cooldown: 6, text: "Move to lowest-health enemy and deal double basic attack damage; heal 50% of damage dealt. (Roster text duplicates Bite Bite's — pending designer clarification.)" }
  },
  {
    id: "jitter",
    name: "Jitter",
    art: null,
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "dice", count: 2, mult: 1 },
    armor: 0,
    passive: { name: "Lucky Roll", text: "When your team rolls a 1, it counts as a 6. (Roster text duplicates Uno's — pending designer clarification.)" },
    tactical: { name: "Event Cancel", cooldown: 3, text: "Prevent an event card from activating; usable during another player's turn. (Roster text duplicates Uno's — pending designer clarification.)" },
    ultimate: { name: "Retaliation", cooldown: 4, text: "The source PDF copies Uno's ultimate here: deal 1.5× damage back to whoever dealt the most damage to Uno since last turn. Flagged as a source inconsistency — pending designer clarification." }
  },
  {
    id: "emerson",
    name: "Emerson",
    art: null,
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "dice", count: 2, mult: 1 },
    armor: 0,
    passive: { name: "Lucky Roll", text: "When your team rolls a 1, it counts as a 6. (Roster text duplicates Uno's — pending designer clarification.)" },
    tactical: { name: "Event Cancel", cooldown: 3, text: "Prevent an event card from activating; usable during another player's turn. (Roster text duplicates Uno's — pending designer clarification.)" },
    ultimate: { name: "Retaliation", cooldown: 4, text: "The source PDF copies Uno's ultimate here: deal 1.5× damage back to whoever dealt the most damage to Uno since last turn. Flagged as a source inconsistency — pending designer clarification." }
  }
];

// Heroes the designer removed from the game — never drafted, never offered.
export const EXCLUDED_HERO_IDS = ["doppelganger", "oathsmith", "howey", "jitter", "emerson"];
export const PLAYABLE_HEROES = HEROES.filter((h) => !EXCLUDED_HERO_IDS.includes(h.id));

export const ZOMBIE_STATS = {
  hp: 10,
  movement: 2,
  range: 1,
  baDamage: { type: "fixed", value: 3 },
  actions: 4,
  note: "When Shank's team kills an enemy hero, that hero rises as a zombie on Shank's team: 10 HP and 4 actions per turn, keeping their abilities and tokens; all upgrades and items are discarded and new ones cannot be equipped."
};

// Summon stats for the 2026 roster's summon abilities. All provisional — the
// roster gives no stats for summoned units. Awaiting designer confirmation.
export const SUMMONS = {
  blizzard_buddy: { name: "Blizzard Buddy", hp: 7, movement: 5, range: 1, baDamage: { type: "fixed", value: 4 } },
  attack_dog: { name: "Attack Dog", hp: 15, movement: 9, range: 1, baDamage: { type: "fixed", value: 7 } },
  war_elephant: { name: "War Elephant", hp: 30, movement: 4, range: 1, baDamage: { type: "fixed", value: 8 } },
  clone: { name: "Clone", hp: 12, movement: 3, range: 5, baDamage: { type: "fixed", value: 3 } },
  sentry_1: { name: "Sentry 1.0", hp: 15, movement: 0, range: 10, baDamage: { type: "fixed", value: 7 }, actions: 1 },
  sentry_2: { name: "Sentry 2.0", hp: 20, movement: 4, range: 7, baDamage: { type: "fixed", value: 14 } },
  celestial_guardian: { name: "Celestial Guardian", hp: 8, movement: 3, range: 6, baDamage: { type: "fixed", value: 4 } },
  celestial_warden: { name: "Celestial Warden", hp: 20, movement: 10, range: 2, baDamage: { type: "fixed", value: 15 } },
  skeleton_pirate: { name: "Skeleton Pirate", hp: 25, movement: 5, range: 1, baDamage: { type: "fixed", value: 5 } }
};

// What each summoned unit actually does, in plain language, plus how many can be
// out at once. Shown in the character roster browser.
export const SUMMON_INFO = {
  blizzard_buddy: {
    limit: "Up to 3 at once",
    text: "A snow spirit raised next to Frost. It takes its orders on your turn and strikes for 4 damage within 1 space."
  },
  attack_dog: {
    limit: "Up to 2 at once",
    text: "A fast hound raised next to Irina. It covers 9 spaces in a move and bites for 7 within 1 space."
  },
  war_elephant: {
    limit: "One, and only while it lives",
    text: "Irina's mount rather than a separate piece. While it lives she has +1 movement and +1 basic attack damage, and every enemy she moves through or lands on takes 6 damage (once each per turn). It soaks 20 HP of damage for her, then collapses and takes those bonuses with it."
  },
  sentry_1: {
    limit: "Only one active",
    text: "A planted turret. It cannot move at all, but it fires for 7 damage at up to 10 spaces once each turn."
  },
  sentry_2: {
    limit: "One at a time",
    text: "The upgraded sentry, either built from an existing Sentry 1.0 or summoned fresh. Each turn it may move once (up to 4 spaces) and fire once for 14 damage within 7 spaces."
  },
  celestial_guardian: {
    limit: "Up to 3 at once",
    text: "A guardian spirit bound to one hero. It takes that hero's damage first (8 HP, with any overflow carrying on to its ward), follows them as they move, and strikes for 4 damage within 6 spaces."
  },
  celestial_warden: {
    limit: "One per summon",
    text: "A heavy guardian. It moves 10 spaces and hits for 15 damage within 2 spaces."
  },
  skeleton_pirate: {
    limit: "Five, sharing one pool",
    text: "A crew of five raised anywhere in a zone of your choosing. They share a single 25 HP pool, so damage to any of them drains it, and each moves 5 spaces and attacks for 5."
  }
};

// which summons each character can put on the board
export const HERO_SUMMONS = {
  frost: ["blizzard_buddy"],
  irina: ["attack_dog", "war_elephant"],
  machine_whisperer: ["sentry_1", "sentry_2"],
  luminara: ["celestial_guardian", "celestial_warden"],
  captain_redfoot: ["skeleton_pirate"]
};

// the roster browser's view of one character's summons
export function summonsFor(heroId) {
  return (HERO_SUMMONS[heroId] || []).map((key) => {
    const d = SUMMONS[key];
    const info = SUMMON_INFO[key] || {};
    return {
      key,
      name: d.name,
      hp: d.hp,
      movement: d.movement,
      range: d.range,
      baDamage: d.baDamage,
      // null = no action points: the summon gets one move and one attack a turn
      actions: d.actions != null ? d.actions : null,
      limit: info.limit || null,
      text: info.text || ""
    };
  });
}