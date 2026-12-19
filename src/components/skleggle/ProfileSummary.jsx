import React from "react";
import { Trophy, Gamepad2, Percent, Target } from "lucide-react";
import { fmtAvg } from "@/lib/playerStats";
import { MED_PANEL } from "@/lib/medieval";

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
        <div key={t.key} className={`${MED_PANEL} p-4 text-center`}>
          <t.icon className="mx-auto mb-2 h-5 w-5 text-[#E8C15A]" />
          <div className="font-pixel text-lg sm:text-xl text-[#E8C15A] [text-shadow:2px_2px_0_#15120F]">
            {values[t.key]}
            {t.suffix && values[t.key] !== "—" ? t.suffix : ""}
          </div>
          <div className="mt-1 text-[11px] font-bold uppercase tracking-wide text-[#B9A98C]">{t.label}</div>
        </div>
      ))}
    </div>
  );
}