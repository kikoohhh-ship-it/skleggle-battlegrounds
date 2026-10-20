import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dices, Plus, Trash2, Home as HomeIcon, Swords } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { skCreateGame, TEAM_COLORS, BOARD_W, BOARD_H } from "@/lib/skleggle";

const NUMBERED = [
  { x: 2, y: 2 },
  { x: 10, y: 2 },
  { x: 18, y: 2 },
  { x: 2, y: 10 },
  { x: 10, y: 10 },
  { x: 18, y: 10 }
];

const DEFAULT_BUILDINGS = [
  { x: 11, y: 6, w: 2, h: 2 },
  { x: 4, y: 12, w: 1, h: 1 },
  { x: 20, y: 3, w: 1, h: 1 },
  { x: 14, y: 12, w: 1, h: 1 }
];

export default function Home() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [players, setPlayers] = useState([
    { name: "Player 1", color: "#DC2626" },
    { name: "Player 2", color: "#2563EB" }
  ]);
  const [buildings, setBuildings] = useState(DEFAULT_BUILDINGS);
  const [tool, setTool] = useState("small");
  const [cardsPerTurn, setCardsPerTurn] = useState(1);
  const [busy, setBusy] = useState(false);
  const [games, setGames] = useState([]);

  useEffect(() => {
    base44.entities.SkleggleGame.filter({}, { sort: "-created_date", limit: 6 })
      .then((page) => setGames(page.items || []))
      .catch(() => {});
  }, []);

  const buildingCovers = (x, y, w, h) =>
    NUMBERED.some((n) => n.x >= x && n.x < x + w && n.y >= y && n.y < y + h);

  const onBoardClick = (x, y) => {
    const hit = buildings.find((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
    if (hit) {
      setBuildings(buildings.filter((b) => b !== hit));
      return;
    }
    const w = tool === "large" ? 2 : 1;
    const h = tool === "large" ? 2 : 1;
    if (x + w > BOARD_W || y + h > BOARD_H) return;
    if (buildingCovers(x, y, w, h)) {
      toast({ title: "Buildings may not cover a numbered space.", variant: "destructive" });
      return;
    }
    if (buildings.some((b) => x < b.x + b.w && b.x < x + w && y < b.y + b.h && b.y < y + h)) {
      toast({ title: "Buildings may not overlap.", variant: "destructive" });
      return;
    }
    setBuildings([...buildings, { x, y, w, h }]);
  };

  const create = async () => {
    if (busy) return;
    const valid = players.filter((p) => p.name.trim());
    if (valid.length < 2) {
      toast({ title: "Add at least 2 players.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const res = await skCreateGame({ players: valid, buildings, cardsPerTurn });
      if (res.error) {
        toast({ title: "Could not create the game", description: res.error, variant: "destructive" });
      } else {
        navigate("/game/" + res.gameId);
      }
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
              Forgetting to draw costs -3hp on all your heroes and summons, so the app asks every turn. The first drafter is decided by a dice roll.
            </p>
            <Button onClick={create} disabled={busy} className="w-full font-bold text-base h-11 bg-[#8B4513] hover:bg-[#6B4226]">
              {busy ? "Setting up…" : "Create the game →"}
            </Button>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h2 className="font-serif font-bold text-lg">2 · Buildings</h2>
          <div className="flex gap-2 items-center text-sm">
            <span className="text-muted-foreground">Place:</span>
            {[
              { id: "small", label: "Small (1×1)" },
              { id: "large", label: "Large (2×2)" }
            ].map((t) => (
              <button
                key={t.id}
                onClick={() => setTool(t.id)}
                className={"px-3 py-1 rounded-md border text-sm " + (tool === t.id ? "bg-[#3C5885] text-white border-[#3C5885]" : "border-border")}
              >
                {t.label}
              </button>
            ))}
            <span className="text-muted-foreground">· click a building to remove it</span>
          </div>
          <div
            className="grid rounded-lg overflow-hidden border-2 border-[#8B4513] select-none"
            style={{
              gridTemplateColumns: `repeat(${BOARD_W}, 1fr)`,
              aspectRatio: `${BOARD_W} / ${BOARD_H}`,
              background: "#D2B48C"
            }}
          >
            {Array.from({ length: BOARD_H }).map((_, y) =>
              Array.from({ length: BOARD_W }).map((_, x) => {
                const b = buildings.find((bb) => x >= bb.x && x < bb.x + bb.w && y >= bb.y && y < bb.y + bb.h);
                const num = NUMBERED.find((n) => n.x === x && n.y === y);
                return (
                  <div
                    key={x + "," + y}
                    onClick={() => onBoardClick(x, y)}
                    className={"relative " + (b ? "" : "hover:bg-black/10 cursor-pointer")}
                    style={{ border: "1px solid rgba(139,69,19,.25)" }}
                  >
                    {b && <div className="absolute inset-[1px] rounded-sm" style={{ background: "linear-gradient(145deg,#8B5E3C,#6B4226)" }} />}
                    {num && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <span className="w-[70%] h-[70%] rounded-full bg-[#8B4513] text-white text-[7px] flex items-center justify-center font-bold">{num.x === 2 && num.y === 2 ? "1" : num.x === 10 && num.y === 2 ? "6" : num.x === 18 && num.y === 2 ? "3" : num.x === 2 && num.y === 10 ? "4" : num.x === 10 && num.y === 10 ? "5" : "2"}</span>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            Buildings may go anywhere except on a numbered space (the numbered circles). In the physical game the count is your choice — the default here is 3 small + 1 large.
          </p>
        </div>
      </section>
    </div>
  );
}