import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Crown, LogIn, Smartphone } from "lucide-react";
import { skCreateLobby, skJoinLobby } from "@/lib/skleggle";
import { rememberSeat } from "@/lib/online";
import MyGames from "@/components/skleggle/MyGames";
import { useAuth } from "@/lib/AuthContext";
import { MED_PAGE, MED_PANEL, MED_BTN, MED_BTN_ON, MED_INPUT, MED_TITLE, MED_LINK } from "@/lib/medieval";

export default function PlayPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [tab, setTab] = useState(null);
  const [hostName, setHostName] = useState("");
  const [teams, setTeams] = useState(2);
  const [playoff, setPlayoff] = useState(false);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();

  // a signed-in player's name fills itself in; their seat is linked for stats
  useEffect(() => {
    if (!user) return;
    setHostName((v) => v || user.full_name || "");
    setJoinName((v) => v || user.full_name || "");
  }, [user]);

  const host = async () => {
    if (busy) return;
    if (!hostName.trim()) {
      toast({ title: "Enter your name first.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const r = await skCreateLobby({ hostName, teams, playoff });
      if (r.error) {
        toast({ title: "Could not create the lobby", description: r.error, variant: "destructive" });
      } else {
        rememberSeat({ gameId: r.gameId, token: r.token, name: hostName, code: r.code });
        navigate("/lobby/" + r.gameId);
      }
    } catch (e) {
      toast({ title: "Could not create the lobby", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const join = async () => {
    if (busy) return;
    if (!joinCode.trim() || !joinName.trim()) {
      toast({ title: "Enter the code and your name.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const r = await skJoinLobby(joinCode, joinName);
      if (r.error) {
        toast({ title: "Could not join", description: r.error, variant: "destructive" });
      } else {
        rememberSeat({ gameId: r.gameId, token: r.token, name: joinName, code: r.code });
        navigate("/lobby/" + r.gameId);
      }
    } catch (e) {
      toast({ title: "Could not join", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${MED_PAGE} mx-auto max-w-3xl p-4 lg:p-8 space-y-6`}>
      <div className="flex items-center gap-3">
        <Link to="/" className="text-[#B9A98C] hover:text-[#E8C15A]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className={`${MED_TITLE} text-base sm:text-lg`}>PLAY A GAME</h1>
      </div>

      {user ? (
        <p className={`${MED_PANEL} px-3 py-2 text-xs text-[#B9A98C]`}>
          Signed in as <b className="text-[#F0E4C8]">{user.full_name || user.email}</b> — games you host or join are
          saved to your profile.
        </p>
      ) : (
        <p className="rounded-lg border-2 border-dashed border-[#5A4630] px-3 py-2 text-xs text-[#B9A98C]">
          Playing as a guest.{" "}
          <Link to="/login?returnTo=%2Fplay" className={MED_LINK}>
            Sign in
          </Link>{" "}
          to keep your wins and placements.
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          onClick={() => setTab("host")}
          className={
            "rounded-lg border-2 p-5 text-left transition-colors " +
            (tab === "host"
              ? "border-[#E8C15A] bg-[#3A2C20] shadow-[inset_0_0_0_2px_#C89B3C,0_3px_0_#0a0806]"
              : "border-[#5A4630] bg-[#241B15] hover:border-[#C89B3C]")
          }
        >
          <Crown className="w-7 h-7 text-[#E8C15A] mb-2" />
          <div className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A]">Host a game</div>
          <div className="text-sm text-[#B9A98C]">Create a lobby and share its code</div>
        </button>
        <button
          onClick={() => setTab("join")}
          className={
            "rounded-lg border-2 p-5 text-left transition-colors " +
            (tab === "join"
              ? "border-[#E8C15A] bg-[#3A2C20] shadow-[inset_0_0_0_2px_#C89B3C,0_3px_0_#0a0806]"
              : "border-[#5A4630] bg-[#241B15] hover:border-[#C89B3C]")
          }
        >
          <LogIn className="w-7 h-7 text-[#E8C15A] mb-2" />
          <div className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A]">Join a game</div>
          <div className="text-sm text-[#B9A98C]">Enter the code from the host</div>
        </button>
      </div>

      {tab === "host" && (
        <div className={`${MED_PANEL} p-4 space-y-3`}>
          <label className="text-sm font-semibold block">Your name</label>
          <input
            className={`w-full h-10 rounded-none border-2 px-3 text-sm ${MED_INPUT}`}
            value={hostName}
            onChange={(e) => setHostName(e.target.value)}
            placeholder="Your team name"
            maxLength={24}
          />
          <div className="grid sm:grid-cols-2 gap-3">
            <label className="text-sm font-semibold block">
              Teams
              <select
                value={teams}
                onChange={(e) => setTeams(Number(e.target.value))}
                className={`mt-1 w-full h-10 rounded-none border-2 px-2 text-sm ${MED_INPUT}`}
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>{n} teams</option>
                ))}
              </select>
            </label>
            <p className="text-xs text-[#B9A98C]">Every turn begins with 2 cards drawn automatically.</p>
          </div>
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
              The host sets the draft order (which is also the turn order) and how many starred upgrades, regular
              upgrades and items each player starts with after the draft.
            </div>
          </button>
          <Button onClick={host} disabled={busy} className={`${MED_BTN} ${MED_BTN_ON} w-full h-11`}>
            {busy ? "Creating lobby…" : "Create lobby →"}
          </Button>
        </div>
      )}

      {tab === "join" && (
        <div className={`${MED_PANEL} p-4 space-y-3`}>
          <label className="text-sm font-semibold block">Lobby code</label>
          <input
            className={`w-full h-12 rounded-none border-2 px-3 text-xl font-mono font-black tracking-[0.3em] uppercase text-center ${MED_INPUT}`}
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ABCDE"
            maxLength={5}
          />
          <label className="text-sm font-semibold block">Your name</label>
          <input
            className={`w-full h-10 rounded-none border-2 px-3 text-sm ${MED_INPUT}`}
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your team name"
            maxLength={24}
          />
          <Button onClick={join} disabled={busy} className={`${MED_BTN} w-full h-11`}>
            {busy ? "Joining…" : "Join lobby →"}
          </Button>
        </div>
      )}

      <MyGames />

      <Link
        to="/hotseat"
        className="flex items-center gap-2 rounded-lg border-2 border-dashed border-[#5A4630] p-4 text-sm hover:border-[#C89B3C] hover:bg-[#2E241C]"
      >
        <Smartphone className="w-5 h-5 text-[#E8C15A]" />
        <span className="font-semibold text-[#F0E4C8]">Play on this device</span>
        <span className="text-[#B9A98C]">— hotseat, pass the device between players</span>
      </Link>
    </div>
  );
}