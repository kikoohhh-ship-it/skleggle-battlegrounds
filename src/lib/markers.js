// Cards for the board markers a player can click: what the event does and what
// arriving on its square actually gives you.
const MARKER_TYPES = ["party", "shop", "shrine"];

function cardText(state, id) {
  const card = (state.catalog && state.catalog.cards && state.catalog.cards[id]) || {};
  return card.text || "";
}

export function markerAt(state, x, y) {
  const o = (state.objects || []).find(
    (q) => MARKER_TYPES.includes(q.type) && !q.used && q.x === x && q.y === y
  );
  if (!o) return null;
  const drawer = (state.players.find((p) => p.id === o.playerId) || {}).name || "the drawer";
  const claimed = (o.usedBy || [])
    .map((id) => (state.players.find((p) => p.id === id) || {}).name)
    .filter(Boolean);
  if (o.type === "party") {
    return {
      title: "Surprise Party",
      type: "event",
      subtitle: `Square ${o.zone} · until ${drawer}'s next turn`,
      text: `${cardText(state, "surprise_party")} Arriving here heals 5 HP and gives +2 basic ****** damage to every hero on your team — once per team.${
        claimed.length ? ` Already claimed by ${claimed.join(", ")}.` : ""
      }`
    };
  }
  if (o.type === "shop") {
    return {
      title: "Pop-up Shop",
      type: "event",
      subtitle: `Square ${o.zone} · until ${drawer}'s next turn`,
      text: `${cardText(state, "pop_up_shop")} Any hero who arrives on this square before ${drawer}'s next turn draws 3 cards.`
    };
  }
  return {
    title: "Celestial Shrine",
    type: "event",
    subtitle: `Square ${o.zone} · first arrival claims it`,
    text: cardText(state, "celestial_shrine")
  };
}

export function bloodBountyInfo(state) {
  const owner = (state.players.find((p) => p.id === state.bloodBountyTeam) || {}).name;
  return {
    title: "Blood Bounty",
    type: "event",
    subtitle: "Claimed by the first kill",
    text: `${cardText(state, "blood_bounty")} The first team to kill an enemy character draws a starred upgrade from the deck.${
      owner ? ` Drawn by ${owner}'s team, but anyone can claim it.` : ""
    }`
  };
}