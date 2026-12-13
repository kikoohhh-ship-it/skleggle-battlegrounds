import React from "react";
import { Trophy, Gamepad2, Percent, Target } from "lucide-react";
import { fmtAvg } from "@/lib/playerStats";

const TILES = [
  { key: "games", label: "Games played", icon: Gamepad2 },
  { key: "wins", label: "Games won", icon: Trophy },
  { key: "winRate", label: "Win rate", icon: Percent, suffix: "%" },
  { key: "avgPlacement", label: "Avg placement", icon: Target }
];

// The four headline numbers on a player's profile.
export default function ProfileSummary({ stats }) {
  const values = {
    games: stats.games,
    wins: stats.wins,
    winRate: stats.winRate,
    avgPlacement: fmtAvg(stats.avgPlacement)
  };

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {TILES.map((t) => (
        <div key={t.key} className="rounded-xl border border-border bg-card p-4 text-center">
          <t.icon className="mx-auto mb-1 h-5 w-5 text-[hsl(var(--theme-primary-text-1))]" />
          <div className="font-serif text-3xl font-black text-[hsl(var(--theme-primary-text-1))]">
            {values[t.key]}
            {t.suffix && values[t.key] !== "—" ? t.suffix : ""}
          </div>
          <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">{t.label}</div>
        </div>
      ))}
    </div>
  );
}