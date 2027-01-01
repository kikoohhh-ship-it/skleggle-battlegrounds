import React, { useEffect, useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Copy, Crown, Check, Hourglass } from "lucide-react";
import { skGetLobby, skStartGame, skJoinLobby, skDeclineRematch, skUpdatePlayoff } from "@/lib/skleggle";
import { seatTokenFor, rememberSeat } from "@/lib/online";
import PlayoffSetup from "@/components/skleggle/PlayoffSetup";
import { MED_PAGE, MED_PANEL, MED_PARCHMENT, MED_BTN, MED_BTN_ON, MED_INPUT, MED_TITLE } from "@/lib/medieval";

export default function LobbyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [seat, setSeat] = useState(() => seatTokenFor(id));
  const [lobby, setLobby] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [joinName, setJoinName] = useState("");
  const [setup, setSetup] = useState(null);
  const [setupDirty, setSetupDirty] = useState(false);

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

  const playoffOn = !!(lobby && lobby.playoff && lobby.playoff.enabled);

  // the host's playoff setup follows the lobby until the host edits it
  useEffect(() => {
    if (!playoffOn || setupDirty) return;
    const ids = lobby.players.map((p) => p.id);
    const po = lobby.playoff;
    const order = po.order && po.order.length === ids.length ? po.order : ids;
    const cards = {};
    ids.forEach((pid) => {
      cards[pid] = { starred: 0, upgrade: 0, item: 0, ...((po.cards && po.cards[pid]) || {}) };
    });
    setSetup({ order, cards });
  }, [lobby, playoffOn, setupDirty]);

  const savePlayoff = async () => {
    if (!setup) return;
    setBusy(true);
    try {
      const r = await skUpdatePlayoff(id, seat, setup.order, setup.cards);
      if (r.error) toast({ title: "Could not save", description: r.error, variant: "destructive" });
      else {
        setSetupDirty(false);
        setLobby((prev) => (prev ? { ...prev, playoff: r.playoff } : prev));
      }
    } finally {
      setBusy(false);
    }
  };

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
      // a playoff game locks in the host's setup as it starts — save it first
      if (playoffOn && setup && (setupDirty || !lobby.playoff.order)) {
        const saved = await skUpdatePlayoff(id, seat, setup.order, setup.cards);
        if (saved.error) {
          toast({ title: "Could not start", description: saved.error, variant: "destructive" });
          return;
        }
        setSetupDirty(false);
      }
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
      <div className={`${MED_PAGE} p-8 text-center space-y-3`}>
        <p className="text-[#E8A08A] font-semibold">{error}</p>
        <Button asChild className={`${MED_BTN} ${MED_BTN_ON}`}>
          <Link to="/play">Back to Play</Link>
        </Button>
      </div>
    );
  }

  if (!lobby) return <div className={`${MED_PAGE} p-8 text-center text-[#B9A98C]`}>Loading the lobby…</div>;

  const host = lobby.players[0];
  const isHost = lobby.you && host && lobby.you === host.id;
  const claimed = lobby.players.filter((p) => p.claimed).length;
  const rematch = lobby.rematch || null;
  const readyCount = rematch ? rematch.ready : 0;
  const waiting = rematch ? lobby.players.filter((p) => !p.rematchReady) : [];

  return (
    <div className={`${MED_PAGE} max-w-3xl mx-auto p-4 lg:p-8 space-y-6`}>
      <div className="flex items-center gap-3">
        <Link to="/play" className="text-[#B9A98C] hover:text-[#E8C15A]">
          <ArrowLeft className="w-5 h-5" />
        </Link>
        <h1 className={`${MED_TITLE} text-base sm:text-lg`}>{rematch ? "REMATCH" : "LOBBY"}</h1>
        {playoffOn && (
          <span className="rounded border border-[#E8C15A] bg-[#3A2C20] px-2 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#E8C15A]">
            Playoff game
          </span>
        )}
      </div>

      {!rematch && (
      <div className={`${MED_PARCHMENT} p-6 text-center space-y-2`}>
        <div className="font-pixel-display text-sm font-bold uppercase tracking-wide text-[#6B3F17]">Share this code</div>
        <div className="font-mono font-black text-5xl tracking-[0.3em] text-[#8B4513]">{lobby.code}</div>
        <Button variant="outline" size="sm" onClick={copyCode} className={`mt-1 ${MED_BTN}`}>
          <Copy className="w-4 h-4 mr-1" /> Copy code
        </Button>
      </div>
      )}

      <section className={`${MED_PANEL} p-4 space-y-2`}>
        <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A]">
          {rematch ? `Ready (${readyCount}/${lobby.players.length})` : `Players (${claimed}/${lobby.players.length})`}
        </h2>
        {lobby.players.map((p, i) => (
          <div key={p.id} className="flex items-center gap-2 rounded border border-[#5A4630] bg-[#1D1611] p-2">
            <span className="w-4 h-4 rounded-full border border-black/40" style={{ background: p.color }} />
            <span className="text-sm font-semibold flex-1 truncate">{p.claimed ? p.name : "Open seat"}</span>
            {i === 0 && <Crown className="w-4 h-4 text-[#E8C15A]" />}
            {(rematch ? p.rematchReady : p.claimed) ? (
              <span className="text-xs font-bold text-[#8FD19E] flex items-center gap-1"><Check className="w-3.5 h-3.5" /> Ready</span>
            ) : (
              <span className="text-xs text-[#B9A98C] flex items-center gap-1"><Hourglass className="w-3.5 h-3.5" /> Waiting</span>
            )}
          </div>
        ))}
      </section>

      {!rematch && (
        <PlayoffSetup
          lobby={lobby}
          setup={setup}
          onChange={(next) => {
            setSetup(next);
            setSetupDirty(true);
          }}
          onSave={savePlayoff}
          isHost={isHost}
          busy={busy}
          dirty={setupDirty}
        />
      )}

      {rematch && rematch.discontinued ? (
        <section className="rounded-lg border-2 border-[#D98C5F] bg-[#3A1A14] p-4 space-y-2 text-center text-[#F7E8D8]">
          <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#F0A58A]">Rematch discontinued</h2>
          <p className="text-sm text-[#E8C0B0]">
            {rematch.declinedBy ? `${rematch.declinedBy} chose not to play again` : "A player chose not to play again"} — the rematch lobby was closed.
          </p>
          <div className="flex gap-2 justify-center">
            <Button variant="outline" className={MED_BTN} onClick={() => navigate("/game/" + rematch.origin)}>Back to the game</Button>
            <Button asChild className={`${MED_BTN} ${MED_BTN_ON}`}>
              <Link to="/play">Back to Play</Link>
            </Button>
          </div>
        </section>
      ) : rematch ? (
        <section className={`${MED_PANEL} p-4 space-y-3 text-center`}>
          <p className="text-sm font-semibold">
            {waiting.length
              ? `Waiting for ${waiting.map((p) => p.name).join(", ")} to hit Play Again…`
              : "Everyone is ready — starting the new game…"}
          </p>
          <p className="text-xs text-[#B9A98C]">
            When everyone is ready the game restarts with a whole new draft — roll the dice again for first pick.
            If anyone declines, the rematch is cancelled.
          </p>
          <Button variant="outline" className={MED_BTN} onClick={decline} disabled={busy}>Leave the rematch</Button>
        </section>
      ) : !lobby.you ? (
        <section className={`${MED_PANEL} p-4 space-y-3`}>
          <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A]">Take a seat</h2>
          <p className="text-sm text-[#B9A98C]">You opened this lobby without a seat — join it here.</p>
          <input
            className={`w-full h-10 rounded-none border-2 px-3 text-sm ${MED_INPUT}`}
            value={joinName}
            onChange={(e) => setJoinName(e.target.value)}
            placeholder="Your team name"
            maxLength={24}
          />
          <Button onClick={joinHere} disabled={busy} className={`${MED_BTN} w-full`}>
            Join this lobby
          </Button>
        </section>
      ) : isHost ? (
        <div className="space-y-2">
          <Button
            onClick={start}
            disabled={busy || claimed < 2 || (playoffOn && claimed < lobby.players.length)}
            className={`${MED_BTN} ${MED_BTN_ON} w-full h-11`}
          >
            {claimed < 2
              ? "Waiting for another player…"
              : playoffOn && claimed < lobby.players.length
              ? "Waiting for every seat to fill…"
              : "Start the game →"}
          </Button>
          <p className="text-xs text-center text-[#B9A98C]">
            {playoffOn
              ? "A playoff game starts once every seat is filled — the host's draft order and starting cards are locked in when it begins."
              : "Everyone at the table drafts and plays from their own device. Empty seats are skipped."}
          </p>
        </div>
      ) : (
        <div className={`${MED_PANEL} p-4 text-center text-sm text-[#B9A98C]`}>
          You are seated as <b className="text-[#F0E4C8]">{lobby.players.find((p) => p.id === lobby.you)?.name}</b>. Waiting for the host to start…
        </div>
      )}
    </div>
  );
}