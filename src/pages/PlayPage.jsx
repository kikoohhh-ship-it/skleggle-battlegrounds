import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Crown, LogIn, Users, Smartphone } from "lucide-react";
import { skCreateLobby, skJoinLobby } from "@/lib/skleggle";
import { rememberSeat, myGames } from "@/lib/online";
import { useAuth } from "@/lib/AuthContext";

export default function PlayPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [tab, setTab] = useState(null);
  const [hostName, setHostName] = useState("");
  const [teams, setTeams] = useState(2);

  const [joinCode, setJoinCode] = useState("");
  const [joinName, setJoinName] = useState("");
  const [busy, setBusy] = useState(false);
  const { user } = useAuth();
  const games = myGames();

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
      const r = await skCreateLobby({ hostName, teams });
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
    <div className="max-w-3xl mx-auto p-4 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">Play a game</h1>
      </div>

      {user ? (
        <p className="rounded-lg border border-border bg-card px-3 py-2 text-xs text-muted-foreground">
          Signed in as <b className="text-foreground">{user.full_name || user.email}</b> — games you host or join are
          saved to your profile.
        </p>
      ) : (
        <p className="rounded-lg border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
          Playing as a guest.{" "}
          <Link to="/login?returnTo=%2Fplay" className="font-bold text-[hsl(var(--theme-primary-text-1))]">
            Sign in
          </Link>{" "}
          to keep your wins and placements.
        </p>
      )}

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          onClick={() => setTab("host")}
          className={
            "rounded-xl border-2 p-5 text-left transition-colors " +
            (tab === "host" ? "border-[#8B4513] bg-[#8B4513]/5" : "border-border bg-card hover:border-[#8B4513]/60")
          }
        >
          <Crown className="w-7 h-7 text-[hsl(var(--theme-primary-text-1))] mb-2" />
          <div className="font-serif font-bold text-lg">Host a game</div>
          <div className="text-sm text-muted-foreground">Create a lobby and share its code</div>
        </button>
        <button
          onClick={() => setTab("join")}
          className={
            "rounded-xl border-2 p-5 text-left transition-colors " +
            (tab === "join" ? "border-[#3C5885] bg-[#3C5885]/5" : "border-border bg-card hover:border-[#3C5885]/60")
          }
        >
          <LogIn className="w-7 h-7 text-[hsl(var(--theme-secondary-text-1))] mb-2" />
          <div className="font-serif font-bold text-lg">Join a game</div>
          <div className="text-sm text-muted-foreground">Enter the code from the host</div>
        </button>
      </div>

      {tab === "host" && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <label className="text-sm font-semibold block">Your name</label>
          <input
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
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
                className="mt-1 w-full h-10 border border-input rounded-md bg-background px-2 text-sm"
              >
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n} value={n}>{n} teams</option>
                ))}
              </select>
            </label>
            <p className="text-xs text-muted-foreground">Every turn begins with 2 cards drawn automatically.</p>
          </div>
          <Button onClick={host} disabled={busy} className="w-full h-11 font-bold bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-secondary-foreground-background-1))]">
            {busy ? "Creating lobby…" : "Create lobby →"}
          </Button>
        </div>
      )}

      {tab === "join" && (
        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <label className="text-sm font-semibold block">Lobby code</label>
          <input
            className="w-full h-12 rounded-md border-2 border-input bg-background px-3 text-xl font-mono font-black tracking-[0.3em] uppercase text-center"
            value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            placeholder="ABCDE"
            maxLength={5}
          />
          <label className="text-sm font-semibold block">Your name</label>
          <input
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your team name"
            maxLength={24}
          />
          <Button onClick={join} disabled={busy} className="w-full h-11 font-bold bg-[hsl(var(--theme-secondary-background-2))] hover:bg-[hsl(var(--theme-primary-background-2))]">
            {busy ? "Joining…" : "Join lobby →"}
          </Button>
        </div>
      )}

      {games.length > 0 && (
        <section className="rounded-xl border border-border bg-card p-4 space-y-2">
          <h2 className="font-serif font-bold text-lg flex items-center gap-2"><Users className="w-5 h-5" /> Your games</h2>
          {games.map((g) => (
            <Link
              key={g.gameId}
              to={"/lobby/" + g.gameId}
              className="flex items-center gap-2 rounded-lg border border-border p-2 hover:border-[hsl(var(--theme-secondary-border-1))] hover:bg-[#3C5885]/5"
            >
              <span className="font-mono font-bold text-sm text-[hsl(var(--theme-primary-text-1))]">{g.code || "—"}</span>
              <span className="text-sm flex-1 truncate">{g.name || "Your seat"}</span>
              <span className="text-xs text-muted-foreground">Open →</span>
            </Link>
          ))}
        </section>
      )}

      <Link
        to="/hotseat"
        className="flex items-center gap-2 rounded-xl border border-dashed border-border p-4 text-sm hover:border-[hsl(var(--theme-primary-border-1))] hover:bg-[#8B4513]/5"
      >
        <Smartphone className="w-5 h-5 text-[hsl(var(--theme-primary-text-1))]" />
        <span className="font-semibold">Play on this device</span>
        <span className="text-muted-foreground">— hotseat, pass the device between players</span>
      </Link>
    </div>
  );
}