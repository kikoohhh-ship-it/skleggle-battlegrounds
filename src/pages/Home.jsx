import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dices, Plus, Trash2, Home as HomeIcon, Swords, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { skCreateGame, TEAM_COLORS } from "@/lib/skleggle";

export default function Home() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [players, setPlayers] = useState([
    { name: "Player 1", color: "#DC2626" },
    { name: "Player 2", color: "#2563EB" }
  ]);
  const [cardsPerTurn, setCardsPerTurn] = useState(1);
  const [busy, setBusy] = useState(false);
  const [games, setGames] = useState([]);

  useEffect(() => {
    base44.entities.SkleggleGame.filter({}, { sort: "-created_date", limit: 6 })
      .then((page) => setGames(page.items || []))
      .catch(() => {});
  }, []);

  const create = async () => {
    if (busy) return;
    const valid = players.filter((p) => p.name.trim());
    if (valid.length < 2) {
      toast({ title: "Add at least 2 players.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const res = await skCreateGame({ players: valid, cardsPerTurn });
      if (res.error) {
        toast({ title: "Could not create the game", description: res.error, variant: "destructive" });
      } else {
        navigate("/game/" + res.gameId);
      }
    } catch (e) {
      toast({
        title: "Could not create the game",
        description: e.message || "The game server is unavailable right now.",
        variant: "destructive"
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto p-4 lg:p-8 space-y-8">
      <header className="text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          <Swords className="w-8 h-8 text-[#8B4513]" />
          <h1 className="font-serif font-black text-4xl text-[#8B4513]">Skleggle Battlegrounds</h1>
        </div>
        <p className="text-muted-foreground">A hero-based tactical battle royale. Draft 3 heroes, fight to be the last team standing.</p>
      </header>

      {/* the two menu tabs: the game and the separate creator-only editor */}
      <nav className="flex items-center justify-center gap-2">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-lg bg-[#8B4513] text-white shadow">
          <Swords className="w-4 h-4" /> Play
        </span>
        <Link
          to="/roster"
          className="inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 rounded-lg border-2 border-[#8B4513] text-[#8B4513] hover:bg-[#8B4513] hover:text-white transition-colors"
        >
          <Users className="w-4 h-4" /> Characters
        </Link>
      </nav>

      {games.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-serif font-bold text-lg mb-2">Continue a game</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {games.map((g) => {
              const st = g.state || {};
              const p = (st.players || [])[0];
              return (
                <Link
                  key={g.id}
                  to={"/game/" + g.id}
                  className="flex items-center gap-2 rounded-lg border border-border p-2 hover:border-[#3C5885] hover:bg-[#3C5885]/5"
                >
                  <span className={"w-2 h-2 rounded-full " + (g.status === "finished" ? "bg-slate-400" : "bg-green-500")} />
                  <span className="text-sm font-medium flex-1 truncate">
                    {p ? p.name : "?"} vs {((st.players || []).length > 1 ? (st.players || []).length - 1 + " others" : "…")}
                  </span>
                  <span className="text-xs text-muted-foreground">{st.phase || ""}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2"><Dices className="w-5 h-5" /> 1 · Teams</h2>
            {players.map((pl, i) => (
              <div key={i} className="flex items-center gap-2">
                <input
                  className="flex-1 h-9 rounded-md border border-input bg-background px-3 text-sm"
                  value={pl.name}
                  onChange={(e) => setPlayers(players.map((p, j) => (j === i ? { ...p, name: e.target.value } : p)))}
                  placeholder={"Player " + (i + 1)}
                />
                <div className="flex gap-1">
                  {TEAM_COLORS.map((c) => (
                    <button
                      key={c.hex}
                      title={c.name}
                      onClick={() => setPlayers(players.map((p, j) => (j === i ? { ...p, color: c.hex } : p)))}
                      className={"w-6 h-6 rounded-full border-2 " + (pl.color === c.hex ? "border-black scale-110" : "border-transparent")}
                      style={{ background: c.hex }}
                    />
                  ))}
                </div>
                {players.length > 2 && (
                  <button onClick={() => setPlayers(players.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            {players.length < 8 && (
              <Button variant="outline" size="sm" onClick={() => setPlayers([...players, { name: "Player " + (players.length + 1), color: TEAM_COLORS[players.length % TEAM_COLORS.length].hex }])}>
                <Plus className="w-4 h-4 mr-1" /> Add player
              </Button>
            )}
            <p className="text-xs text-muted-foreground">Everyone gets 1 tactical + 1 ultimate token per drafted hero, as in the physical game.</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2"><HomeIcon className="w-5 h-5" /> 3 · Options</h2>
            <label className="text-sm flex items-center gap-2">
              Cards drawn each turn:
              <select
                value={cardsPerTurn}
                onChange={(e) => setCardsPerTurn(Number(e.target.value))}
                className="border border-input rounded-md bg-background px-2 py-1 text-sm"
              >
                <option value={1}>1</option>
                <option value={2}>2</option>
                <option value={3}>3</option>
              </select>
            </label>
            <p className="text-xs text-muted-foreground">
              The app asks for your draw every turn; skipping it costs nothing. The first drafter is decided by a dice roll.
            </p>
            <Button onClick={create} disabled={busy} className="w-full font-bold text-base h-11 bg-[#8B4513] hover:bg-[#6B4226]">
              {busy ? "Setting up…" : "Create the game →"}
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h2 className="font-serif font-bold text-lg flex items-center gap-2"><HomeIcon className="w-5 h-5" /> 2 · Buildings</h2>
          <div className="text-sm space-y-2">
            <p>
              Every game spawns <b>six 3×2 buildings</b> and <b>one 4×5 building</b> at random locations, with random orientation.
            </p>
            <p className="text-xs text-muted-foreground">
              They are placed automatically when the game is created: never on a numbered space, never overlapping each other. You see where they landed on the battlefield.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
            <p><b className="text-foreground">46 heroes in the draft pool</b> — the 9 originals plus 37 new roster characters.</p>
            <p>New heroes show their full stats and card text. Their passives and complex abilities are switched on step by step; anything not ready yet is refused with a clear message when used.</p>
          </div>
        </div>
      </section>
    </div>
  );
}