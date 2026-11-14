import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dices, Plus, Trash2, Home as HomeIcon, ArrowLeft, Building2 } from "lucide-react";
import { skCreateGame, TEAM_COLORS } from "@/lib/skleggle";

export default function HotseatPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [players, setPlayers] = useState([
    { name: "Player 1", color: "#DC2626" },
    { name: "Player 2", color: "#2563EB" }
  ]);
  const [cardsPerTurn, setCardsPerTurn] = useState(1);
  const [busy, setBusy] = useState(false);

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
    <div className="max-w-5xl mx-auto p-4 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/play" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-serif font-black text-2xl text-[#8B4513]">Play on this device</h1>
      </div>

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
            <p className="text-xs text-muted-foreground">Everyone passes the device between turns. 2 to 8 teams.</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2"><HomeIcon className="w-5 h-5" /> 2 · Options</h2>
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
            <Button onClick={create} disabled={busy} className="w-full font-bold text-base h-11 bg-[#8B4513] hover:bg-[#6B4226]">
              {busy ? "Setting up…" : "Create the game →"}
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3 self-start">
          <h2 className="font-serif font-bold text-lg flex items-center gap-2"><Building2 className="w-5 h-5" /> The battlefield</h2>
          <div className="text-sm space-y-2">
            <p>
              Every game spawns <b>six 3×2 buildings</b> and <b>one 4×5 building</b> at random locations, with random orientation.
            </p>
            <p className="text-xs text-muted-foreground">
              They are placed automatically when the game is created: never on a numbered space, never overlapping each other.
            </p>
          </div>
          <div className="rounded-lg border border-border bg-muted/40 p-3 text-xs text-muted-foreground space-y-1">
            <p><b className="text-foreground">46 heroes in the draft pool</b> — the 9 originals plus 37 new roster characters.</p>
            <p>Draft 3 heroes each, then fight to be the last team standing.</p>
          </div>
        </div>
      </section>
    </div>
  );
}