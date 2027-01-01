import React, { useEffect, useMemo, useRef, useState } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { ScrollText, Users, Trophy, Dices, Layers, Ghost, Maximize2, Minimize2, PanelRight, X, Swords } from "lucide-react";
import Board from "@/components/skleggle/Board";
import PlayerList from "@/components/skleggle/PlayerList";
import CombatLog from "@/components/skleggle/CombatLog";
import DraftPanel from "@/components/skleggle/DraftPanel";
import PlayoffCardsPanel from "@/components/skleggle/PlayoffCardsPanel";
import SquadPanel from "@/components/skleggle/SquadPanel";
import CardsOverlay from "@/components/skleggle/CardsOverlay";
import SideOverlay from "@/components/skleggle/SideOverlay";
import DiceTray from "@/components/skleggle/DiceTray";
import CardReveal from "@/components/skleggle/CardReveal";
import CardFace from "@/components/skleggle/CardFace";
import TargetPicker from "@/components/skleggle/TargetPicker";
import EndGameStats from "@/components/skleggle/EndGameStats";
import AudioToggle from "@/components/AudioToggle";
import InstructionsLink from "@/components/skleggle/InstructionsLink";
import { useAudio } from "@/components/BackgroundAudio";
import { playTurnAlert, playHeroSound } from "@/lib/gameAudio";
import {
  skGetState,
  skDoAction,
  skPlayAgain,
  skDeclineRematch,
  BOARD_W,
  BOARD_H,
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
  objAt,
  cheb,
  inB,
  cornerGap,
  ABILITY_UI,
  EXTRAS,
  heroArt,
  isSprite,
  pieceArt
} from "@/lib/skleggle";
import { seatTokenFor, rememberSeat } from "@/lib/online";
import { markerAt, bloodBountyInfo } from "@/lib/markers";

const MED_BTN =
  "rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] px-2.5 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29] hover:text-white transition-colors";
const MED_BTN_ON = "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611] hover:bg-[#E0B654] hover:text-[#1D1611]";
const MED_BTN_DANGER = "border-[#D98C5F] bg-[#7A2A1F] text-[#F7E8D8] hover:bg-[#93352A] hover:text-white";
const PARCH =
  "rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]";

