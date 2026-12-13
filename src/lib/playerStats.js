// Personal records: one stored result per finished game that a signed-in
// player's seat took part in. Guests have no account, so their games are never
// recorded and never reach these stats.

import { base44 } from "@/api/base44Client";

export async function loadPlayerResults(userId) {
  if (!userId) return [];
  const page = await base44.entities.GameResult.filter({ userId }, { sort: "-created_date", limit: 500 });
  return (page && page.items) || [];
}

export function summarize(results) {
  const games = results.length;
  const wins = results.filter((r) => r.won).length;
  const totalPlacement = results.reduce((a, r) => a + (Number(r.placement) || 0), 0);
  const byHero = {};
  results.forEach((r) => {
    (r.heroDefIds || []).forEach((id) => {
      const row = byHero[id] || (byHero[id] = { defId: id, games: 0, wins: 0, placements: 0 });
      row.games++;
      row.placements += Number(r.placement) || 0;
      if (r.won) row.wins++;
    });
  });
  const characters = Object.values(byHero)
    .map((c) => ({ ...c, avgPlacement: c.placements / c.games }))
    .sort((a, b) => b.games - a.games || a.avgPlacement - b.avgPlacement);
  return {
    games,
    wins,
    winRate: games ? Math.round((wins / games) * 100) : 0,
    avgPlacement: games ? totalPlacement / games : 0,
    characters,
    mostUsed: characters.slice(0, 4)
  };
}

// 2.5 reads as "2.5", a whole number as "3"
export const fmtAvg = (n) => (n ? String(Math.round(n * 10) / 10) : "—");