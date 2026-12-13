import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dices, Plus, Trash2, Home as HomeIcon, ArrowLeft, Building2 } from "lucide-react";
import { skCreateGame, TEAM_COLORS } from "@/lib/skleggle";
import { useAuth } from "@/lib/AuthContext";

export default function HotseatPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [players, setPlayers] = useState([
  { name: "Player 1", color: "#DC2626" },
  { name: "Player 2", color: "#2563EB" }]
  );
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  // which team belongs to the signed-in player, so their profile records it
  const [mySeat, setMySeat] = useState(-1);

  const create = async () => {
    if (busy) return;
    const valid = players.filter((p) => p.name.trim());
    if (valid.length < 2) {
      toast({ title: "Add at least 2 players.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const seatIdx = mySeat >= 0 && players[mySeat] ? valid.indexOf(players[mySeat]) : -1;
      const res = await skCreateGame({ players: valid, mySeatIndex: seatIdx >= 0 ? seatIdx : undefined });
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
        <h1 className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">Play on this device</h1>
      </div>

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className="border border-border bg-card space-y-3 rounded-xl py-4 px-4">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2"><Dices className="w-5 h-5" /> 1 · Teams</h2>
            {players.map((pl, i) =>
            <div key={i} className="flex items-center gap-2">
                <input
                className="flex-1 h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={pl.name}
                onChange={(e) => setPlayers(players.map((p, j) => j === i ? { ...p, name: e.target.value } : p))}
                placeholder={"Player " + (i + 1)} />
              
                <div className="flex gap-1">
                  {TEAM_COLORS.map((c) =>
                <button
                  key={c.hex}
                  title={c.name}
                  onClick={() => setPlayers(players.map((p, j) => j === i ? { ...p, color: c.hex } : p))}
                  className={"w-6 h-6 rounded-full border-2 " + (pl.color === c.hex ? "border-black scale-110" : "border-transparent")}
                  style={{ background: c.hex }} />

                )}
                </div>
                {players.length > 2 &&
              <button onClick={() => setPlayers(players.filter((_, j) => j !== i))} className="text-muted-foreground hover:text-destructive">
                    <Trash2 className="w-4 h-4" />
                  </button>
              }
              </div>
            )}
            {players.length < 8 &&
            <Button variant="outline" size="sm" onClick={() => setPlayers([...players, { name: "Player " + (players.length + 1), color: TEAM_COLORS[players.length % TEAM_COLORS.length].hex }])}>
                <Plus className="w-4 h-4 mr-1" /> Add player
              </Button>
            }
            {user && (
              <label className="block text-xs font-semibold text-muted-foreground">
                Which team is yours?
                <select
                  value={mySeat}
                  onChange={(e) => setMySeat(Number(e.target.value))}
                  className="mt-1 w-full h-9 border border-input rounded-md bg-background px-2 text-sm text-foreground"
                >
                  <option value={-1}>Not playing — none of these teams</option>
                  {players.map((p, i) => (
                    <option key={i} value={i}>
                      {p.name.trim() || "Player " + (i + 1)} — counts for my profile
                    </option>
                  ))}
                </select>
              </label>
            )}
            <p className="text-xs text-muted-foreground">Everyone passes the device between turns. 2 to 8 teams.</p>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 space-y-3">
            <h2 className="font-serif font-bold text-lg flex items-center gap-2"><HomeIcon className="w-5 h-5" /> 2 · Start the game</h2>
            <p className="text-xs text-muted-foreground">Every turn begins with 2 cards drawn automatically.</p>
            <Button onClick={create} disabled={busy} className="w-full font-bold text-base h-11 bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-secondary-foreground-background-1))]">
              {busy ? "Setting up…" : "Create the game →"}
            </Button>
          </div>
        </div>

        













        
      </section>
    </div>);

}