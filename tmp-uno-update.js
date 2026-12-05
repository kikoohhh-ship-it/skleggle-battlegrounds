// Skleggle Battlegrounds — hero catalog.
// Stats transcribed from the designer's character cards (attached card images).
// Fields marked provisional were unreadable on the card and need designer confirmation.

const ART = "https://media.base44.com/images/public/user_6ad6aba730f051e84ca3d470/";

export const HEROES = [
  {
    id: "uno",
    name: "Uno",
    art: "/unosprite.png",
    sprite: true,
    hp: 50,
    movement: 3,
    range: 6,
    baDamage: { type: "dice", count: 2, mult: 1 },
    armor: 0,
    passive: { name: "Lucky Roll", text: "When your team rolls a 1, it may count as a 6." },
    tactical: { name: "Event Cancel", cooldown: 3, text: "Prevent an event card from activating, including during another player's turn. When it's ready and any event is drawn, you are asked automatically whether to cancel it." },
    ultimate: { name: "Retaliation", cooldown: 4, text: "Deal 1.5× damage back to whoever dealt the most damage to Uno since last turn." }
  }
];
