import React, { useEffect, useMemo, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ScrollText, Users, Trophy, Dices, Layers } from "lucide-react";
import Board from "@/components/skleggle/Board";
import HeroCard from "@/components/skleggle/HeroCard";
import PlayerList from "@/components/skleggle/PlayerList";
import CombatLog from "@/components/skleggle/CombatLog";
import DraftPanel from "@/components/skleggle/DraftPanel";
import ActionBar from "@/components/skleggle/ActionBar";
import {
  skGetState,
  skDoAction,
  k,
  pieceAt,
  piecesAt,
  getPiece,
  heroDef,
  allPieces,
  reachable,
  buildPath,
  attackTargets,
  punchTargets,
  buildingAt,
  wallAt,
  cheb
} from "@/lib/skleggle";

export default function GamePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState(null);

  useEffect(() => {
    let live = true;
    skGetState(id)
      .then((r) => {
        if (!live) return;
        if (r.error) setError(r.error);
        else setState(r.state);
      })
      .catch((e) => setError(e.message || "Could not load the game."));
    return () => {
      live = false;
    };
  }, [id]);

  const act = async (action) => {
    if (busy) return false;
    setBusy(true);
    try {
      const r = await skDoAction(id, action);
      if (r.error) {
        toast({ title: "Invalid action", description: r.error, variant: "destructive" });
        return false;
      }
      setState(r.state);
      return true;
    } catch (e) {
      toast({ title: "Connection problem", description: e.message, variant: "destructive" });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const currentPlayer = state && state.turn ? state.players[state.turn.playerIndex] : null;
  const selPiece = sel ? getPiece(state, sel) : null;

  // ---------------------------------------------------------------- highlights
  const highlights = useMemo(() => {
    const h = {};
    if (!state) return h;
    if (state.phase === "placement") {
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++)
          if (!buildingAt(state, x, y)) h[k(x, y)] = "place";
      return h;
    }
    if (!selPiece || !mode || state.phase !== "playing") return h;
    const p = selPiece;
    if (mode.type === "move") {
      const { map } = reachable(state, p, !!mode.underground);
      Object.entries(map).forEach(([key]) => {
        h[key] = "move";
      });
    } else if (mode.type === "attack") {
      const { targets, wallKeys } = attackTargets(state, p);
      targets.forEach((t) => (h[k(t.pos.x, t.pos.y)] = "target"));
      wallKeys.forEach((q) => (h[k(q.x, q.y)] = "target"));
    } else if (mode.type === "punch") {
      punchTargets(state, p).forEach((t) => (h[k(t.pos.x, t.pos.y)] = "target"));
    } else if (mode.type === "fly" || mode.type === "ultFly") {
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++)
          if (!buildingAt(state, x, y) && !wallAt(state, x, y)) h[k(x, y)] = "fly";
    } else if (mode.type === "coals") {
      for (let x = 0; x < 20; x++)
        for (let y = 0; y < 12; y++) {
          let near = 99;
          for (let dx = 0; dx < 5; dx++)
            for (let dy = 0; dy < 5; dy++) near = Math.min(near, cheb({ x: x + dx, y: y + dy }, p.pos));
          if (near <= 1) h[k(x, y)] = "coals";
        }
    } else if (mode.type === "wall") {
      const horiz = mode.orientation !== "vertical";
      for (let x = 0; x < (horiz ? 22 : 24); x++)
        for (let y = 0; y < (horiz ? 16 : 14); y++) {
          const squares = horiz
            ? [0, 1, 2].map((i) => ({ x: x + i, y }))
            : [0, 1, 2].map((i) => ({ x, y: y + i }));
          if (squares.some((q) => buildingAt(state, q.x, q.y) || wallAt(state, q.x, q.y) || pieceAt(state, q.x, q.y))) continue;
          if (squares.some((q) => cheb(q, p.pos) > 10)) continue;
          h[k(x, y)] = "wall";
        }
    } else if (mode.type === "burn") {
      state.buildings.forEach((b) => {
        for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) h[k(x, y)] = "burn";
      });
    } else if (mode.type === "abilityTarget") {
      allPieces(state).forEach((t) => {
        if (t.playerId === p.playerId) return;
        if (t.kind === "hero" && t.underground) return;
        if (cheb(p.pos, t.pos) > mode.range) return;
        h[k(t.pos.x, t.pos.y)] = "target";
      });
    } else if (mode.type === "shankAlly") {
      allPieces(state).forEach((t) => {
        if (t.kind === "hero" && t.playerId === p.playerId && t.id !== p.id) h[k(t.pos.x, t.pos.y)] = "ally";
      });
    } else if (mode.type === "shankEnemy" || mode.type === "maggieUlt") {
      allPieces(state).forEach((t) => {
        if (t.playerId !== p.playerId) return;
        if (t.kind === "hero" && t.underground) return;
        if (mode.type === "maggieUlt" && (cheb(p.pos, t.pos) > 10)) return;
        h[k(t.pos.x, t.pos.y)] = "target";
      });
    }
    return h;
  }, [state, selPiece, mode]);

  // ---------------------------------------------------------------- cell clicks
  const onCell = async (x, y) => {
    if (!state || busy) return;
    if (state.phase === "draft") return;
    if (state.phase === "placement") {
      const heroId = state.placement.sequence[state.placement.index];
      const hero = state.heroes[heroId];
      await act({ type: "placeHero", playerId: hero.playerId, x, y });
      return;
    }
    if (state.phase !== "playing" || state.pendingChoice) return;
    if (!mode) {
      const here = piecesAt(state, x, y);
      if (here.length) {
        // several characters can share a square — clicking cycles through them
        const idx = here.findIndex((q) => sel && sel.kind === q.kind && sel.id === q.id);
        const next = idx >= 0 ? here[(idx + 1) % here.length] : here[0];
        setSel({ kind: next.kind, id: next.id });
        setMode(null);
      }
      return;
    }
    const p = selPiece;
    const key = k(x, y);
    if (mode.type === "move") {
      const { map } = reachable(state, p, !!mode.underground);
      if (map[key]) {
        const path = buildPath(map, key);
        await act({ type: "movePath", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, path, underground: !!mode.underground });
        setMode(null);
      }
      return;
    }
    if (mode.type === "attack") {
      const t = piecesAt(state, x, y).find((q) => q.playerId !== p.playerId) || null;
      if (t) {
        await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      } else if (!t && wallAt(state, x, y)) {
        await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: "wall", targetPos: { x, y } });
        setMode(null);
      }
      return;
    }
    if (mode.type === "punch") {
      const t = piecesAt(state, x, y).find((q) => q.playerId !== p.playerId) || null;
      if (t) {
        await act({ type: "punch", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      }
      return;
    }
    if (mode.type === "abilityTarget") {
      const t = piecesAt(state, x, y).find((q) => q.playerId !== p.playerId) || null;
      if (t) {
        await act({ type: mode.ability, playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      }
      return;
    }
    if (mode.type === "fly") {
      await act({ type: "tactical", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x, y } });
      setMode(null);
      return;
    }
    if (mode.type === "ultFly") {
      await act({ type: "ultimate", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x, y } });
      setMode(null);
      return;
    }
    if (mode.type === "coals") {
      await act({ type: "tactical", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x, y } });
      setMode(null);
      return;
    }
    if (mode.type === "wall") {
      await act({ type: "tactical", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x, y }, orientation: mode.orientation });
      setMode(null);
      return;
    }
    if (mode.type === "burn") {
      await act({ type: "fernandoBurn", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, x, y });
      setMode(null);
      return;
    }
    if (mode.type === "shankAlly") {
      const t = piecesAt(state, x, y).find((q) => q.kind === "hero" && q.playerId === p.playerId) || null;
      if (t) {
        setMode({ type: "shankEnemy", allyId: t.id });
      }
      return;
    }
    if (mode.type === "shankEnemy") {
      const t = piecesAt(state, x, y).find((q) => q.kind === "hero" && q.playerId !== p.playerId) || null;
      if (t) {
        await act({ type: "ultimate", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, allyId: mode.allyId, targetKind: "hero", targetId: t.id });
        setMode(null);
      }
      return;
    }
    if (mode.type === "maggieUlt") {
      const t = piecesAt(state, x, y).find((q) => q.playerId !== p.playerId) || null;
      if (t) {
        await act({ type: "ultimate", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      }
      return;
    }
  };

  // ---------------------------------------------------------------- ability modes
  const setAbilityMode = (m) => {
    setMode(null);
    if (!m) return;
    const def = selPiece ? heroDef(state, selPiece) : null;
    if (!selPiece || !def) return;
    if (m === "move") return setMode({ type: "move" });
    if (m === "moveUnder") return setMode({ type: "move", underground: true });
    if (m === "attack") return setMode({ type: "attack" });
    if (m === "punch") return setMode({ type: "punch" });
    if (m === "tactical") {
      const id = def.id;
      if (id === "monk_clazo") return setMode({ type: "abilityTarget", ability: "tactical", range: 8, label: "Deep Breath: pick a target to push 5 spaces" });
      if (id === "shank") return setMode({ type: "abilityTarget", ability: "tactical", range: 10, label: "Poison Dart: pick a target (10R)" });
      if (id === "moji") return setMode({ type: "abilityTarget", ability: "tactical", range: 12, label: "Long Shot: pick a target (12R)" });
      if (id === "valkyrie") return setMode({ type: "fly", label: "Aerial Ascension: pick any square to fly to" });
      if (id === "fernando") return setMode({ type: "coals", label: "Ember Snare: pick the top-left corner of the 5x5 coals" });
      if (id === "grigri") return setMode({ type: "wall", orientation: "horizontal", label: "Stonewall: pick the first square of the 3-square wall" });
      act({ type: "tactical", playerId: selPiece.playerId, pieceKind: "hero", pieceId: selPiece.id });
      return;
    }
    if (m === "ultimate") {
      const id = def.id;
      if (id === "maggie") return setMode({ type: "maggieUlt", label: "Metal Gambit Retaliation: pick a target (10R)" });
      if (id === "valkyrie") return setMode({ type: "ultFly", label: "Air Taxi: pick Valkyrie's landing square" });
      if (id === "shank") return setMode({ type: "shankAlly", label: "Life Exchange: first pick YOUR hero to swap" });
      act({ type: "ultimate", playerId: selPiece.playerId, pieceKind: "hero", pieceId: selPiece.id });
      return;
    }
    if (m === "burn") return setMode({ type: "burn", label: "Burn It Down: click a building" });
  };

  // ---------------------------------------------------------------- render
  if (error) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-destructive font-semibold">{error}</p>
        <Button onClick={() => navigate("/")}>Back to setup</Button>
      </div>
    );
  }
  if (!state) return <div className="p-8 text-center text-muted-foreground">Loading the battleground…</div>;

  const placingHero = state.phase === "placement" ? state.heroes[state.placement.sequence[state.placement.index]] : null;
  const winner = state.winner ? state.players.find((p) => p.id === state.winner) : null;

  return (
    <div className="max-w-[1600px] mx-auto p-3 lg:p-4 space-y-3">
      {/* top bar */}
      <div className="flex items-center gap-3 flex-wrap">
        <h1 className="font-serif font-black text-xl text-[#8B4513]">Skleggle Battlegrounds</h1>
        {state.phase === "playing" && currentPlayer && (
          <span className="font-bold px-3 py-1 rounded-full text-white shadow" style={{ background: currentPlayer.color }}>
            {currentPlayer.name}'s turn · Round {state.round}
          </span>
        )}
        {mode && mode.label && <span className="text-sm font-semibold text-[#3C5885]">{mode.label}</span>}
        <div className="ml-auto flex gap-2 items-center">
          {busy && <span className="text-xs text-muted-foreground animate-pulse">working…</span>}
          {state.phase === "playing" && state.turn.step === "actions" && (
            <Button size="sm" onClick={() => act({ type: "endTurn", playerId: currentPlayer.id })}>
              End Turn
            </Button>
          )}
        </div>
      </div>

      {/* draft */}
      {state.phase === "draft" && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-3">
          <div className="rounded-xl border border-border bg-card p-3">
            {!state.draft.order ? (
              <div className="text-center py-10 space-y-3">
                <p className="text-muted-foreground">Decide who drafts first by rolling the dice:</p>
                <Button onClick={() => act({ type: "rollFirstDraft", playerId: state.players[0].id })} disabled={busy}>
                  <Dices className="w-4 h-4 mr-1" /> Roll for first draft pick
                </Button>
              </div>
            ) : (
              <DraftPanel state={state} busy={busy} onPick={(defId) => act({ type: "draftPick", playerId: state.draft.order[state.draft.pickNo], defId })} />
            )}
          </div>
          <div className="space-y-3">
            <PlayerList state={state} />
            <CombatLog state={state} />
          </div>
        </div>
      )}

      {/* placement + playing share the board */}
      {(state.phase === "placement" || state.phase === "playing" || state.phase === "finished") && (
        <div className="grid lg:grid-cols-[1fr_340px] gap-3">
          <div className="space-y-2">
            {state.phase === "placement" && placingHero && (
              <div className="rounded-lg border border-[#3C5885] bg-[#3C5885]/10 px-3 py-2 text-sm font-semibold text-[#3C5885]">
                Place <b>{placingHero.name}</b> for <b>{state.players.find((p) => p.id === placingHero.playerId).name}</b> — click any free square ({state.placement.index + 1}/{state.placement.sequence.length})
              </div>
            )}
            {state.phase === "playing" && state.turn.step === "draw" && currentPlayer && (
              <div className="rounded-lg border border-[#B45309] bg-orange-50 px-3 py-2 flex items-center gap-2 flex-wrap">
                <span className="text-sm font-semibold text-[#B45309]">{currentPlayer.name}: draw your cards, or skip and lose 3hp on every hero and summon.</span>
                <Button size="sm" onClick={() => act({ type: "drawCards", playerId: currentPlayer.id })} disabled={busy}>
                  Draw {state.cardsPerTurn} card{state.cardsPerTurn > 1 ? "s" : ""}
                </Button>
                <Button size="sm" variant="outline" onClick={() => act({ type: "skipDraw", playerId: currentPlayer.id })} disabled={busy}>
                  Skip (-3hp)
                </Button>
              </div>
            )}
            <div className="h-[62vh] lg:h-[calc(100vh-190px)] min-h-[420px]">
              <Board
                state={state}
                highlights={highlights}
                onCell={onCell}
                selectedId={sel && selPiece ? selPiece.id : null}
              />
            </div>
          </div>
          <div className="space-y-3">
            {selPiece && (
              <div className="space-y-2">
                <HeroCard state={state} piece={selPiece} />
                {state.phase === "playing" && selPiece.playerId === (currentPlayer || {}).id && state.turn.step === "actions" && (
                  <div className="flex flex-wrap gap-1.5 text-xs">
                    <span className="px-2 py-1 rounded bg-muted font-semibold">Actions left: {selPiece.actionsLeft}</span>
                    <ActionBar state={state} piece={selPiece} busy={busy} mode={mode} onSetMode={setAbilityMode} onAct={act} />
                  </div>
                )}
              </div>
            )}
            {!selPiece && state.phase === "playing" && (
              <div className="text-xs text-muted-foreground border border-dashed border-border rounded-lg p-3">
                Click one of your characters (colored circles) to see their card and take actions.
              </div>
            )}
            <div>
              <div className="flex items-center gap-1 text-sm font-bold mb-1"><Users className="w-4 h-4" /> Teams</div>
              <PlayerList state={state} />
            </div>
            <div>
              <div className="flex items-center gap-1 text-sm font-bold mb-1"><ScrollText className="w-4 h-4" /> Combat Log</div>
              <CombatLog state={state} />
            </div>
            <details className="text-xs">
              <summary className="cursor-pointer font-semibold text-[#7B4E8C]"><Layers className="w-3.5 h-3.5 inline mr-1" />Open questions for the designer ({state.ambiguities.length})</summary>
              <ul className="list-disc pl-4 mt-1 space-y-1 text-muted-foreground">
                {state.ambiguities.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
                {(state.notes || []).map((n, i) => (
                  <li key={"n" + i}>{n}</li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      )}

      {/* pending Upgrade Master choice */}
      {state.pendingChoice && state.pendingChoice.type === "umDraw" && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-[#E8E3D3] rounded-xl border-4 border-[#B89C6F] p-4 max-w-md w-full space-y-3 shadow-2xl">
            <h3 className="font-serif font-black text-lg text-black">Gambler's Fortune</h3>
            <p className="text-xs text-black/70">Decide what happens to each drawn card. Events activate immediately; everything else is discarded for now.</p>
            {state.pendingChoice.cards.map((cardId, i) => {
              const card = state.catalog.cards[cardId];
              return (
                <div key={i} className="border-2 border-[#7D684A] rounded-lg p-2 bg-[#F5EFDF]">
                  <div className="font-serif font-bold text-black text-sm">{card ? card.name : cardId}</div>
                  <div className="text-[11px] text-black/70 mt-0.5">{card ? card.text : ""}</div>
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" disabled={busy} onClick={() => act({ type: "chooseDrawnCard", playerId: state.pendingChoice.playerId, cardId, choice: "activate" })}>
                      Activate
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ type: "chooseDrawnCard", playerId: state.pendingChoice.playerId, cardId, choice: "discard" })}>
                      Discard
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* victory */}
      {state.phase === "finished" && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl border-4 border-[#B89C6F] p-8 text-center space-y-4 max-w-sm shadow-2xl">
            <Trophy className="w-12 h-12 mx-auto text-yellow-500" />
            <h2 className="font-serif font-black text-2xl">{winner ? `${winner.name} wins!` : "No survivors — the game ends."}</h2>
            <p className="text-sm text-muted-foreground">Last team standing on the battlefield.</p>
            <div className="flex gap-2 justify-center">
              <Button onClick={() => navigate("/")}>Start a new game</Button>
              <Button variant="outline" asChild>
                <Link to="/">Setup</Link>
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}