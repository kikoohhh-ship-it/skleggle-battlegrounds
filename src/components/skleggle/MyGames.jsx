import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { skGetLobby } from "@/lib/skleggle";
import { myGames, forgetSeat } from "@/lib/online";
import { MED_PANEL, MED_BTN } from "@/lib/medieval";

// The online games this device is seated in. Finished games (and games that no
// longer exist) can be closed, which only drops them from this device's list —
// the shared game and every other player stay exactly as they were.
export default function MyGames() {
  const [games, setGames] = useState(() => myGames());
  const [status, setStatus] = useState({});

  useEffect(() => {
    let alive = true;
    Promise.all(
      games.map(async (g) => {
        try {
          const r = await skGetLobby(g.gameId, g.token);
          if (r && !r.error) return [g.gameId, r.status || (r.phase === "finished" ? "finished" : "")];
          return [g.gameId, "gone"];
        } catch (e) {
          return [g.gameId, "gone"];
        }
      })
    ).then((pairs) => {
      if (alive) setStatus(Object.fromEntries(pairs));
    });
    return () => {
      alive = false;
    };
  }, [games]);

  const closeGame = (gameId) => {
    forgetSeat(gameId);
    setGames(myGames());
  };

  if (!games.length) return null;

  return (
    <section className={`${MED_PANEL} p-4 space-y-2`}>
      <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A] flex items-center gap-2">
        <Users className="w-5 h-5" /> Your games
      </h2>
      {games.map((g) => {
        const st = status[g.gameId];
        return (
          <div key={g.gameId} className="flex items-center gap-2">
            <Link
              to={"/lobby/" + g.gameId}
              className="flex items-center gap-2 flex-1 min-w-0 rounded border border-[#5A4630] p-2 hover:border-[#C89B3C] hover:bg-[#2E241C]"
            >
              <span className="font-mono font-bold text-sm text-[#E8C15A]">{g.code || "—"}</span>
              <span className="text-sm flex-1 truncate">{g.name || "Your seat"}</span>
              {st === "finished" && (
                <span className="text-[10px] font-bold uppercase tracking-wide text-[#B9A98C]">Finished</span>
              )}
              <span className="text-xs text-[#B9A98C]">Open →</span>
            </Link>
            <Button size="sm" variant="outline" onClick={() => closeGame(g.gameId)} title="Remove from this device's list" className={MED_BTN}>
              <X className="w-3.5 h-3.5 mr-1" /> Close game
            </Button>
          </div>
        );
      })}
    </section>
  );
}