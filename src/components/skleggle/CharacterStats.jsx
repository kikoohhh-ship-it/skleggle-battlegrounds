import React from "react";
import { Image } from "@/components/ui/image";
import { fmtAvg } from "@/lib/playerStats";
import { MED_PANEL } from "@/lib/medieval";

function artFor(defId, roster) {
  const def = roster.find((h) => h.id === defId);
  return (def && def.art) || null;
}

function nameFor(defId, roster) {
  const def = roster.find((h) => h.id === defId);
  if (def) return def.name;
  return defId.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

// Most-used characters and the average placement the player finishes with each.
export default function CharacterStats({ stats, roster }) {
  if (!stats.characters.length) {
    return (
      <section className={`${MED_PANEL} p-5 text-sm text-[#B9A98C]`}>
        Finish a game with characters on your team and their records will show up here.
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className={`${MED_PANEL} p-4`}>
        <h2 className="mb-3 font-pixel-display text-lg font-bold uppercase tracking-wide text-[#E8C15A]">Most used characters</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {stats.mostUsed.map((c) => (
            <div key={c.defId} className="flex items-center gap-2 rounded border border-[#5A4630] bg-[#1D1611] p-2">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-sm border border-[#5A4630] bg-[#2E241C]">
                {artFor(c.defId, roster) ? (
                  <Image
                    src={artFor(c.defId, roster)}
                    alt={nameFor(c.defId, roster)}
                    fittingType="fit"
                    className="h-full w-full"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <div className="truncate font-pixel-display text-sm font-bold text-[#F0E4C8]">{nameFor(c.defId, roster)}</div>
                <div className="text-xs text-[#B9A98C]">
                  {c.games} game{c.games === 1 ? "" : "s"}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className={`${MED_PANEL} p-4`}>
        <h2 className="mb-3 font-pixel-display text-lg font-bold uppercase tracking-wide text-[#E8C15A]">Average placement by character</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#5A4630] text-left text-[11px] font-bold uppercase tracking-wide text-[#B9A98C]">
                <th className="py-2 pr-2">Character</th>
                <th className="py-2 px-2 text-right">Games</th>
                <th className="py-2 px-2 text-right">Wins</th>
                <th className="py-2 pl-2 text-right">Avg placement</th>
              </tr>
            </thead>
            <tbody>
              {stats.characters.map((c) => (
                <tr key={c.defId} className="border-b border-[#5A4630]/60 last:border-0">
                  <td className="py-2 pr-2 font-semibold text-[#F0E4C8]">{nameFor(c.defId, roster)}</td>
                  <td className="py-2 px-2 text-right">{c.games}</td>
                  <td className="py-2 px-2 text-right">{c.wins}</td>
                  <td className="py-2 pl-2 text-right font-pixel-display font-bold text-[#E8C15A]">
                    {fmtAvg(c.avgPlacement)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}