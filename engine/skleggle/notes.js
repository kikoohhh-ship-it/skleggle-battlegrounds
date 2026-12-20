// Rules questions the cards leave open, and the reading the engine applies for
// each one. Shown to the host in the game's notes.

export const AMBIGUITIES = [
  "How many cards are drawn per turn and what the play modes are is not specified — the host now picks the draw count at game creation (default 1).",
  "Punch 'within 1 space' includes the character's own square (characters can share squares). Moving diagonally costs the same 1 movement as up, down, left or right; ranges and pushes count diagonally (Chebyshev).",
  "The respawn square within a rolled zone is not specified — the engine picks a random free square in the rolled zone.",
  "Zombies (per 2026-10 feedback): slain enemy heroes rise on Shank's team with 10 HP and 4 actions per turn, keeping abilities and tokens; upgrades and items are discarded.",
  "Valkyrie's ultimate 'fly all heroes within 3 spaces' is implemented as allies only (not enemies, not summons). Please confirm.",
  "Moji's ultimate 'reset all enemies cooldowns' is implemented as setting every enemy hero's tactical and ultimate tokens to 0. Please confirm.",
  "Grigri's wall is placed as individual connecting pieces (up to 3 per use, 10 HP per piece, max 3 walls); a destroyed wall removes all of its pieces.",
  "Fernando's coals are drawn out by picking four corners (any rectangle up to 5x5, every corner within 5 squares of him).",
  "The deck recycling rule is not specified — when the deck runs out, the discard pile is reshuffled into it.",
  "Cooldowns at game start: every hero begins with 1 tactical and 1 ultimate token (from setup) and gains 1 of each per turn, capped at the ability's cooldown cost. Maggie banks ultimate tokens with no cap.",
  "Grigri may act (attack, use abilities) while underground; being underground only grants damage immunity.",
  "Character classes were unreadable on the card images — pending.",
  "The 2026 roster expansion added 37 new heroes (46 in the pool) — every tactical and ultimate is now implemented, plus the playable passives. Simplifications made while the designer clarifies are listed below.",
  "New-roster simplifications: summon stats follow the designer's 2026-10 feedback (Blizzard Buddy 7 HP, Attack Dog 15 HP, Sentry 1.0 15 HP, Sentry 2.0 +20 HP, Celestial Guardian 8-HP absorb, Celestial Warden 20 HP, Skeleton crew shared 25 HP pool); Oakley's poisonous aroma damages enemies only; Max Fenrir's Territorial now offers a pop-up free move right when an enemy enters his zone; the Lucky Roll (Uno/Jitter/Emerson) applies to die rolls made on their own team's turn; Water Wave pushes away from Krabulon (the card also allows pulling); Whirlpool pulls enemies up to 3 spaces toward Krabulon; Warp Beam always teleports the target next to Telly; Hex's Shared Vitality is one shared HP pool (the team's combined max HP) that all damage and healing flow through — the team falls together when it drains; Traitor Joe's Quartermaster stays dormant until upgrade cards exist; Luminara and Oathsmith's Starlit Draw triggers whenever a starred upgrade leaves the deck (+2 basic attack damage, permanently).",
  "Blade Bind cannot be used while the enemy team has a single hero left (the card's minimum). Wither reduces a fixed basic attack by 3 (min 1); dice-based attacks lose 1 from their multiplier instead.",
  "Apollo's Slip triggers automatically when he is basic attacked and puts his tactical on cooldown whenever it is used, whether or not the dodge succeeds. Uno/Jitter/Emerson's Event Cancel is offered automatically as a choice whenever an event card is drawn — on any player's turn.",
  "Henry's Big Game Hunter: +3 versus the highest-HP enemy hero and +3 versus the highest-basic-attack enemy hero; +5 total if the same hero is both.",
  "Crazy Eyes' Frenzy lasts while any enemy is within 10 spaces at the start of his turn. Cursed Ground deals 3 damage per square of the cursed hero's own moves for 2 of their turns.",
  "Captain Redfoot's Last Stand gives him 4 actions right after death; in hotseat those can interleave with the attacking player's remaining turn. Hex's Possession does not spend the victim's ability tokens.",
  "Olaf's Rest Cycle grants +1 tactical token when he skips acting (or +1 ultimate token when the tactical is full).",
  "The roster flags Jitter and Emerson's ultimates as copied from Uno, and Oathsmith/Howey duplicate Luminara/Bite Bite's text — implemented as written pending designer clarification.",
  "Ambrosia's basic attack is 5 damage to an enemy; the +2 HP ally-heal alternative is the Heal Ally button.",
  "Buildings now spawn automatically each game: six 3×2 buildings and one 4×5 building at random locations with random orientation; they never overlap and never cover a numbered space.",
  "The full card deck is in play: 38 Event cards, 62 Upgrades and 8 Items (three copies of each item) plus the host's Zone of Extinction count. Flip Flop, Blacksmith's Sale and Blacksmith's Present are not in the deck.",
  "Upgrades are permanent and each hero starts with 3 upgrade slots (Dirty High Roller +1, Greed +2, a demigod +2); items are single use and a hero can carry 1. A drawn upgrade or item asks which hero takes it, and goes to the discard pile if nobody has room.",
  "Upgrade simplifications: Blackjack rolls its own die (a 6 doubles the damage) instead of calling a lucky number; Double Tap, The Last Dance and Professional Shooter roll automatically; Inspiration's free basic attack only works on the holder's own turn; Your Lucky Day discards every upgrade on the team and equips the first upgrade found in the deck; Troll Tax strips starred upgrades from every hero, and because the star graphic could not be read from the PDF the starred upgrades are the engine's best reading of the deck.",
  "Board events (Pop-up Shop, Surprise Party, Celestial Shrine, Race Against Time, Zone of Healing) place a marker on the numbered square or zone rolled and resolve when a character arrives; a shop, a party and a race last one full round — until the drawer's next turn — and each team may use the shop and the party once.",
  "Item simplifications: Shield of Dishonor and Chaos Potion last until the holder's next turn, Stun Gun arms the holder's next basic attack, and You're Not Done Yet raises a 10 hp / 4 action zombie of the chosen dead hero beside the holder."
];