export default function GamePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { enabled: audioEnabled } = useAudio();
  const [state, setState] = useState(null);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [sel, setSel] = useState(null);
  const [mode, setMode] = useState(null);
  const [hover, setHover] = useState(null);
  const [placeSel, setPlaceSel] = useState(null);
  // the square picked for placement — it is only committed on Confirm
  const [placePos, setPlacePos] = useState(null);
  // a new hero to place starts with no square chosen
  useEffect(() => {
    setPlacePos(null);
  }, [state && state.placement ? state.placement.index : null]);
  const [dismissedAnn, setDismissedAnn] = useState(null);
  const [fullscreen, setFullscreen] = useState(false);
  const [showLog, setShowLog] = useState(false);
  const [showCards, setShowCards] = useState(false);
  // the end-of-game breakdown, opened from the victory screen
  const [showStats, setShowStats] = useState(false);
  // ...and it opens on its own the moment the game is over
  const autoStats = useRef(false);
  useEffect(() => {
    if (!state || state.phase !== "finished" || autoStats.current) return;
    autoStats.current = true;
    setShowStats(true);
  }, [state]);
  // full screen only: keep the side panel docked beside the board, or float it
  const [dockedSide, setDockedSide] = useState(true);
  // drawn cards waiting to be shown, and the marker whose card is open
  const [cardQueue, setCardQueue] = useState([]);
  const [markerInfo, setMarkerInfo] = useState(null);
  // a square holding several enemy characters: which one the attack hits
  const [attackPick, setAttackPick] = useState(null);
  const revealCursor = useRef(null);
  // the last turn this page has seen — the chime only rings on a change of turn
  const lastTurnKey = useRef(null);

  const token = seatTokenFor(id);
  const [meta, setMeta] = useState({ mode: "hotseat", you: null, code: "" });

  useEffect(() => {
    let live = true;
    skGetState(id, token)
      .then((r) => {
        if (!live) return;
        if (r.error) setError(r.error);
        else {
          setState(r.state);
          setMeta({ mode: r.mode || "hotseat", you: r.you || null, code: r.code || "" });
        }
      })
      .catch((e) => setError(e.message || "Could not load the game."));
    return () => {
      live = false;
    };
  }, [id]);

  // online games live on the server: keep every player's board in sync
  useEffect(() => {
    if (meta.mode !== "online") return;
    const timer = setInterval(() => {
      skGetState(id, token)
        .then((r) => {
          if (!r.error && r.state) setState(r.state);
        })
        .catch(() => {});
    }, 3500);
    return () => clearInterval(timer);
  }, [id, meta.mode]);

  // online game: chime whenever the game hands this player a decision —
  // their turn, their draft pick, or their character to place on the board
  useEffect(() => {
    if (meta.mode !== "online" || !meta.you || !state) return;
    let key = null;
    let mine = false;
    if (state.phase === "playing" && state.turn) {
      key = `turn:${state.round}:${state.turn.playerIndex}`;
      mine = state.players[state.turn.playerIndex].id === meta.you;
    } else if (state.phase === "draft" && state.draft && state.draft.order) {
      key = `draft:${state.draft.pickNo}`;
      mine = state.draft.order[state.draft.pickNo] === meta.you;
    } else if (state.phase === "placement" && state.placement) {
      const hero = state.heroes[state.placement.sequence[state.placement.index]];
      key = `place:${state.placement.index}`;
      mine = !!hero && hero.playerId === meta.you;
    }
    if (!key) return;
    const prev = lastTurnKey.current;
    lastTurnKey.current = key;
    if (prev === null || prev === key) return;
    if (audioEnabled && mine) playTurnAlert();
  }, [state, meta, audioEnabled]);

  // ability sounds are recorded on the game state, so every player in an online
  // lobby hears the hero who acted — each client plays each sound once
  const lastSfx = useRef(0);
  useEffect(() => {
    if (!state) return;
    const list = state.sfx || [];
    if (!list.length) return;
    const newest = list[list.length - 1].i;
    // a board loaded mid-game starts from where it is — no history replays
    if (lastSfx.current === 0) {
      lastSfx.current = newest;
      return;
    }
    if (newest <= lastSfx.current) return;
    const fresh = list.filter((e) => e.i > lastSfx.current);
    lastSfx.current = newest;
    if (audioEnabled) fresh.forEach((e) => playHeroSound(e.defId, e.kind));
  }, [state, audioEnabled]);

  // leaving real full screen with Escape drops the expanded layout with it
  useEffect(() => {
    const onFs = () => {
      if (!document.fullscreenElement) setFullscreen(false);
    };
    document.addEventListener("fullscreenchange", onFs);
    return () => document.removeEventListener("fullscreenchange", onFs);
  }, []);

  // the side panel is always docked outside full screen
  const sideColumn = !fullscreen || dockedSide;

  const toggleFullscreen = async () => {
    const next = !fullscreen;
    setFullscreen(next);
    try {
      if (next) await document.documentElement.requestFullscreen?.();
      else if (document.fullscreenElement) await document.exitFullscreen();
    } catch (e) {
      // the browser refused real full screen — the expanded layout still applies
    }
  };

  // every card the table draws is laid out as a card, like an augment choice
  useEffect(() => {
    if (!state || !state.log) return;
    const log = state.log;
    const newest = log.length ? log[log.length - 1].i + 1 : 0;
    if (revealCursor.current === null || newest < revealCursor.current) {
      revealCursor.current = newest;
      return;
    }
    const fresh = log.filter((e) => e.i >= revealCursor.current);
    if (!fresh.length) return;
    revealCursor.current = newest;
    const catalog = Object.values((state.catalog && state.catalog.cards) || {});
    const drawn = [];
    fresh.forEach((e) => {
      const m = /draws "([^"]+)"/.exec(e.text) || /drawn: "([^"]+)"/.exec(e.text) || /is given "([^"]+)"/.exec(e.text);
      if (!m) return;
      const card = catalog.find((c) => c.name === m[1]);
      if (!card) return;
      const playerName = (state.players.find((p) => p.id === e.playerId) || {}).name || "";
      drawn.push({ key: e.i, name: card.name, text: card.text, cardType: card.type, playerName, context: `Round ${e.round}` });
    });
    if (drawn.length) setCardQueue((q) => [...q, ...drawn]);
  }, [state]);

  const act = async (action) => {
    if (busy) return false;
    setBusy(true);
    try {
      const r = await skDoAction(id, action, token);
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

  // rematch: same players, fresh board — everyone readies up in the new lobby
  const [rematchBusy, setRematchBusy] = useState(false);
  const playAgain = async () => {
    if (rematchBusy) return;
    setRematchBusy(true);
    try {
      const r = await skPlayAgain(id, token);
      if (r.error) {
        toast({ title: "Could not start the rematch", description: r.error, variant: "destructive" });
        return;
      }
      const me = state.players.find((p) => p.id === meta.you);
      rememberSeat({ gameId: r.gameId, token: r.token, name: me ? me.name : "", code: r.code });
      navigate((r.started ? "/game/" : "/lobby/") + r.gameId);
    } catch (e) {
      toast({ title: "Connection problem", description: e.message, variant: "destructive" });
    } finally {
      setRematchBusy(false);
    }
  };

  const declineRematch = async () => {
    setRematchBusy(true);
    try {
      const r = await skDeclineRematch(id, token);
      if (r.error) toast({ title: "Could not decline", description: r.error, variant: "destructive" });
      else toast({ title: "Rematch declined", description: "The rematch lobby was discontinued." });
    } finally {
      setRematchBusy(false);
    }
  };

  const currentPlayer = state && state.turn ? state.players[state.turn.playerIndex] : null;
  const online = meta.mode === "online";
  const mySeat = meta.you;
  const draftSeatId = state && state.phase === "draft" && state.draft.order ? state.draft.order[state.draft.pickNo] : null;
  const playoffSeatId =
    state && state.phase === "playoff" && state.playoff
      ? (
          state.players.find((pl) =>
            ((state.playoff.dealt || {})[pl.id] || []).some(
              (_, i) => ((state.playoff.assigned || {})[pl.id] || [])[i] == null
            )
          ) || {}
        ).id || null
      : null;
  const placeSeatId =
    state && state.phase === "placement" ? (state.heroes[state.placement.sequence[state.placement.index]] || {}).playerId : null;
  const pendingOwner = state ? (state.pendingChoice ? state.pendingChoice.playerId : state.pendingPos ? state.pendingPos.playerId : null) : null;
  const myChoice = !pendingOwner || !online || pendingOwner === mySeat;
  const turnSeatId = state && state.turn ? state.players[state.turn.playerIndex].id : null;
  // a pending square choice (Max Fenrir's Territorial, Telly's warps) belongs to
  // its owner even when it is another player's turn — they must still click it
  const myPendingPos = !!(state && state.pendingPos && state.pendingPos.playerId === mySeat);
  const canControl =
    !online ||
    !state ||
    myPendingPos ||
    (state.phase === "draft"
      ? !state.draft.order || draftSeatId === mySeat
      : state.phase === "playoff"
      ? playoffSeatId === mySeat
      : state.phase === "placement"
      ? placeSeatId === mySeat
      : turnSeatId === mySeat);
  const waitingOn =
    online && state && !(canControl && myChoice)
      ? state.players.find((pl) => pl.id === (state.phase === "draft" ? draftSeatId : state.phase === "playoff" ? playoffSeatId : state.phase === "placement" ? placeSeatId : pendingOwner || turnSeatId))
      : null;
  const selPiece = sel ? getPiece(state, sel) : null;
  const possession = state && state.turn ? state.turn.possession : null;
  const possessedHero = possession ? state.heroes[possession.heroId] : null;
  const canActWithSel =
    !!selPiece &&
    state &&
    state.phase === "playing" &&
    state.turn.step === "actions" &&
    (selPiece.playerId === (currentPlayer || {}).id || (possession && possession.heroId === selPiece.id));

  // ---------------------------------------------------------------- highlights
  const highlights = useMemo(() => {
    const h = {};
    if (!state) return h;
    if (state.phase === "placement") {
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++)
          if (!buildingAt(state, x, y)) h[k(x, y)] = "place";
      if (placePos) h[k(placePos.x, placePos.y)] = "preview";
      return h;
    }
    if (state.pendingPos) {
      const pp = state.pendingPos;
      if (pp.type === "fenrirMove") {
        const hero = state.heroes[pp.heroId];
        if (hero && hero.pos) {
          for (let x = 0; x < 24; x++)
            for (let y = 0; y < 16; y++) {
              if (buildingAt(state, x, y) || wallAt(state, x, y)) continue;
              if (cheb({ x, y }, hero.pos) <= pp.budget) h[k(x, y)] = "move";
            }
        }
      } else {
        const range = pp.type === "tellyWarpDest" ? 7 : 10;
        for (let x = 0; x < 24; x++)
          for (let y = 0; y < 16; y++) {
            if (buildingAt(state, x, y) || wallAt(state, x, y)) continue;
            if (cheb({ x, y }, pp.origin) <= range) h[k(x, y)] = "fly";
          }
      }
      return h;
    }
    // Deep Breath shows the square the target would be pushed to
    if (state.pendingChoice && state.pendingChoice.meta && state.pendingChoice.meta.about === "clazoPush" && state.pendingChoice.meta.dest) {
      const d = state.pendingChoice.meta.dest;
      h[k(d.x, d.y)] = "preview";
    }
    if (!selPiece || !mode || state.phase !== "playing") return h;
    // while possessing, the victim acts for the possessing player — their own team counts as the enemy
    const p = possession && possession.heroId === selPiece.id ? { ...selPiece, playerId: currentPlayer.id } : selPiece;
    const allyTeam = selPiece.playerId;
    if (mode.type === "move") {
      // a chained Ramses keeps moving from the square he has already walked to
      const path = mode.path || [];
      const from = path.length ? { ...p, pos: path[path.length - 1] } : p;
      const { map } = reachable(state, from, !!mode.underground);
      Object.entries(map).forEach(([key]) => {
        h[key] = "move";
      });
      path.forEach((q) => (h[k(q.x, q.y)] = "preview"));
    } else if (mode.type === "attack") {
      const { targets, wallKeys, objects } = attackTargets(state, p);
      targets.forEach((t) => (h[k(t.pos.x, t.pos.y)] = "target"));
      if (mode.swift) {
        // Swift Arrow: characters already picked for the volley stay marked
        (mode.picks || []).forEach((q) => (h[k(q.x, q.y)] = "place"));
      } else {
        wallKeys.forEach((q) => (h[k(q.x, q.y)] = "target"));
        objects.forEach((o) => (h[k(o.x, o.y)] = "target"));
      }
    } else if (mode.type === "punch") {
      punchTargets(state, p).forEach((t) => (h[k(t.pos.x, t.pos.y)] = "target"));
    } else if (mode.type === "fly" || mode.type === "ultFly" || mode.type === "posTarget") {
      const range = mode.range || 999;
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++) {
          if (buildingAt(state, x, y) || wallAt(state, x, y)) continue;
          if (mode.type === "posTarget" && cheb({ x, y }, p.pos) > range) continue;
          h[k(x, y)] = "fly";
        }
      // Fernando / C-137 / Krabulon: outline the area a hovered square would cover
      if (mode.type === "posTarget" && mode.previewSplash && hover && cheb(hover, p.pos) <= range && !buildingAt(state, hover.x, hover.y)) {
        const r = mode.previewSplash;
        for (let x = hover.x - r; x <= hover.x + r; x++)
          for (let y = hover.y - r; y <= hover.y + r; y++) if (inB(x, y)) h[k(x, y)] = "preview";
      }
    } else if (mode.type === "sprint") {
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => {
        // he runs as far as he can — an obstacle just stops him early
        let clear = 0;
        for (let i = 1; i <= 10; i++) {
          const q = { x: p.pos.x + dx * i, y: p.pos.y + dy * i };
          if (!inB(q.x, q.y) || buildingAt(state, q.x, q.y) || wallAt(state, q.x, q.y)) break;
          if (cornerGap(state, p.pos.x + dx * (i - 1), p.pos.y + dy * (i - 1), q.x, q.y)) break;
          clear++;
        }
        if (clear) h[k(p.pos.x + dx * clear, p.pos.y + dy * clear)] = "fly";
      });
    } else if (mode.type === "coals") {
      // the four corners you pick draw the bed out — the box they bound is previewed
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++) if (cheb({ x, y }, p.pos) <= 5) h[k(x, y)] = "coals";
      const pts = [...(mode.corners || [])];
      if (hover && cheb(hover, p.pos) <= 5) pts.push(hover);
      if (pts.length >= 2) {
        const xs = pts.map((q) => q.x);
        const ys = pts.map((q) => q.y);
        for (let x = Math.min(...xs); x <= Math.max(...xs); x++)
          for (let y = Math.min(...ys); y <= Math.max(...ys); y++) if (inB(x, y)) h[k(x, y)] = "preview";
      }
      (mode.corners || []).forEach((q) => (h[k(q.x, q.y)] = "place"));
    } else if (mode.type === "wallPick") {
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++) {
          if (buildingAt(state, x, y) || wallAt(state, x, y) || pieceAt(state, x, y)) continue;
          if (cheb({ x, y }, p.pos) > 10) continue;
          h[k(x, y)] = mode.squares.some((q) => q.x === x && q.y === y) ? "place" : "wall";
        }
    } else if (mode.type === "burn") {
      state.buildings.forEach((b) => {
        for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) h[k(x, y)] = "burn";
      });
    } else if (mode.type === "buildingTarget") {
      // The Architect: every building square can be clicked
      state.buildings.forEach((b) => {
        for (let x = b.x; x < b.x + b.w; x++) for (let y = b.y; y < b.y + b.h; y++) if (inB(x, y)) h[k(x, y)] = "fly";
      });
    } else if (mode.type === "archExit") {
      // the free squares ringing the destination building are the places he can step out on
      const b = mode.building;
      for (let x = b.x - 1; x <= b.x + b.w; x++)
        for (let y = b.y - 1; y <= b.y + b.h; y++) {
          const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
          if (inside || !inB(x, y) || buildingAt(state, x, y) || wallAt(state, x, y)) continue;
          h[k(x, y)] = "place";
        }
    } else if (mode.type === "archDrop") {
      // every square the grabbed cell can be dropped on, and the footprint under the pointer
      const b = mode.building;
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++) if (archDropTarget(state, b, mode.grab, x, y)) h[k(x, y)] = "fly";
      if (hover) {
        const drop = archDropTarget(state, b, mode.grab, hover.x, hover.y);
        if (drop) {
          for (let x = drop.x; x < drop.x + drop.w; x++)
            for (let y = drop.y; y < drop.y + drop.h; y++) if (inB(x, y)) h[k(x, y)] = "preview";
        }
      }
    } else if (mode.type === "abilityTarget" || (mode.type === "extraTarget" && mode.tmode === "enemy")) {
      allPieces(state).forEach((t) => {
        if (t.playerId === p.playerId) return;
        if (t.kind === "hero" && t.underground) return;
        if (cheb(p.pos, t.pos) > mode.range) return;
        h[k(t.pos.x, t.pos.y)] = "target";
      });
      // Monk Clazo: preview where the pushed enemy would land
      if (mode.previewPush && hover) {
        const t = piecesAt(state, hover.x, hover.y).find((q) => q.playerId !== p.playerId) || null;
        if (t) {
          const dx = Math.sign(t.pos.x - p.pos.x) || 1;
          const dy = Math.sign(t.pos.y - p.pos.y);
          const dest = { x: Math.min(23, Math.max(0, t.pos.x + dx * 5)), y: Math.min(15, Math.max(0, t.pos.y + dy * 5)) };
          h[k(dest.x, dest.y)] = "preview";
        }
      }
    } else if (mode.type === "allyTarget" || (mode.type === "extraTarget" && mode.tmode === "ally")) {
      allPieces(state).forEach((t) => {
        if (t.kind !== "hero" || t.playerId !== allyTeam) return;
        if (!mode.includeSelf && t.id === p.id) return;
        if (cheb(p.pos, t.pos) > (mode.range || 999)) return;
        h[k(t.pos.x, t.pos.y)] = "ally";
      });
    } else if (mode.type === "anyTarget") {
      allPieces(state).forEach((t) => {
        if (t.kind === "hero" && t.underground && t.id !== p.id) return;
        if (cheb(p.pos, t.pos) > mode.range) return;
        h[k(t.pos.x, t.pos.y)] = "target";
      });
    } else if (mode.type === "throwTarget") {
      allPieces(state).forEach((t) => {
        if (t.kind === "hero" && t.underground) return;
        if (cheb(p.pos, t.pos) <= 1) h[k(t.pos.x, t.pos.y)] = "target";
      });
    } else if (mode.type === "throwDest") {
      for (let x = 0; x < 24; x++)
        for (let y = 0; y < 16; y++) {
          if (cheb({ x, y }, p.pos) > 10) continue;
          h[k(x, y)] = buildingAt(state, x, y) || wallAt(state, x, y) ? "burn" : "fly";
        }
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
    } else if (mode.type === "campfireHop") {
      const fire = (state.objects || []).find((o) => o.type === "campfire" && o.playerId === p.playerId);
      if (fire) {
        for (let x = fire.x - 1; x <= fire.x + 1; x++)
          for (let y = fire.y - 1; y <= fire.y + 1; y++) {
            if (!inB(x, y) || buildingAt(state, x, y) || wallAt(state, x, y)) continue;
            h[k(x, y)] = "fly";
          }
      }
    }
    return h;
  }, [state, selPiece, mode, hover, possession, currentPlayer, placePos]);

  // ---------------------------------------------------------------- cell clicks
  // Heroes whose clicks chain into one move action: the player keeps clicking
  // squares until the move is completed. Ramses always, and Irina while she
  // rides her War Elephant.
  const chainsMove = (piece) =>
    piece.kind === "hero" &&
    (piece.defId === "ramses" || (piece.defId === "irina" && (piece.flags?.elephantHp || 0) > 0));

  // ends a chained move: the whole route is sent as ONE move action
  const finishChainedMove = async () => {
    if (!mode || mode.type !== "move" || !selPiece) return;
    const path = mode.path || [];
    setMode(null);
    if (!path.length) return;
    await act({ type: "movePath", playerId: selPiece.playerId, pieceKind: selPiece.kind, pieceId: selPiece.id, path, underground: !!mode.underground });
  };

  // several eligible characters share one square: the player picks which one the
  // attack, tactical or ultimate lands on
  const pickFrom = (cands, x, y, onPick) => {
    setAttackPick({
      x,
      y,
      list: cands.map((q) => ({ kind: q.kind, id: q.id, name: q.name, art: pieceArt(state, q), hp: q.hp })),
      onPick
    });
  };

  const onCell = async (x, y) => {
    if (!state || busy) return;
    if (online && !myChoice) return;
    if (online && !canControl) {
      if (mode || state.phase === "placement" || state.pendingPos) return;
    }
    if (state.phase === "draft") return;
    if (state.phase === "placement") {
      const slot = state.heroes[state.placement.sequence[state.placement.index]];
      if (!slot) return;
      const candidates = Object.values(state.heroes).filter((h) => h.playerId === slot.playerId && !h.pos);
      const hero = candidates.find((h) => h.id === placeSel) || candidates[0];
      if (!hero) return;
      // pick the square first — it is placed once the player confirms
      setPlacePos({ x, y });
      return;
    }
    if (state.phase !== "playing" || state.pendingChoice) return;
    if (state.pendingPos) {
      await act({ type: "resolvePos", playerId: state.pendingPos.playerId, pos: { x, y } });
      return;
    }
    if (!mode) {
      const here = piecesAt(state, x, y);
      if (here.length) {
        // several characters can share a square — clicking cycles through them
        const idx = here.findIndex((q) => sel && sel.kind === q.kind && sel.id === q.id);
        const next = idx >= 0 ? here[(idx + 1) % here.length] : here[0];
        setSel({ kind: next.kind, id: next.id });
        setMode(null);
        return;
      }
      // no character here — a board marker instead: open its card
      const marker = markerAt(state, x, y);
      if (marker) setMarkerInfo(marker);
      return;
    }
    // while possessing, the victim acts for the possessing player — their own team counts as the enemy
    const p = possession && possession.heroId === selPiece.id ? { ...selPiece, playerId: currentPlayer.id } : selPiece;
    const key = k(x, y);
    if (mode.type === "wallPick") {
      if (buildingAt(state, x, y) || wallAt(state, x, y) || pieceAt(state, x, y) || cheb({ x, y }, p.pos) > 10) return;
      const exists = mode.squares.some((q) => q.x === x && q.y === y);
      if (exists) {
        setMode({ ...mode, squares: mode.squares.filter((q) => q.x !== x || q.y !== y) });
        return;
      }
      if (mode.squares.length >= 3) return;
      // the first piece of a new set can go anywhere in range — only the pieces
      // of the set being placed have to connect to each other
      if (mode.squares.length > 0 && !mode.squares.some((q) => Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) === 1)) {
        toast({ title: "Stonewall", description: "Wall pieces must connect to each other." });
        return;
      }
      setMode({ ...mode, squares: [...mode.squares, { x, y }] });
      return;
    }
    if (mode.type === "move") {
      const movePath = async (path) => {
        setMode(null);
        if (!path.length) return;
        await act({ type: "movePath", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, path, underground: !!mode.underground });
      };
      // Chained movers (Ramses, Irina on her elephant) keep walking until the
      // player completes the move or they run out of movement.
      if (chainsMove(p)) {
        const walked = mode.path || [];
        const at = walked.findIndex((q) => q.x === x && q.y === y);
        if (at >= 0) {
          // clicking a square he already walked back to cuts the chain short
          const cut = walked.slice(0, at + 1);
          if (cut.length >= walked.length) return;
          setMode({ ...mode, path: cut, label: `${p.name}: ${cut.length} square${cut.length === 1 ? "" : "s"} — click more squares, or click ${p.name} to finish the move` });
          return;
        }
        const from = walked.length ? { ...p, pos: walked[walked.length - 1] } : p;
        const { map, budget } = reachable(state, from, !!mode.underground);
        if (!map[key]) {
          await movePath(walked);
          return;
        }
        // only the movement left in this action can still be walked
        const room = budget - walked.length;
        const stepPath = buildPath(map, key).slice(0, room);
        if (!stepPath.length) {
          await movePath(walked);
          return;
        }
        const next = [...walked, ...stepPath];
        if (next.length >= budget) {
          await movePath(next);
          return;
        }
        setMode({ ...mode, path: next, label: `${p.name}: ${next.length}/${budget} squares — click more squares, or click ${p.name} to finish the move` });
        return;
      }
      const { map } = reachable(state, p, !!mode.underground);
      if (map[key]) {
        const path = buildPath(map, key);
        await act({ type: "movePath", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, path, underground: !!mode.underground });
        setMode(null);
      }
      return;
    }
    if (mode.type === "attack" && mode.swift) {
      // Swift Arrow picks up to three characters, then the volley fires
      const t = piecesAt(state, x, y).find((q) => q.playerId !== p.playerId) || null;
      if (!t) return;
      const picks = mode.picks || [];
      const at = picks.findIndex((q) => q.kind === t.kind && q.id === t.id);
      if (at >= 0) {
        setMode({ ...mode, picks: picks.filter((_, i) => i !== at) });
        return;
      }
      if (picks.length >= 3) return;
      const next = [...picks, { kind: t.kind, id: t.id, x: t.pos.x, y: t.pos.y }];
      if (next.length === 3) {
        await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targets: next.map(({ kind, id }) => ({ kind, id })) });
        setMode(null);
        return;
      }
      setMode({ ...mode, picks: next, label: `Volley: ${next.length}/3 chosen — click more characters or press Fire` });
      return;
    }
    if (mode.type === "attack") {
      // several characters can share a square — the attacker chooses which one takes it
      const cands = attackTargets(state, p).targets.filter((q) => q.pos.x === x && q.pos.y === y);
      if (cands.length > 1) {
        pickFrom(cands, x, y, (t) =>
          act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id })
        );
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      } else if (!t && wallAt(state, x, y)) {
        await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: "wall", targetPos: { x, y } });
        setMode(null);
      } else {
        const o = objAt(state, x, y);
        if (o) {
          await act({ type: "basicAttack", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: "object", targetId: o.id });
          setMode(null);
        }
      }
      return;
    }
    if (mode.type === "punch") {
      const cands = punchTargets(state, p).filter((q) => q.pos.x === x && q.pos.y === y);
      if (cands.length > 1) {
        pickFrom(cands, x, y, (t) =>
          act({ type: "punch", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id })
        );
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await act({ type: "punch", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, targetKind: t.kind, targetId: t.id });
        setMode(null);
      }
      return;
    }
    if (mode.type === "abilityTarget") {
      const cands = allPieces(state).filter(
        (q) =>
          q.playerId !== p.playerId &&
          q.pos.x === x &&
          q.pos.y === y &&
          !(q.kind === "hero" && q.underground) &&
          cheb(p.pos, q.pos) <= mode.range
      );
      const hit = (t) =>
        act({ type: mode.ability, playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: t.kind, targetId: t.id });
      if (cands.length > 1) {
        pickFrom(cands, x, y, hit);
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await hit(t);
        setMode(null);
      }
      return;
    }
    if (mode.type === "allyTarget" || mode.type === "anyTarget") {
      const cands = allPieces(state).filter((q) => {
        if (q.kind !== "hero" || q.pos.x !== x || q.pos.y !== y) return false;
        if (q.underground && q.id !== p.id) return false;
        if (cheb(p.pos, q.pos) > (mode.range || 999)) return false;
        if (mode.type === "allyTarget") return q.playerId === p.playerId && (mode.includeSelf || q.id !== p.id);
        return q.playerId !== p.playerId || q.id === p.id;
      });
      const castOn = (t) =>
        act({ type: mode.ability, playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: "hero", targetId: t.id });
      if (cands.length > 1) {
        pickFrom(cands, x, y, castOn);
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await castOn(t);
        setMode(null);
      }
      return;
    }
    if (mode.type === "posTarget" || mode.type === "sprint") {
      if (h_OK_for_pos(mode, p, state, x, y)) {
        await act({ type: mode.ability === "ultimate" ? "ultimate" : "tactical", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x, y } });
        setMode(null);
      }
      return;
    }
    if (mode.type === "throwTarget") {
      const cands = allPieces(state).filter(
        (q) => q.pos.x === x && q.pos.y === y && !(q.kind === "hero" && q.underground) && cheb(p.pos, q.pos) <= 1
      );
      const lift = (t) =>
        setMode({ type: "throwDest", targetKind: t.kind, targetId: t.id, label: `Throw ${t.name}: pick where they land (up to 10 spaces)` });
      if (cands.length > 1) {
        pickFrom(cands, x, y, lift);
        return;
      }
      const t = cands[0] || null;
      if (t) lift(t);
      return;
    }
    if (mode.type === "throwDest") {
      await act({
        type: "tactical",
        playerId: p.playerId,
        pieceKind: "hero",
        pieceId: p.id,
        targetKind: mode.targetKind,
        targetId: mode.targetId,
        pos: { x, y }
      });
      setMode(null);
      return;
    }
    if (mode.type === "extraTarget") {
      const cands = allPieces(state).filter((q) => {
        if (q.pos.x !== x || q.pos.y !== y) return false;
        if (q.kind === "hero" && q.underground) return false;
        if (mode.tmode === "ally") {
          return q.kind === "hero" && q.playerId === p.playerId && (mode.includeSelf || q.id !== p.id);
        }
        return q.playerId !== p.playerId;
      });
      const run = (t) =>
        act({ type: "extra", key: mode.key, playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: t.kind, targetId: t.id });
      if (cands.length > 1) {
        pickFrom(cands, x, y, run);
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await run(t);
        setMode(null);
      }
      return;
    }
    if (mode.type === "campfireHop") {
      await act({ type: "extra", key: "campfireTeleport", playerId: p.playerId, pieceKind: p.kind, pieceId: p.id, pos: { x, y } });
      setMode(null);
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
      if (cheb({ x, y }, p.pos) > 5) return;
      const corners = mode.corners || [];
      if (corners.some((q) => q.x === x && q.y === y)) {
        setMode({ ...mode, corners: corners.filter((q) => q.x !== x || q.y !== y) });
        return;
      }
      if (corners.length >= 4) return;
      setMode({ ...mode, corners: [...corners, { x, y }] });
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
    if (mode.type === "buildingTarget") {
      if (!buildingAt(state, x, y)) return;
      const b = state.buildings.find((q) => x >= q.x && x < q.x + q.w && y >= q.y && y < q.y + q.h);
      if (!b) return;
      // The Architect picks the building first, then the exact spot he lands on /
      // the place he drops it — no automatic placement.
      if (mode.ability === "tactical") {
        const beside = state.buildings.some((q) => {
          const dx = Math.max(q.x - p.pos.x, 0, p.pos.x - (q.x + q.w - 1));
          const dy = Math.max(q.y - p.pos.y, 0, p.pos.y - (q.y + q.h - 1));
          return Math.max(dx, dy) <= 1;
        });
        if (!beside) {
          toast({ title: "Architect's Advantage", description: "He has to be standing within 1 space of a building to open a tunnel.", variant: "destructive" });
          setMode(null);
          return;
        }
        setMode({ type: "archExit", building: b, label: "Architect's Advantage: click a free square beside that building to step out on" });
      } else {
        setMode({
          type: "archDrop",
          building: b,
          grab: { x: x - b.x, y: y - b.y },
          label: "Blueprint Migration: move the pointer to carry the building and click to drop it (up to 5 squares) — or press Launch it off the board"
        });
      }
      return;
    }
    if (mode.type === "archExit") {
      const b = mode.building;
      const inside = x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h;
      const ring = x >= b.x - 1 && x <= b.x + b.w && y >= b.y - 1 && y <= b.y + b.h;
      if (!ring || inside || !inB(x, y) || buildingAt(state, x, y) || wallAt(state, x, y)) return;
      await act({ type: "tactical", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, pos: { x: b.x, y: b.y }, dest: { x, y } });
      setMode(null);
      return;
    }
    if (mode.type === "archDrop") {
      const b = mode.building;
      const drop = archDropTarget(state, b, mode.grab, x, y);
      if (!drop) return;
      await act({
        type: "ultimate",
        playerId: p.playerId,
        pieceKind: "hero",
        pieceId: p.id,
        pos: { x: b.x + mode.grab.x, y: b.y + mode.grab.y },
        dest: drop
      });
      setMode(null);
      return;
    }
    if (mode.type === "shankAlly") {
      const cands = allPieces(state).filter((q) => q.kind === "hero" && q.playerId === p.playerId && q.pos.x === x && q.pos.y === y);
      const swapWith = (t) =>
        setMode({ type: "shankEnemy", allyId: t.id, label: "Life Exchange: now pick the ENEMY hero to swap with" });
      if (cands.length > 1) {
        pickFrom(cands, x, y, swapWith);
        return;
      }
      const t = cands[0] || null;
      if (t) swapWith(t);
      return;
    }
    if (mode.type === "shankEnemy") {
      const cands = allPieces(state).filter((q) => q.kind === "hero" && q.playerId !== p.playerId && q.pos.x === x && q.pos.y === y);
      const swap = (t) =>
        act({
          type: "ultimate",
          playerId: p.playerId,
          pieceKind: "hero",
          pieceId: p.id,
          allyId: mode.allyId,
          targetKind: "hero",
          targetId: t.id
        });
      if (cands.length > 1) {
        pickFrom(cands, x, y, swap);
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await swap(t);
        setMode(null);
      }
      return;
    }
    if (mode.type === "maggieUlt") {
      const cands = allPieces(state).filter(
        (q) =>
          q.playerId !== p.playerId &&
          q.pos.x === x &&
          q.pos.y === y &&
          !(q.kind === "hero" && q.underground) &&
          cheb(p.pos, q.pos) <= 10
      );
      const blast = (t) =>
        act({ type: "ultimate", playerId: p.playerId, pieceKind: "hero", pieceId: p.id, targetKind: t.kind, targetId: t.id });
      if (cands.length > 1) {
        pickFrom(cands, x, y, blast);
        return;
      }
      const t = cands[0] || null;
      if (t) {
        await blast(t);
        setMode(null);
      }
      return;
    }
  };

  // the character picked on a shared square takes the attack
  const pickAttackTarget = async (target) => {
    const pick = attackPick;
    setAttackPick(null);
    setMode(null);
    if (!pick) return;
    await pick.onPick(target);
  };

  // ---------------------------------------------------------------- ability modes
  const startUiMode = (cfg, ability) => {
    if (!cfg) return false;
    if (cfg.mode === "enemy") return setMode({ type: "abilityTarget", ability, range: cfg.range, label: cfg.label }), true;
    if (cfg.mode === "ally") return setMode({ type: "allyTarget", ability, range: cfg.range || 999, includeSelf: !!cfg.includeSelf, label: cfg.label }), true;
    if (cfg.mode === "any") return setMode({ type: "anyTarget", ability, range: cfg.range, label: cfg.label }), true;
    if (cfg.mode === "pos") return setMode({ type: "posTarget", ability, range: cfg.range, previewSplash: cfg.previewSplash, label: cfg.label }), true;
    if (cfg.mode === "sprint") return setMode({ type: "sprint", label: cfg.label }), true;
    if (cfg.mode === "throw") return setMode({ type: "throwTarget", label: cfg.label }), true;
    if (cfg.mode === "building") return setMode({ type: "buildingTarget", ability, range: cfg.range, label: cfg.label }), true;
    return false;
  };

  // opens the same board mode the given hero's own tactical button would
  const enterTacticalMode = (tdef) => {
    const id = tdef.id;
    if (id === "monk_clazo")
      return setMode({ type: "abilityTarget", ability: "tactical", range: 8, previewPush: true, label: "Deep Breath: pick a target — the blue outline shows where they get pushed" }), true;
    if (id === "shank") return setMode({ type: "abilityTarget", ability: "tactical", range: 10, label: "Poison Dart: pick a target (10R)" }), true;
    if (id === "moji") return setMode({ type: "abilityTarget", ability: "tactical", range: 12, label: "Long Shot: pick a target (12R)" }), true;
    if (id === "valkyrie") return setMode({ type: "fly", label: "Aerial Ascension: pick any square to fly to" }), true;
    if (id === "fernando")
      return setMode({ type: "coals", corners: [], label: "Ember Snare: click the four corners of the coals (up to 5×5, near Fernando)" }), true;
    if (id === "grigri") return setMode({ type: "wallPick", squares: [], label: "Stonewall: click 1–3 connecting wall squares, then press Place Wall" }), true;
    const ui = ABILITY_UI[id] || {};
    if (ui.t === "hidden" || ui.t === "readiness") return false;
    if (ui.t && startUiMode(ui.t, "tactical")) return true;
    return false;
  };

  const setAbilityMode = (m) => {
    setMode(null);
    if (!m || !selPiece) return;
    const def = heroDef(state, selPiece);
    // a possessed hero acts for the possessing player
    const apid = possession && possession.heroId === selPiece.id ? currentPlayer.id : selPiece.playerId;
    if (m === "move") {
      if (def && (def.id === "ramses" || (def.id === "irina" && (selPiece.flags?.elephantHp || 0) > 0)))
        return setMode({
          type: "move",
          path: [],
          label: `${selPiece.name}: click each square to walk — click ${selPiece.name} to finish the move (one action point)`
        });
      return setMode({ type: "move" });
    }
    if (m === "moveUnder") return setMode({ type: "move", underground: true });
    if (m === "attack") {
      // the Lantern Keeper's attack sweeps everyone in range — no target to pick
      if (def && def.id === "lantern_keeper") return act({ type: "basicAttack", playerId: apid, pieceKind: "hero", pieceId: selPiece.id });
      // Swift Arrow's volley takes up to three characters in one go
      if (def && def.id === "swift_arrow") {
        return setMode({ type: "attack", swift: true, picks: [], label: "Volley: click up to 3 enemy characters, then press Fire" });
      }
      return setMode({ type: "attack" });
    }
    if (m === "punch") return setMode({ type: "punch" });
    if (m === "campfire") return setMode({ type: "campfireHop", label: "Teleport: click a square next to your campfire" });
    // summons have no card abilities — they move, attack and punch only
    if (!def) return;
    if (m.startsWith("extra:")) {
      const key = m.slice(6);
      const cfg = def && EXTRAS[def.id];
      if (cfg && cfg.key === key && cfg.target) {
        if (cfg.target.mode === "ally") {
          return setMode({ type: "extraTarget", key, tmode: "ally", includeSelf: !!cfg.target.includeSelf, label: cfg.target.label });
        }
        return setMode({ type: "extraTarget", key, tmode: cfg.target.mode, range: cfg.target.range, label: cfg.target.label });
      }
      return act({ type: "extra", key, playerId: apid, pieceKind: "hero", pieceId: selPiece.id });
    }
    if (m === "tactical") {
      // The Inspector's Copycat aims the copied hero's tactical exactly as they would
      const copyId = def.id === "the_inspector" && selPiece.flags && selPiece.flags.lastAttacked ? selPiece.flags.lastAttacked.defId : null;
      const tdef = copyId ? state.catalog.heroes.find((d) => d.id === copyId) : def;
      if (!tdef) {
        toast({ title: "Copycat", description: "Basic attack an enemy hero first — then Copycat can repeat their tactical." });
        return;
      }
      if (enterTacticalMode(tdef)) return;
      act({ type: "tactical", playerId: apid, pieceKind: "hero", pieceId: selPiece.id });
      return;
    }
    if (m === "ultimate") {
      const id = def.id;
      if (id === "maggie") return setMode({ type: "maggieUlt", label: "Metal Gambit Retaliation: pick a target (10R)" });
      if (id === "valkyrie") return setMode({ type: "ultFly", label: "Air Taxi: pick Valkyrie's landing square" });
      if (id === "shank") return setMode({ type: "shankAlly", label: "Life Exchange: first pick YOUR hero to swap" });
      const ui = ABILITY_UI[id] || {};
      if (ui.u === "hidden") return;
      if (ui.u && startUiMode(ui.u, "ultimate")) return;
      act({ type: "ultimate", playerId: apid, pieceKind: "hero", pieceId: selPiece.id });
      return;
    }
    if (m === "burn") return setMode({ type: "burn", label: "Burn It Down: click a building" });
  };

  // ---------------------------------------------------------------- render
  if (error) {
    return (
      <div className="min-h-screen space-y-3 bg-[#15120F] p-8 text-center text-[#F0E4C8]">
        <p className="font-semibold text-[#E8A08A]">{error}</p>
        <Button onClick={() => navigate("/")} className={`${MED_BTN} ${MED_BTN_ON}`}>Back to setup</Button>
      </div>
    );
  }
  if (!state) return <div className="min-h-screen bg-[#15120F] p-8 text-center text-[#D8C8A6]">Loading the battleground…</div>;

  const placingHero = state.phase === "placement" ? state.heroes[state.placement.sequence[state.placement.index]] : null;
  const placingCandidates =
    state.phase === "placement" && placingHero
      ? Object.values(state.heroes).filter((h) => h.playerId === placingHero.playerId && !h.pos)
      : [];
  const chosenPlaceId = (placingCandidates.find((h) => h.id === placeSel) || placingCandidates[0] || {}).id || null;
  // the card of the character that will be placed on the next board click
  const chosenPlaceHero = placingCandidates.find((h) => h.id === chosenPlaceId) || null;
  const winner = state.winner ? state.players.find((p) => p.id === state.winner) : null;
  // the off-board throw only appears when they can actually reach an edge
  const throwTarget = mode && mode.type === "throwDest" ? getPiece(state, { kind: mode.targetKind, id: mode.targetId }) : null;
  // a drawn upgrade or item is assigned to a character right on its own card
  const revealHead = cardQueue[0] || null;
  const equipChoice =
    state.pendingChoice && state.pendingChoice.type === "options" && state.pendingChoice.meta && state.pendingChoice.meta.about === "equip"
      ? state.pendingChoice
      : null;
  const equipCard = equipChoice ? state.catalog.cards[equipChoice.meta.cardId] : null;
  const revealAssign = equipChoice && revealHead && equipCard && equipCard.name === revealHead.name ? equipChoice : null;
  const assignIsItem = !!equipCard && equipCard.type === "item";
  // every teammate is listed with everything they already carry, described
  const assignHeroes = revealAssign
    ? Object.values(state.heroes)
        .filter((h) => h.alive && h.playerId === revealAssign.playerId)
        .map((h) => {
          const held = assignIsItem ? h.items || [] : h.upgrades || [];
          const heroSlots = assignIsItem
            ? 1
            : 3 + (((h.flags || {}).extraSlots) || 0) + (held.includes("greed") ? 2 : 0);
          const def = heroDef(state, h);
          // Upgrade Master's Gauntlet of Advancement is a second choice on his
          // own row: give this upgrade to the whole team instead
          const teamOpt = revealAssign.options.find((o) => o.key === h.id + "|team") || null;
          return {
            id: h.id,
            name: h.name,
            art: isSprite(def) ? heroArt(def) : null,
            count: held.length,
            slots: heroSlots,
            hp: h.hp,
            maxHp: h.maxHp,
            canTake: revealAssign.options.some((o) => o.key === h.id),
            teamKey: teamOpt ? teamOpt.key : null,
            teamLabel: teamOpt ? teamOpt.label.replace(`${h.name} — `, "") : null,
            cards: held.map((cid) => ({
              id: cid,
              name: (state.catalog.cards[cid] || {}).name || cid,
              text: (state.catalog.cards[cid] || {}).text || ""
            }))
          };
        })
    : [];
  const assignCard = async (choiceKey) => {
    const head = revealHead;
    const playerId = revealAssign.playerId;
    const ok = await act({ type: "chooseOption", playerId, choiceKey });
    if (ok && head) setCardQueue((q) => q.filter((c) => c.key !== head.key));
  };
  const throwOffBoardOk =
    !!throwTarget &&
    !!throwTarget.pos &&
    Math.min(throwTarget.pos.x + 1, throwTarget.pos.y + 1, 24 - throwTarget.pos.x, 16 - throwTarget.pos.y) <= 10;

  return (
    <div className={fullscreen ? "fixed inset-0 z-40 overflow-y-auto bg-[#15120F] p-2 text-[#F0E4C8] xl:p-3 space-y-2" : "min-h-screen bg-[#15120F] p-2 text-[#F0E4C8] sm:p-3 lg:p-4 space-y-3"}>
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_20%_0%,rgba(213,168,66,.10),transparent_45%),radial-gradient(circle_at_80%_100%,rgba(168,50,42,.08),transparent_45%)]" />
      <DiceTray rolls={state.rolls} />
      {/* top bar */}
      <div className="relative z-30 rounded-lg border-2 border-[#C89B3C] bg-gradient-to-b from-[#2E241C] to-[#1D1611] shadow-[0_4px_0_#0a0806] sm:sticky sm:top-0">
        <div className="flex items-center gap-2 flex-wrap px-2.5 py-2">
          <div className="mr-1 flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#C89B3C] bg-[#3A2C20] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)]">
              <Swords className="h-4 w-4 text-[#E8C15A]" />
            </span>
            <h1 className="font-pixel text-[11px] leading-none text-[#E8C15A] [text-shadow:2px_2px_0_#15120F] sm:text-[13px]">SKLEGGLE</h1>
          </div>
          {state.phase === "playing" && currentPlayer && (
            <span className="flex max-w-full items-center gap-1.5 rounded border border-[#C89B3C]/70 bg-[#3A2C20] px-2 py-1 font-pixel-display text-[11px] font-bold text-[#F0E4C8]">
              <span className="inline-block h-2.5 w-2.5 border border-[#15120F]" style={{ background: currentPlayer.color }} />
              {currentPlayer.name}'s turn · Round {state.round}
            </span>
          )}
          {mode && mode.label && <span className="text-xs font-bold text-[#E8C15A] sm:text-sm">{mode.label}</span>}
          {mode && (
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setMode(null)} className={MED_BTN}>
              <X className="w-3.5 h-3.5" /> Cancel
            </Button>
          )}
          {online && meta.code && (
            <span className="rounded border border-[#C89B3C]/60 bg-[#241B15] px-2 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#E8C15A]">
              Lobby {meta.code}
            </span>
          )}
          {state.playoff && state.playoff.enabled && (
            <span className="rounded border border-[#E8C15A] bg-[#3A2C20] px-2 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#E8C15A]">
              Playoff
            </span>
          )}
          {online && waitingOn && (
            <span className="rounded border border-[#C89B3C]/60 bg-[#241B15] px-2 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#D8C8A6]">
              Waiting for {waitingOn.name}…
            </span>
          )}
          {state.pendingPos && (
            <span className="rounded border border-purple-400/60 bg-purple-900/60 px-2 py-1 text-xs font-bold text-purple-100">
              {state.players.find((pl) => pl.id === state.pendingPos.playerId)?.name}: {state.pendingPos.prompt}
            </span>
          )}
        {state.phase === "playing" &&
          currentPlayer &&
          Object.values(state.heroes)
            .filter((h) => h.alive && h.playerId === currentPlayer.id && (h.upgrades || []).includes("rival"))
            .map((h) => {
              const rv = state.heroes[(h.flags || {}).rivalId];
              return (
                <span key={"rival" + h.id} className="rounded border border-fuchsia-400/70 bg-fuchsia-800 px-2 py-1 text-xs font-bold text-white">
                  {h.name}'s rival: {rv ? rv.name : "none"} (+3)
                </span>
              );
            })}
        {mode && mode.type === "wallPick" && selPiece && (
          <Button
            size="sm"
            className={`${MED_BTN} ${MED_BTN_ON}`}
            disabled={mode.squares.length === 0 || busy}
            onClick={() => {
              act({ type: "tactical", playerId: selPiece.playerId, pieceKind: "hero", pieceId: selPiece.id, squares: mode.squares });
              setMode(null);
            }}
          >
            Place Wall ({mode.squares.length})
          </Button>
        )}
        {mode && mode.type === "coals" && selPiece && (
          <Button
            size="sm"
            className={`${MED_BTN} ${MED_BTN_ON}`}
            disabled={(mode.corners || []).length !== 4 || busy}
            onClick={() => {
              act({ type: "tactical", playerId: selPiece.playerId, pieceKind: "hero", pieceId: selPiece.id, corners: mode.corners });
              setMode(null);
            }}
          >
            Place Coals ({(mode.corners || []).length}/4)
          </Button>
        )}
        {mode && mode.swift && mode.picks && mode.picks.length > 0 && selPiece && (
          <Button
            size="sm"
            className={`${MED_BTN} ${MED_BTN_ON}`}
            disabled={busy}
            onClick={() => {
              const apid = possession && possession.heroId === selPiece.id ? currentPlayer.id : selPiece.playerId;
              act({
                type: "basicAttack",
                playerId: apid,
                pieceKind: selPiece.kind,
                pieceId: selPiece.id,
                targets: mode.picks.map(({ kind, id }) => ({ kind, id }))
              });
              setMode(null);
            }}
          >
            Fire at {mode.picks.length}
          </Button>
        )}
        {mode && mode.type === "archDrop" && selPiece && (
          <Button
            size="sm"
            variant="destructive"
            className={`${MED_BTN} ${MED_BTN_DANGER}`}
            disabled={busy}
            onClick={() => {
              const b = mode.building;
              act({
                type: "ultimate",
                playerId: possession && possession.heroId === selPiece.id ? currentPlayer.id : selPiece.playerId,
                pieceKind: "hero",
                pieceId: selPiece.id,
                pos: { x: b.x, y: b.y },
                offBoard: true
              });
              setMode(null);
            }}
          >
            Launch it off the board
          </Button>
        )}
        {mode && mode.type === "throwDest" && selPiece && throwOffBoardOk && (
          <Button
            size="sm"
            variant="destructive"
            className={`${MED_BTN} ${MED_BTN_DANGER}`}
            disabled={busy}
            onClick={() => {
              act({ type: "tactical", playerId: selPiece.playerId, pieceKind: "hero", pieceId: selPiece.id, targetKind: mode.targetKind, targetId: mode.targetId, offBoard: true });
              setMode(null);
            }}
          >
            Throw off the board (-5)
          </Button>
        )}
          <div className="ml-auto flex gap-1.5 items-center flex-wrap">
            {busy && <span className="animate-pulse text-xs text-[#E8C15A]">working…</span>}
            {state.phase !== "draft" && (
              <>
                <Button size="sm" variant="outline" className={`${MED_BTN} ${showLog ? MED_BTN_ON : ""}`} onClick={() => setShowLog((v) => !v)}>
                  <ScrollText className="w-3.5 h-3.5" /> Combat Log
                </Button>
                <Button size="sm" variant="outline" className={`${MED_BTN} ${showCards ? MED_BTN_ON : ""}`} onClick={() => setShowCards((v) => !v)}>
                  <Layers className="w-3.5 h-3.5" /> Cards
                </Button>
              </>
            )}
            {fullscreen && state.phase !== "draft" && (
              <Button size="sm" variant="outline" className={`${MED_BTN} ${dockedSide ? "" : MED_BTN_ON}`} onClick={() => setDockedSide((v) => !v)}>
                <PanelRight className="w-3.5 h-3.5" /> {dockedSide ? "Sidebar" : "Sidebar Overlay"}
              </Button>
            )}
            <InstructionsLink variant="button" />
            <AudioToggle compact />
            <Button size="sm" variant="outline" className={`${MED_BTN} ${fullscreen ? MED_BTN_ON : ""}`} onClick={toggleFullscreen}>
              {fullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {fullscreen ? "Exit Full Screen" : "Full Screen"}
            </Button>
            {state.phase === "playing" && state.turn.step === "actions" && (!online || currentPlayer.id === mySeat) && (
              <Button size="sm" className={`${MED_BTN} ${MED_BTN_ON}`} onClick={() => act({ type: "endTurn", playerId: currentPlayer.id })}>
                End Turn
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* possession banner */}
      {possession && possessedHero && (
        <div className="flex items-center gap-2 flex-wrap rounded-lg border-2 border-purple-400/70 bg-gradient-to-b from-[#3A1F4A] to-[#241329] px-3 py-2 shadow-[0_3px_0_#0a0806]">
          <Ghost className="w-4 h-4 text-purple-300" />
          <span className="font-pixel-display text-[11px] font-bold uppercase tracking-wide text-purple-100">
            POSSESSING {possessedHero.name} — click them on the board and use up to {possession.actionsLeft} more action{possession.actionsLeft === 1 ? "" : "s"} as them!
          </span>
        </div>
      )}

      {/* draft */}
      {state.phase === "draft" && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-3">
          <div className={PARCH + " p-3"}>
            {!state.draft.order ? (
              <div className="text-center py-10 space-y-3">
                <p className="text-[#6B5540]">Decide who drafts first by rolling the dice:</p>
                <Button onClick={() => act({ type: "rollFirstDraft", playerId: mySeat || state.players[0].id })} disabled={busy} className={`${MED_BTN} ${MED_BTN_ON}`}>
                  <Dices className="w-4 h-4" /> Roll for first draft pick
                </Button>
              </div>
            ) : online && draftSeatId !== mySeat ? (
              <div className="text-center py-10 text-[#6B5540]">
                Waiting for {state.players.find((p) => p.id === draftSeatId)?.name || "the other team"} to pick…
              </div>
            ) : (
              <DraftPanel state={state} busy={busy} onPick={(defId) => act({ type: "draftPick", playerId: mySeat || state.draft.order[state.draft.pickNo], defId })} />
            )}
          </div>
          <div className="space-y-3">
            <PlayerList state={state} />
            <CombatLog state={state} />
          </div>
        </div>
      )}

      {/* playoff starting cards */}
      {state.phase === "playoff" && (
        <div className="grid lg:grid-cols-[1fr_320px] gap-3">
          <div className={PARCH + " p-3"}>
            <PlayoffCardsPanel
              state={state}
              mySeat={online ? mySeat : playoffSeatId}
              busy={busy}
              onAssign={(index, heroId) =>
                act({ type: "assignPlayoffCard", playerId: mySeat || playoffSeatId, index, heroId })
              }
            />
          </div>
          <div className="space-y-3">
            <PlayerList state={state} />
            <CombatLog state={state} />
          </div>
        </div>
      )}

      {/* placement + playing share the board */}
      {(state.phase === "placement" || state.phase === "playing" || state.phase === "finished") && (
        <div className={sideColumn ? "grid lg:grid-cols-[1fr_340px] gap-3" : "grid gap-3"}>
          <div className="space-y-2">
            {state.phase === "placement" && placingHero && (
              <div className="space-y-1.5 rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] px-3 py-2 text-sm text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]">
                <div className="font-pixel-display text-[11px] font-bold uppercase tracking-wide text-[#6B3F17]">
                  <b>{state.players.find((p) => p.id === placingHero.playerId).name}</b>: pick a hero, then click a free square ({state.placement.index + 1}/{state.placement.sequence.length})
                </div>
                <div className="flex gap-1.5 flex-wrap">
                  {placingCandidates.map((h) => (
                    <Button
                      key={h.id}
                      size="sm"
                      variant="outline"
                      className={`${MED_BTN} ${chosenPlaceId === h.id ? MED_BTN_ON : ""}`}
                      onClick={() => {
                        setPlaceSel(h.id);
                        setPlacePos(null);
                      }}
                    >
                      {h.name}
                    </Button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <span className="text-xs font-bold text-[#6B5540]">
                    {placePos ? `${chosenPlaceHero ? chosenPlaceHero.name : "Character"} → (${placePos.x}, ${placePos.y})` : "Click a square to choose where they stand."}
                  </span>
                  <Button
                    size="sm"
                    className={`${MED_BTN} ${MED_BTN_ON}`}
                    disabled={!placePos || busy}
                    onClick={async () => {
                      if (!placePos || !chosenPlaceHero) return;
                      const ok = await act({
                        type: "placeHero",
                        playerId: placingHero.playerId,
                        heroId: chosenPlaceHero.id,
                        x: placePos.x,
                        y: placePos.y
                      });
                      if (ok) {
                        setPlacePos(null);
                        setPlaceSel(null);
                      }
                    }}
                  >
                    Confirm Placement
                  </Button>
                </div>
              </div>
            )}
            {mode && mode.type === "move" && (mode.path || []).length > 0 && (
              <div className="mb-2 flex flex-wrap items-center gap-2 rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] px-3 py-2 text-[#332820] shadow-[inset_0_0_0_2px_#C9B385]">
                <span className="text-xs font-semibold text-[#332820]">{mode.label}</span>
                <Button size="sm" className={`ml-auto ${MED_BTN} ${MED_BTN_ON}`} onClick={finishChainedMove} disabled={busy}>
                  Finish Move
                </Button>
                <Button size="sm" variant="outline" className={MED_BTN} onClick={() => setMode(null)} disabled={busy}>
                  Cancel
                </Button>
              </div>
            )}
            <div className="rounded-lg border-2 border-[#C89B3C] bg-[#241B15] p-1.5 shadow-[0_0_0_2px_#332820,0_0_24px_rgba(213,168,66,.18),0_4px_0_#0a0806]">
              <div className={fullscreen ? "h-[calc(100vh-150px)] min-h-[380px]" : "h-[62vh] lg:h-[calc(100vh-190px)] min-h-[420px]"}>
                <Board
                  state={state}
                  highlights={highlights}
                  onCell={onCell}
                  onHover={setHover}
                  selectedId={sel && selPiece ? selPiece.id : null}
                  offBoard={!!mode && mode.type === "archDrop"}
                />
              </div>
            </div>
          </div>
          {sideColumn && (
            <div className="space-y-3">
              <SquadPanel
                state={state}
                selPiece={selPiece}
                canActWithSel={canActWithSel}
                busy={busy}
                mode={mode}
                onSetMode={setAbilityMode}
                onAct={act}
                placingHero={chosenPlaceHero}
              />
            </div>
          )}
        </div>
      )}

      {/* full screen with the side panel floating over the board instead */}
      {fullscreen && !sideColumn && state.phase !== "draft" && (
        <SideOverlay title="Squad" side="right" icon={Users} onClose={() => setDockedSide(true)}>
          <SquadPanel
            state={state}
            selPiece={selPiece}
            canActWithSel={canActWithSel}
            busy={busy}
            mode={mode}
            onSetMode={setAbilityMode}
            onAct={act}
            placingHero={chosenPlaceHero}
          />
        </SideOverlay>
      )}

      {/* pending Upgrade Master choice */}
      {state.pendingChoice && state.pendingChoice.type === "umDraw" && myChoice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className={PARCH + " w-full max-w-md space-y-3 p-4"}>
            <h3 className="font-pixel-display text-base font-bold uppercase tracking-wide text-[#6B3F17]">Gambler's Fortune</h3>
            <p className="text-xs text-[#6B5540]">Decide what happens to each drawn card. Events activate immediately; everything else is discarded for now.</p>
            {state.pendingChoice.cards.map((cardId, i) => {
              const card = state.catalog.cards[cardId];
              return (
                <div key={i} className="rounded border-2 border-[#C9B385] bg-[#E7D8B4] p-2">
                  <div className="font-serif font-bold text-[#332820] text-sm">{card ? card.name : cardId}</div>
                  <div className="text-[11px] text-[#6B5540] mt-0.5">{card ? card.text : ""}</div>
                  <div className="flex gap-2 mt-2">
                    <Button size="sm" className={`${MED_BTN} ${MED_BTN_ON}`} disabled={busy} onClick={() => act({ type: "chooseDrawnCard", playerId: state.pendingChoice.playerId, cardId, choice: "activate" })}>
                      Activate
                    </Button>
                    <Button size="sm" variant="outline" className={MED_BTN} disabled={busy} onClick={() => act({ type: "chooseDrawnCard", playerId: state.pendingChoice.playerId, cardId, choice: "discard" })}>
                      Discard
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* generic pending choice (buff picks, zone picks, event cancels) */}
      {state.pendingChoice && state.pendingChoice.type === "options" && myChoice && !revealAssign && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className={PARCH + " w-full max-w-md space-y-3 p-4"}>
            <h3 className="font-pixel-display text-base font-bold uppercase tracking-wide text-[#6B3F17]">Choose</h3>
            <p className="text-sm font-semibold text-[#332820]">{state.pendingChoice.prompt}</p>
            <div className={"grid max-h-[60vh] gap-2 overflow-y-auto " + (state.pendingChoice.options.some((o) => o.description) ? "grid-cols-1" : "grid-cols-2")}>
              {state.pendingChoice.options.map((opt) => (
                <Button
                  key={opt.key}
                  disabled={busy}
                  onClick={() => act({ type: "chooseOption", playerId: state.pendingChoice.playerId, choiceKey: opt.key })}
                  className={"h-auto whitespace-normal justify-start flex-col items-start gap-0.5 py-2 text-left " + MED_BTN}
                >
                  <span className="font-semibold">{opt.label}</span>
                  {opt.description && <span className="text-[11px] font-normal opacity-80">{opt.description}</span>}
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* event announcement — a change to the whole board nobody should miss */}
      {state.announcement && dismissedAnn !== state.announcement.id && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className={PARCH + " w-full max-w-md space-y-3 p-5 text-center"}>
            <h3 className="font-pixel-display text-xl font-bold uppercase tracking-wide text-[#6B3F17]">{state.announcement.title}</h3>
            <p className="text-xs text-[#6B5540]">{state.announcement.text}</p>
            <div className="space-y-2">
              {(state.announcement.rows || []).map((r, i) => (
                <div key={i} className="flex items-center justify-between gap-2 rounded border-2 border-[#C9B385] bg-[#E7D8B4] px-3 py-2">
                  <span className="font-serif font-bold text-sm text-[#332820] text-left">{r.name}</span>
                  <span className="text-xs font-bold text-[#332820]">
                    {r.from} <span className="text-[#8A7A63]">→</span> <span className="text-[#8E2A22]">{r.to}</span>
                  </span>
                </div>
              ))}
            </div>
            <Button className={`${MED_BTN} ${MED_BTN_ON}`} onClick={() => setDismissedAnn(state.announcement.id)}>Got it</Button>
          </div>
        </div>
      )}

      {/* a board marker's card: what it does and what arriving there gives you */}
      {markerInfo && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm" onClick={() => setMarkerInfo(null)}>
          <div className="flex flex-col items-center gap-3" onClick={(e) => e.stopPropagation()}>
            <CardFace title={markerInfo.title} type={markerInfo.type} subtitle={markerInfo.subtitle} text={markerInfo.text} />
            <Button onClick={() => setMarkerInfo(null)} className="bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-accent-foreground-background-1))]">
              Close
            </Button>
          </div>
        </div>
      )}

      {/* several characters on one square: which of them the action hits */}
      {attackPick && (
        <TargetPicker
          square={attackPick}
          targets={attackPick.list}
          busy={busy}
          onPick={pickAttackTarget}
          onCancel={() => setAttackPick(null)}
        />
      )}

      {/* Blood Bounty: the screen stays red-edged until the first kill claims it */}
      {state.bloodBountyTeam && (
        <div className="pointer-events-none fixed inset-0 z-40 border-[6px] border-red-600/80 shadow-[inset_0_0_60px_rgba(220,38,38,.5)]">
          <button
            onClick={() => setMarkerInfo(bloodBountyInfo(state))}
            className="pointer-events-auto absolute left-1/2 top-1 -translate-x-1/2 rounded-full border-2 border-red-300 bg-red-700 px-3 py-1 text-[11px] font-black uppercase tracking-widest text-white shadow-lg hover:bg-red-800"
          >
            Blood Bounty — click for details
          </button>
        </div>
      )}

      {/* drawn cards, laid on the table one at a time */}
      {cardQueue.length > 0 && (
        <CardReveal
          card={cardQueue[0]}
          remaining={cardQueue.length - 1}
          onClose={() => setCardQueue((q) => q.slice(1))}
          assign={
            revealAssign && myChoice
              ? { options: revealAssign.options, heroes: assignHeroes, isItem: assignIsItem, busy, onChoose: assignCard }
              : null
          }
        />
      )}

      {/* toggleable play overlays — each holds its own open/closed state */}
      {showLog && state.phase !== "draft" && (
        <SideOverlay
          title="Combat Log"
          side="right"
          icon={ScrollText}
          offsetRight={sideColumn ? 0 : 352}
          onClose={() => setShowLog(false)}
        >
          <CombatLog state={state} embedded />
        </SideOverlay>
      )}
      {showCards && state.phase !== "draft" && <CardsOverlay state={state} onClose={() => setShowCards(false)} />}

      {/* end-of-game breakdown */}
      {showStats && <EndGameStats state={state} onClose={() => setShowStats(false)} />}

      {/* victory */}
      {state.phase === "finished" && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="max-w-sm space-y-4 rounded-lg border-2 border-[#C89B3C] bg-[#F1E4C6] p-8 text-center text-[#332820] shadow-[inset_0_0_0_2px_#C9B385,0_8px_0_#0a0806,0_20px_50px_rgba(0,0,0,.6)]">
            <Trophy className="mx-auto h-12 w-12 text-[#B8862E]" />
            <h2 className="font-pixel-display text-xl font-bold uppercase tracking-wide text-[#6B3F17]">{winner ? `${winner.name} wins!` : "No survivors — the game ends."}</h2>
            <p className="text-sm text-[#6B5540]">Last team standing on the battlefield.</p>
            {online && state.rematch && state.rematch.discontinued ? (
              <p className="text-sm font-semibold text-[#8E2A22]">
                {state.rematch.declinedBy ? `${state.rematch.declinedBy} declined` : "Someone declined"} — the rematch was discontinued.
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <Button variant="outline" onClick={() => setShowStats(true)} className={`w-full ${MED_BTN}`}>
                Match Breakdown
              </Button>
              {online && !(state.rematch && state.rematch.discontinued) && (
                <Button onClick={playAgain} disabled={rematchBusy} className={`w-full ${MED_BTN} ${MED_BTN_ON}`}>
                  Play Again — same players
                </Button>
              )}
              <div className="flex gap-2 justify-center">
                <Button variant="outline" onClick={() => navigate("/")} className={MED_BTN}>Start a new game</Button>
                <Button variant="outline" asChild className={MED_BTN}>
                  <Link to="/">Setup</Link>
                </Button>
              </div>
              {online && !(state.rematch && state.rematch.discontinued) && (
                <button
                  type="button"
                  disabled={rematchBusy}
                  onClick={declineRematch}
                  className="text-xs font-semibold text-[#6B5540] underline-offset-2 hover:text-[#8E2A22] hover:underline"
                >
                  No thanks, don't rematch
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// The Architect's drop: the square you click is the one you grabbed, so the
// building's new corner is (clicked − grab). It may land up to 5 squares from
// where it stood and may be shoved past the edge of the board — only the part
// still on the battlefield remains (w/h of 0 means it is carried off entirely).
function archDropTarget(state, b, grab, cx, cy) {
  const dest = { x: cx - grab.x, y: cy - grab.y };
  if (dest.x === b.x && dest.y === b.y) return null;
  if (Math.max(Math.abs(dest.x - b.x), Math.abs(dest.y - b.y)) > 5) return null;
  const left = Math.max(0, dest.x);
  const top = Math.max(0, dest.y);
  const kept = {
    x: left,
    y: top,
    w: Math.min(dest.x + b.w, BOARD_W) - left,
    h: Math.min(dest.y + b.h, BOARD_H) - top
  };
  if (kept.w <= 0 || kept.h <= 0) return { x: dest.x, y: dest.y, w: 0, h: 0 };
  const clash = state.buildings.some(
    (q) => q !== b && kept.x < q.x + q.w && kept.x + kept.w > q.x && kept.y < q.y + q.h && kept.y + kept.h > q.y
  );
  return clash ? null : kept;
}

// pos/sprint validation helper for cell clicks
function h_OK_for_pos(mode, p, state, x, y) {
  if (buildingAt(state, x, y) || wallAt(state, x, y)) return false;
  if (mode.type === "posTarget" && mode.range && cheb({ x, y }, p.pos) > mode.range) return false;
  if (mode.type === "sprint") {
    const dx = x - p.pos.x;
    const dy = y - p.pos.y;
    const straight = dx === 0 || dy === 0;
    const diag = Math.abs(dx) === Math.abs(dy);
    const dist = Math.max(Math.abs(dx), Math.abs(dy));
    if ((!straight && !diag) || dist < 1 || dist > 10) return false;
    const sx = Math.sign(dx);
    const sy = Math.sign(dy);
    for (let i = 1; i <= dist; i++) {
      if (buildingAt(state, p.pos.x + sx * i, p.pos.y + sy * i) || wallAt(state, p.pos.x + sx * i, p.pos.y + sy * i)) return false;
      if (!inB(p.pos.x + sx * i, p.pos.y + sy * i)) return false;
      if (cornerGap(state, p.pos.x + sx * (i - 1), p.pos.y + sy * (i - 1), p.pos.x + sx * i, p.pos.y + sy * i)) return false;
    }
  }
  return true;
}