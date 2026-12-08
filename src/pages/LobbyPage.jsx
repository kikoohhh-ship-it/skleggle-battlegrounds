import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy, Crown, Check, Hourglass } from "lucide-react";
import { skGetLobby, skStartGame, skJoinLobby, skDeclineRematch } from "@/lib/skleggle";
import { seatTokenFor, rememberSeat } from "@/lib/online";

export default function LobbyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [seat, setSeat] = useState(() => seatTokenFor(id));
  const [lobby, setLobby] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joinName, setJoinName] = useState("");

  useEffect(() => {
    let live = true;
    const load = () =>
      skGetLobby(id, seat)
        .then((r) => {
          if (!live) return;
          if (r.error) setError(r.error);
          else {
            setError(null);
            setLobby(r);
          }
        })
        .catch((e) => live && setError(e.message || "Could not reach the lobby."));
    load();
    const timer = setInterval(load, 3000);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [id, seat]);

  useEffect(() => {
    if (lobby && lobby.status !== "lobby") navigate("/game/" + id, { replace: true });
  }, [lobby, id, navigate]);

  const copyCode = () => {
    if (!lobby || !lobby.code) return;
    navigator.clipboard.writeText(lobby.code).then(
      () => toast({ title: "Code copied", description: "Send it to the other players." }),
      () => toast({ title: "Copy failed — write the code down instead.", variant: "destructive" })
    );
  };

  const start = async () => {
    setBusy(true);
    try {
      const r = await skStartGame(id, seat);
      if (r.error) toast({ title: "Could not start", description: r.error, variant: "destructive" });
      else navigate("/game/" + id);
    } finally {
      setBusy(false);
    }
  };

  const decline = async () => {
    setBusy(true);
    try {
      const r = await skDeclineRematch(id, seat);
      if (r.error) toast({ title: "Could not decline", description: r.error, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const joinHere = async () => {
    if (!joinName.trim()) {
      toast({ title: "Enter your name first.", variant: "destructive" });
      return;
    }
    setBusy(true);
    try {
      const r = await skJoinLobby(lobby.code, joinName);
      if (r.error) {
        toast({ title: "Could not join", description: r.error, variant: "destructive" });
      } else {
        rememberSeat({ gameId: id, token: r.token, name: joinName, code: r.code });
        setSeat(r.token);
      }
    } finally {
      setBusy(false);
    }
  };

  if (error) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-destructive font-semibold">{error}</p>
        <Button asChild>
          <Link to="/play">Back to Play</Link>
        </Button>
      </div>
    );
  }

  if (!lobby) return <div className="p-8 text-center text-muted-foreground">Loading the lobby…</div>;

  const host = lobby.players[0];
  const isHost = lobby.you && host && lobby.you === host.id;
  const claimed = lobby.players.filter((p) => p.claimed).length;
  const rematch = lobby.rematch || null;
  const readyCount = rematch ? rematch.ready : 0;
  const waiting = rematch ? lobby.players.filter((p) => !p.rematchReady) : [];

  return (
    <div className="max-w-3xl mx-auto p-4 lg:p-8 space-y-6">
      <div className="flex items-center gap-3">
        <Link to="/play" className="text-muted-foreground hover:text-foreground">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">{rematch ? "Rematch" : "Lobby"}</h1>
      </div>

      {!rematch && (
      <div className="rounded-2xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-card p-6 text-center space-y-2">
        <div className="text-sm font-semibold text-muted-foreground">Share this code</div>
        <div className="font-mono font-black text-5xl tracking-[0.3em] text-[hsl(var(--theme-primary-text-1))]">{lobby.code}</div>
        <Button variant="outline" size="sm" onClick={copyCode} className="mt-1">
          <Copy className="w-4 h-4 mr-1" /> Copy code
        </Button>
      </div>
      )}

      <section className="rounded-xl border border-border bg-card p-4 space-y-2">
        <h2 className="font-serif font-bold text-lg">
          {rematch ? `Ready (${readyCount}/${lobby.players.length})` : `Players (${claimed}/${lobby.players.length})`}
        </h2>
        {lobby.players.map((p, i) => (
          <div key={p.id} className="flex items-center gap-2 rounded-lg border border-border p-2">
            <span className="w-4 h-4 rounded-full border border-black/20" style={{ background: p.color }} />
            <span className="text-sm font-semibold flex-1 truncate">{p.claimed ? p.name : "Open seat"}</span>
            {i === 0 && <Crown className="w-4 h-4 text-[hsl(var(--theme-primary-text-1))]" />}
            {(rematch ? p.rematchReady : p.claimed) ? (
              <span className="text-xs font-bold text-green-700 flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Ready</span>
            ) : (
              <span className="text-xs text-muted-foreground flex items-center gap-1"><Hourglass className="w-3.5 h-3.5" /> Waiting</span>
            )}
          </div>
        ))}
      </section>

      {rematch && rematch.discontinued ? (
        <section className="rounded-xl border-2 border-red-300 bg-red-50 p-4 space-y-2 text-center">
          <h2 className="font-serif font-bold text-lg text-red-800">Rematch discontinued</h2>
          <p className="text-sm text-red-700">
            {rematch.declinedBy ? `${rematch.declinedBy} chose not to play again` : "A player chose not to play again"} — the rematch lobby was closed.
          </p>
          <div className="flex gap-2 justify-center">
            <Button variant="outline" onClick={() => navigate("/game/" + rematch.origin)}>Back to the game</Button>
            <Button asChild>
              <Link to="/play">Back to Play</Link>
            </Button>
          </div>
        </section>
      ) : rematch ? (
        <section className="rounded-xl border border-border bg-card p-4 space-y-3 text-center">
          <p className="text-sm font-semibold">
            {waiting.length
              ? `Waiting for ${waiting.map((p) => p.name).join(", ")} to hit Play Again…`
              : "Everyone is ready — starting the new game…"}
          </p>
          <p className="text-xs text-muted-foreground">
            When everyone is ready the game restarts with a whole new draft — roll the dice again for first pick.
            If anyone declines, the rematch is cancelled.
          </p>
          <Button variant="outline" onClick={decline} disabled={busy}>Leave the rematch</Button>
        </section>
      ) : !lobby.you ? (
        <section className="rounded-xl border border-border bg-card p-4 space-y-3">
          <h2 className="font-serif font-bold text-lg">Take a seat</h2>
          <p className="text-sm text-muted-foreground">You opened this lobby without a seat — join it here.</p>
          <input
            className="w-full h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your team name"
            maxLength={24}
          />
          <Button onClick={joinHere} disabled={busy} className="w-full font-bold bg-[hsl(var(--theme-secondary-background-2))] hover:bg-[hsl(var(--theme-primary-background-2))]">
            Join this lobby
          </Button>
        </section>
      ) : isHost ? (
        <div className="space-y-2">
          <Button onClick={start} disabled={busy || claimed < 2} className="w-full h-11 font-bold bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-secondary-foreground-background-1))]">
            {claimed < 2 ? "Waiting for another player…" : "Start the game →"}
          </Button>
          <p className="text-xs text-center text-muted-foreground">
            Everyone at the table drafts and plays from their own device. Empty seats are skipped.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-card p-4 text-center text-sm text-muted-foreground">
          You are seated as <b className="text-foreground">{lobby.players.find((p) => p.id === lobby.you)?.name}</b>. Waiting for the host to start…
        </div>
      )}
    </div>
  );
}