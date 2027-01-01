import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Dices, Plus, Trash2, Home as HomeIcon, ArrowLeft } from "lucide-react";
import PlayoffSetup from "@/components/skleggle/PlayoffSetup";
import { skCreateGame, TEAM_COLORS } from "@/lib/skleggle";
import { useAuth } from "@/lib/AuthContext";
import { MED_PAGE, MED_PANEL, MED_BTN, MED_BTN_ON, MED_INPUT, MED_TITLE } from "@/lib/medieval";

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
  const [playoff, setPlayoff] = useState(false);
  const [poSetup, setPoSetup] = useState(null);
  const validPlayers = players.filter((p) => p.name.trim());

  // the playoff setup follows the team list: seats that stay keep their cards
  useEffect(() => {
    const ids = validPlayers.map((_, i) => "p" + i);
    setPoSetup((prev) => {
      if (!prev) {
        const cards = {};
        ids.forEach((id) => (cards[id] = { starred: 0, upgrade: 0, item: 0 }));
        return { order: ids, cards };
      }
      const order = prev.order.filter((id) => ids.includes(id));
      ids.forEach((id) => {
        if (!order.includes(id)) order.push(id);
      });
      const cards = {};
      ids.forEach((id) => (cards[id] = prev.cards[id] || { starred: 0, upgrade: 0, item: 0 }));
      return { order, cards };
    });
  }, [validPlayers.length]);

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
      const config = { players: valid, mySeatIndex: seatIdx >= 0 ? seatIdx : undefined };
      if (playoff && poSetup) {
        config.playoff = true;
        config.playoffOrder = poSetup.order.map((id) => Number(id.slice(1)));
        config.playoffCards = {};
        poSetup.order.forEach((id) => {
          config.playoffCards[Number(id.slice(1))] = poSetup.cards[id];
        });
      }
      const res = await skCreateGame(config);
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
    <div className={`${MED_PAGE} max-w-5xl mx-auto p-4 lg:p-8 space-y-6`}>
      <div className="flex items-center gap-3">
        <Link to="/play" className="text-[#B9A98C] hover:text-[#E8C15A]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className={`${MED_TITLE} text-base sm:text-lg`}>PLAY ON THIS DEVICE</h1>
      </div>

      <section className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-4">
          <div className={`${MED_PANEL} space-y-3 rounded-lg py-4 px-4`}>
            <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A] flex items-center gap-2">
              <Dices className="w-5 h-5" /> 1 · Teams
            </h2>
            {players.map((pl, i) =>
            <div key={i} className="flex items-center gap-2">
                <input
                className={`flex-1 h-9 rounded-none border-2 px-3 text-sm ${MED_INPUT}`}
                value={pl.name}
                onChange={(e) => setPlayers(players.map((p, j) => j === i ? { ...p, name: e.target.value } : p))}
                placeholder={"Player " + (i + 1)} />

                <div className="flex gap-1">
                  {TEAM_COLORS.map((c) =>
                <button
                  key={c.hex}
                  title={c.name}
                  onClick={() => setPlayers(players.map((p, j) => j === i ? { ...p, color: c.hex } : p))}
                  className={"w-6 h-6 rounded-full border-2 " + (pl.color === c.hex ? "border-[#E8C15A] scale-110" : "border-transparent")}
                  style={{ background: c.hex }} />

                )}
                </div>
                {players.length > 2 &&
              <button onClick={() => setPlayers(players.filter((_, j) => j !== i))} className="text-[#B9A98C] hover:text-[#E8A08A]">
                    <Trash2 className="w-4 h-4" />
                  </button>
              }
              </div>
            )}
            {players.length < 8 &&
            <Button variant="outline" size="sm" className={MED_BTN} onClick={() => setPlayers([...players, { name: "Player " + (players.length + 1), color: TEAM_COLORS[players.length % TEAM_COLORS.length].hex }])}>
                <Plus className="w-4 h-4 mr-1" /> Add player
              </Button>
            }
            {user && (
              <label className="block text-xs font-semibold text-[#B9A98C]">
                Which team is yours?
                <select
                  value={mySeat}
                  onChange={(e) => setMySeat(Number(e.target.value))}
                  className={`mt-1 w-full h-9 rounded-none border-2 px-2 text-sm ${MED_INPUT}`}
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
            <p className="text-xs text-[#B9A98C]">Everyone passes the device between turns. 2 to 8 teams.</p>
          </div>

          <div className={`${MED_PANEL} p-4 space-y-3`}>
            <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A] flex items-center gap-2">
              <HomeIcon className="w-5 h-5" /> 2 · Start the game
            </h2>
            <p className="text-xs text-[#B9A98C]">Every turn begins with 2 cards drawn automatically.</p>
            <button
              type="button"
              onClick={() => setPlayoff((v) => !v)}
              className={
                "w-full rounded-lg border-2 p-3 text-left transition-colors " +
                (playoff
                  ? "border-[#E8C15A] bg-[#3A2C20] shadow-[inset_0_0_0_2px_#C89B3C]"
                  : "border-[#5A4630] bg-[#241B15] hover:border-[#C89B3C]")
              }
            >
              <div className="flex items-center gap-2">
                <span
                  className={
                    "w-4 h-4 border-2 border-[#C89B3C] flex items-center justify-center text-[#1D1611] " +
                    (playoff ? "bg-[#E8C15A]" : "bg-[#1D1611]")
                  }
                >
                  {playoff ? "✓" : ""}
                </span>
                <span className="font-pixel-display font-bold uppercase tracking-wide text-sm text-[#E8C15A]">
                  Playoff game
                </span>
              </div>
              <div className="mt-1 text-xs text-[#B9A98C]">
                You set the draft order (which is also the turn order) and how many starred upgrades, regular upgrades
                and items each player starts with after the draft.
              </div>
            </button>
            <Button onClick={create} disabled={busy} className={`${MED_BTN} ${MED_BTN_ON} w-full h-11`}>
              {busy ? "Setting up…" : "Create the game →"}
            </Button>
          </div>
        </div>

        {playoff && poSetup && (
          <PlayoffSetup
            lobby={{
              players: validPlayers.map((p, i) => ({ id: "p" + i, name: p.name, color: p.color })),
              playoff: { enabled: true }
            }}
            setup={poSetup}
            onChange={setPoSetup}
            isHost
            hideSave
            busy={busy}
          />
        )}
      </section>
    </div>);
}