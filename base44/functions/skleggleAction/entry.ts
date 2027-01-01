// Skleggle action endpoint: the single authoritative server function.
// All game state lives in the SkleggleGame entity; every action is validated
// by the rules engine before anything is saved.
//
// Hotseat games are open to visitors: a game can be created and played without
// an account. Online games add a lobby code and one secret seat token per
// player: the token decides which seat the browser may act for. The endpoint
// only ever touches the two Skleggle entities, and roster writes still require
// the creator token.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { createGame, applyAction } from "../../shared/skleggle/engine.js";
import { hydrateCatalog } from "../../shared/skleggle/catalog.js";
import { PLAYABLE_HEROES, summonsFor } from "../../shared/skleggle/heroes.js";
import { applyOverrides } from "../../shared/skleggle/roster.js";
import { CARD_CATALOG } from "../../shared/skleggle/cards.js";
import { deckEditorView } from "../../shared/skleggle/deck.js";
import { validatePlayoff, applyPlayoffStart } from "../../shared/skleggle/playoff.js";

// The roster editor is creator-only. The password never leaves the server; the
// browser only ever receives this token after a correct unlock.
const CREATOR_PASSWORD = "Skleggle$100";
const CREATOR_TOKEN = "skleggle-creator-7c41a9";

const PUBLIC_TYPES = [
  "createGame",
  "createLobby",
  "joinLobby",
  "getLobby",
  "startGame",
  "updatePlayoff",
  "playAgain",
  "declineRematch",
  "getState",
  "action",
  "listGames",
  "getRoster",
  "getDeck",
  "rosterUnlock"
];
const CREATOR_TYPES = ["saveRoster", "resetHero", "saveDeck"];
const GAME_ID = /^[A-Za-z0-9_-]{1,64}$/;
const TEAM_COLORS = ["#DC2626", "#2563EB", "#16A34A", "#EAB308", "#7C3AED", "#EA580C", "#0891B2", "#DB2777"];
const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    let payload = null;
    try {
      payload = await req.json();
    } catch (e) {
      payload = null;
    }
    if (!payload || typeof payload !== "object" || !payload.type) {
      return Response.json({ error: "Missing action type" }, { status: 400 });
    }
    if (!PUBLIC_TYPES.includes(payload.type) && !CREATOR_TYPES.includes(payload.type)) {
      return Response.json({ error: "Unknown payload type" }, { status: 400 });
    }

    // Games and roster overrides belong to the app, not to one player's permissions:
    // the game is shared between all seats at the table, so the server reads and
    // writes it with service rights. Nothing outside these operations is exposed.
    const db = base44.asServiceRole.entities;

    if (payload.type === "createGame") {
      const config = payload.config && typeof payload.config === "object" ? payload.config : {};
      // the editor's saved values (characters and deck) apply to every new game
      const overrides = await db.HeroOverride.list();
      const deckOverrides = await db.DeckOverride.list();
      const state = createGame({ ...config, heroOverrides: overrides, deckOverrides });
      // a signed-in host can mark which hotseat team is theirs for their profile
      const seatIndex = Number(config.mySeatIndex);
      if (Number.isInteger(seatIndex) && state.players[seatIndex]) {
        const uid = await currentUserId(base44);
        if (uid) state.players[seatIndex].userId = uid;
      }
      // a same-device playoff game locks in the host's draft order and starting cards
      if (config.playoff) {
        const order = (Array.isArray(config.playoffOrder) ? config.playoffOrder : [])
          .map((i) => (state.players[Number(i)] ? state.players[Number(i)].id : null))
          .filter(Boolean);
        const cards: Record<string, any> = {};
        Object.entries((config.playoffCards && typeof config.playoffCards === "object" ? config.playoffCards : {}) as Record<string, any>).forEach(([i, row]) => {
          const pl = state.players[Number(i)];
          if (pl) cards[pl.id] = row;
        });
        const err = applyPlayoffStart(state, order, cards);
        if (err) return Response.json({ error: err }, { status: 400 });
      }
      const rec = await db.SkleggleGame.create({
        status: "active",
        mode: "hotseat",
        state: storableState(state)
      });
      return Response.json({ ok: true, gameId: rec.id, state });
    }

    // ------------------------------------------------------------ online lobby

    if (payload.type === "createLobby") {
      const teams = Math.max(2, Math.min(8, Number(payload.teams) || 2));
      const hostName = cleanName(payload.hostName);
      if (!hostName) return Response.json({ error: "Enter your name." }, { status: 400 });
      const overrides = await db.HeroOverride.list();
      const deckOverrides = await db.DeckOverride.list();
      const seats = Array.from({ length: teams }, (_, i) => ({
        name: i === 0 ? hostName : "Open seat " + (i + 1),
        color: TEAM_COLORS[i]
      }));
      const state = createGame({
        players: seats,
        playoff: payload.playoff === true,
        heroOverrides: overrides,
        deckOverrides
      });
      const hostUid = await currentUserId(base44);
      state.players.forEach((p, i) => {
        p.claimed = i === 0;
        p.seatToken = i === 0 ? newToken() : null;
        p.userId = i === 0 ? hostUid : null;
      });
      const code = await uniqueCode(db);
      const rec = await db.SkleggleGame.create({ status: "lobby", mode: "online", code, state: storableState(state) });
      return Response.json({
        ok: true,
        gameId: rec.id,
        code,
        token: state.players[0].seatToken,
        playerId: state.players[0].id
      });
    }

    if (payload.type === "joinLobby") {
      const code = String(payload.code || "").trim().toUpperCase();
      const name = cleanName(payload.name);
      if (!code) return Response.json({ error: "Enter the lobby code." }, { status: 400 });
      if (!name) return Response.json({ error: "Enter your name." }, { status: 400 });
      const found = await db.SkleggleGame.filter({ code });
      const rec = found[0];
      if (!rec) return Response.json({ error: "No game with that code." }, { status: 404 });
      if (rec.status !== "lobby") return Response.json({ error: "That game has already started." }, { status: 400 });
      const state = hydrateCatalog(rec.state);
      const seat = (state.players || []).find((p) => !p.claimed);
      if (!seat) return Response.json({ error: "That lobby is full." }, { status: 400 });
      seat.claimed = true;
      seat.name = name;
      seat.seatToken = newToken();
      seat.userId = await currentUserId(base44);
      await db.SkleggleGame.update(rec.id, { state: storableState(state) });
      return Response.json({ ok: true, gameId: rec.id, code, token: seat.seatToken, playerId: seat.id });
    }

    if (payload.type === "getLobby") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      const seat = seatFor(rec.state, payload.token);
      const players = (rec.state && rec.state.players) || [];
      const rematch = rec.state && rec.state.rematchOf
        ? {
            origin: rec.state.rematchOf,
            ready: players.filter((p) => p.rematchReady).length,
            total: players.length,
            discontinued: !!rec.state.rematchDiscontinued,
            declinedBy: rec.state.rematchDeclinedBy || null,
            youReady: !!(seat && seat.rematchReady)
          }
        : null;
      return Response.json({
        ok: true,
        status: rec.status,
        mode: rec.mode || "hotseat",
        code: rec.code || "",
        phase: (rec.state && rec.state.phase) || "",
        you: seat ? seat.id : null,
        rematch,
        playoff: (rec.state && rec.state.playoff) || null,
        players: players.map((p) => ({
          id: p.id,
          name: p.name,
          color: p.color,
          claimed: !!p.claimed,
          rematchReady: !!p.rematchReady
        }))
      });
    }

    if (payload.type === "startGame") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      if (rec.status !== "lobby") return Response.json({ error: "That game has already started." }, { status: 400 });
      const seat = seatFor(rec.state, payload.token);
      const host = (rec.state.players || [])[0];
      if (!seat || !host || seat.id !== host.id) {
        return Response.json({ error: "Only the host can start the game." }, { status: 403 });
      }
      const players = rec.state.players || [];
      const claimed = players.filter((p) => p.claimed).length;
      if (claimed < 2) return Response.json({ error: "Wait for at least one more player to join." }, { status: 400 });
      // a playoff game needs every seat filled and the host's setup locked in
      if (rec.state.playoff && rec.state.playoff.enabled) {
        if (claimed < players.length) {
          return Response.json({ error: "Every seat must be filled before a playoff game can start." }, { status: 400 });
        }
        const err = applyPlayoffStart(rec.state, rec.state.playoff.order, rec.state.playoff.cards);
        if (err) return Response.json({ error: err }, { status: 400 });
      }
      await db.SkleggleGame.update(payload.gameId, { status: "active", state: storableState(rec.state) });
      return Response.json({ ok: true, state: publicState(rec.state) });
    }

    // the host's playoff setup: draft order and each player's starting cards
    if (payload.type === "updatePlayoff") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      if (rec.status !== "lobby") return Response.json({ error: "That game has already started." }, { status: 400 });
      const seat = seatFor(rec.state, payload.token);
      const host = (rec.state.players || [])[0];
      if (!seat || !host || seat.id !== host.id) {
        return Response.json({ error: "Only the host can change the playoff setup." }, { status: 403 });
      }
      if (!rec.state.playoff || !rec.state.playoff.enabled) {
        return Response.json({ error: "This lobby is not a playoff game." }, { status: 400 });
      }
      const checked = validatePlayoff(rec.state, payload.order, payload.cards);
      if (checked.error) return Response.json({ error: checked.error }, { status: 400 });
      rec.state.playoff.order = checked.order;
      rec.state.playoff.cards = checked.cards;
      await db.SkleggleGame.update(payload.gameId, { state: storableState(rec.state) });
      return Response.json({ ok: true, playoff: rec.state.playoff });
    }

    // ------------------------------------------------------------ rematch

    // A finished online game can be replayed by the exact same players: the
    // first one to ask builds a fresh lobby with their seats already claimed,
    // and every seat turns ready as its player hits Play Again. When the last
    // one is ready the lobby starts by itself.
    if (payload.type === "playAgain") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      if ((rec.mode || "hotseat") !== "online") return Response.json({ error: "Only online games can be replayed." }, { status: 400 });
      if (rec.status !== "finished") return Response.json({ error: "This game is not finished yet." }, { status: 400 });
      const seat = seatFor(rec.state, payload.token);
      if (!seat) return Response.json({ error: "You are not seated in this game." }, { status: 403 });

      const origin = rec.state;
      const rm = origin.rematch || null;
      if (rm && rm.discontinued) {
        return Response.json({ ok: false, discontinued: true, error: "The rematch was cancelled." });
      }

      let lobby = rm && rm.gameId ? await loadGame(db, rm.gameId) : null;
      if (lobby && lobby.status !== "lobby") {
        // the rematch already started — go straight back to the table
        const mine = seatFor(lobby.state, payload.token);
        return Response.json({ ok: true, gameId: lobby.id, code: lobby.code || "", token: mine ? mine.seatToken : null, started: true });
      }

      if (!lobby) {
        // same players and team colors, brand new board and draft — only the
        // seats that were actually taken carry over, so nobody waits on a ghost
        const claimed = (origin.players || []).filter((p) => p.claimed);
        if (claimed.length < 2) return Response.json({ error: "You need at least two players to rematch." }, { status: 400 });
        const overrides = await db.HeroOverride.list();
        const deckOverrides = await db.DeckOverride.list();
        const seats = claimed.map((p) => ({ name: p.name, color: p.color }));
        const newState = createGame({ players: seats, heroOverrides: overrides, deckOverrides });
        newState.rematchOf = rec.id;
        newState.players.forEach((p, i) => {
          const old = claimed[i];
          p.claimed = true;
          p.seatToken = (old && old.seatToken) || newToken();
          p.rematchReady = false;
          // the same people keep their accounts across the rematch
          p.userId = (old && old.userId) || null;
        });
        const code = await uniqueCode(db);
        const created = await db.SkleggleGame.create({ status: "lobby", mode: "online", code, state: storableState(newState) });
        lobby = { id: created.id, status: "lobby", code, state: newState };
        origin.rematch = { gameId: lobby.id, code, discontinued: false, declinedBy: null };
        await db.SkleggleGame.update(rec.id, { state: storableState(origin) });
      }

      const lobbyState = lobby.state;
      const mine = (lobbyState.players || []).find((p) => p.seatToken && p.seatToken === payload.token);
      if (!mine) return Response.json({ error: "You are not seated in this game." }, { status: 403 });
      mine.rematchReady = true;
      const allReady = (lobbyState.players || []).every((p) => p.rematchReady);
      await db.SkleggleGame.update(lobby.id, { state: storableState(lobbyState), status: allReady ? "active" : "lobby" });
      return Response.json({ ok: true, gameId: lobby.id, code: lobby.code || "", token: mine.seatToken, started: allReady });
    }

    // anyone choosing not to replay discontinues the rematch for everyone
    if (payload.type === "declineRematch") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      const seat = seatFor(rec.state, payload.token);
      if (!seat) return Response.json({ error: "You are not seated in this game." }, { status: 403 });
      const state = rec.state;
      state.rematch = { ...(state.rematch || {}), discontinued: true, declinedBy: seat.name };
      await db.SkleggleGame.update(rec.id, { state: storableState(state) });
      if (state.rematch.gameId) {
        const lobby = await loadGame(db, state.rematch.gameId);
        if (lobby && lobby.status === "lobby") {
          const lobbyState = lobby.state;
          lobbyState.rematchDiscontinued = true;
          lobbyState.rematchDeclinedBy = seat.name;
          await db.SkleggleGame.update(lobby.id, { state: storableState(lobbyState) });
        }
      }
      return Response.json({ ok: true });
    }

    // ------------------------------------------------------------ roster / deck

    if (payload.type === "listGames") {
      const page = await db.SkleggleGame.filter({}, { sort: "-created_date", limit: 8 });
      const games = ((page && page.items) || [])
        .filter((g) => g.status !== "lobby")
        .map((g) => ({
          id: g.id,
          status: g.status,
          phase: (g.state && g.state.phase) || "",
          players: ((g.state && g.state.players) || []).map((p) => ({ name: p.name, color: p.color }))
        }));
      return Response.json({ ok: true, games });
    }

    if (payload.type === "getRoster") {
      const overrides = await db.HeroOverride.list();
      // the roster browser also needs each character's summons spelled out
      const heroes = applyOverrides(PLAYABLE_HEROES, overrides).map((h) => ({ ...h, summons: summonsFor(h.id) }));
      return Response.json({ ok: true, heroes, overrideIds: overrides.map((o) => o.heroId) });
    }

    if (payload.type === "getDeck") {
      const overrides = await db.DeckOverride.list();
      return Response.json({ ok: true, cards: deckEditorView(CARD_CATALOG, overrides) });
    }

    if (payload.type === "saveDeck") {
      if (payload.creatorToken !== CREATOR_TOKEN) return Response.json({ ok: false, error: "Creator access is locked." });
      const cardId = payload.cardId;
      if (typeof cardId !== "string" || !CARD_CATALOG[cardId]) return Response.json({ ok: false, error: "Unknown card." });
      const values = {};
      if (payload.values && typeof payload.values === "object") {
        Object.entries(payload.values).forEach(([k, v]) => {
          const n = Number(v);
          if (Number.isFinite(n)) values[k] = n;
        });
      }
      const excluded = payload.excluded === true;
      const existing = await db.DeckOverride.filter({ cardId });
      if (!excluded && !Object.keys(values).length) {
        if (existing.length) await db.DeckOverride.deleteMany({ cardId });
      } else if (existing.length) {
        await db.DeckOverride.update(existing[0].id, { cardId, excluded, values });
      } else {
        await db.DeckOverride.create({ cardId, excluded, values });
      }
      const overrides = await db.DeckOverride.list();
      return Response.json({ ok: true, cards: deckEditorView(CARD_CATALOG, overrides) });
    }

    if (payload.type === "rosterUnlock") {
      if (payload.password !== CREATOR_PASSWORD) return Response.json({ ok: false, error: "That password is not correct." });
      return Response.json({ ok: true, creatorToken: CREATOR_TOKEN });
    }

    if (payload.type === "saveRoster") {
      if (payload.creatorToken !== CREATOR_TOKEN) return Response.json({ ok: false, error: "Creator access is locked." });
      const items = payload.overrides || [];
      for (const it of items) {
        if (!it || !it.heroId) continue;
        const existing = await db.HeroOverride.filter({ heroId: it.heroId });
        const data = {
          heroId: it.heroId,
          hp: it.hp != null ? Number(it.hp) : null,
          movement: it.movement != null ? Number(it.movement) : null,
          range: it.range != null ? Number(it.range) : null,
          baType: it.baType || null,
          baValue: it.baValue != null ? Number(it.baValue) : null,
          baCount: it.baCount != null ? Number(it.baCount) : null,
          baMult: it.baMult != null ? Number(it.baMult) : null,
          passiveName: it.passiveName || null,
          tacticalName: it.tacticalName || null,
          ultimateName: it.ultimateName || null
        };
        if (existing.length) await db.HeroOverride.update(existing[0].id, data);
        else await db.HeroOverride.create(data);
      }
      const overrides = await db.HeroOverride.list();
      return Response.json({ ok: true, heroes: applyOverrides(PLAYABLE_HEROES, overrides), overrideIds: overrides.map((o) => o.heroId) });
    }

    if (payload.type === "resetHero") {
      if (payload.creatorToken !== CREATOR_TOKEN) return Response.json({ ok: false, error: "Creator access is locked." });
      if (payload.heroId) await db.HeroOverride.deleteMany({ heroId: payload.heroId });
      const overrides = await db.HeroOverride.list();
      return Response.json({ ok: true, heroes: applyOverrides(PLAYABLE_HEROES, overrides), overrideIds: overrides.map((o) => o.heroId) });
    }

    // ------------------------------------------------------------ play

    if (payload.type === "getState") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      const seat = seatFor(rec.state, payload.token);
      return Response.json({
        ok: true,
        state: publicState(rec.state),
        mode: rec.mode || "hotseat",
        code: rec.code || "",
        status: rec.status,
        you: seat ? seat.id : null
      });
    }

    if (payload.type === "action") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      if (!payload.action || typeof payload.action !== "object" || !payload.action.type) {
        return Response.json({ error: "Missing action" }, { status: 400 });
      }
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      if (rec.status === "lobby") return Response.json({ error: "The game has not started yet." }, { status: 400 });
      // an online game only accepts actions from the seat holding the token
      if ((rec.mode || "hotseat") === "online") {
        const seat = seatFor(rec.state, payload.token);
        if (!seat) return Response.json({ error: "You are not seated in this game." }, { status: 403 });
        if (payload.action.playerId !== seat.id) {
          return Response.json({ error: "It is not your turn." }, { status: 403 });
        }
      }
      const result = applyAction(rec.state, payload.action);
      if (!result.ok) return Response.json({ ok: false, error: result.error });
      queueAbilitySound(result.state, payload.action);
      const status = result.state.phase === "finished" ? "finished" : "active";
      // a finished game writes one personal result per linked seat, exactly once
      if (status === "finished" && !result.state.resultsRecorded) {
        result.state.resultsRecorded = true;
        // a stats write must never cost the players their final move
        try {
          await recordResults(db, payload.gameId, rec, result.state);
        } catch (e) {
          console.error("recording the game result failed", e);
        }
      }
      await db.SkleggleGame.update(payload.gameId, { state: storableState(result.state), status });
      return Response.json({ ok: true, state: publicState(result.state) });
    }

    return Response.json({ error: "Unknown payload type" }, { status: 400 });
  } catch (error) {
    console.error("skleggleAction failed", error);
    return Response.json({ error: (error && error.message) || "Unexpected error" }, { status: 500 });
  }
}

function cleanName(name) {
  return typeof name === "string" ? name.trim().slice(0, 24) : "";
}

function newToken() {
  return crypto.randomUUID().replace(/-/g, "");
}

function newCode() {
  let code = "";
  for (let i = 0; i < 5; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return code;
}

async function uniqueCode(db) {
  for (let i = 0; i < 6; i++) {
    const code = newCode();
    const existing = await db.SkleggleGame.filter({ code });
    if (!existing.length) return code;
  }
  return newCode();
}

function seatFor(state, token) {
  if (!token || typeof token !== "string" || !state || !state.players) return null;
  return state.players.find((p) => p.seatToken && p.seatToken === token) || null;
}

// seat tokens never leave the server
function publicState(state) {
  const s = JSON.parse(JSON.stringify(state));
  (s.players || []).forEach((p) => {
    delete p.seatToken;
    delete p.userId;
  });
  // Major Dan's passive was reworked — games already in progress show the new text
  const liveDan = PLAYABLE_HEROES.find((h) => h.id === "major_dan");
  const savedDan = s.catalog && s.catalog.heroes ? s.catalog.heroes.find((h) => h.id === "major_dan") : null;
  if (liveDan && savedDan) savedDan.passive = { ...liveDan.passive };
  return s;
}

function isGameId(id) {
  return typeof id === "string" && GAME_ID.test(id);
}

// Ability sounds belong to the whole table: the acting hero's sound is recorded
// on the game state, so every player in the lobby plays it — not just the seat
// that made the move. Only the newest few are kept, as a short queue.
const SOUND_ACTIONS = ["basicAttack", "tactical", "ultimate"];

function queueAbilitySound(state, action) {
  if (!action || action.pieceKind !== "hero" || !action.pieceId) return;
  if (!SOUND_ACTIONS.includes(action.type)) return;
  const hero = state.heroes && state.heroes[action.pieceId];
  if (!hero) return;
  const list = Array.isArray(state.sfx) ? state.sfx : [];
  const i = (list.length ? list[list.length - 1].i : 0) + 1;
  state.sfx = [...list.slice(-7), { i, defId: hero.defId, kind: action.type }];
}

async function loadGame(db, gameId) {
  try {
    const rec = await db.SkleggleGame.get(gameId);
    if (rec && rec.state) hydrateCatalog(rec.state);
    return rec;
  } catch (e) {
    return null;
  }
}

// The character/card catalog is rebuilt from the saved roster tweaks whenever a
// game loads, so it is left out of the stored record to keep it under the
// database's 100 KB record cap.
function storableState(state) {
  hydrateCatalog(state);
  const { catalog, ...rest } = state;
  return rest;
}

// The signed-in account behind this request — null for guests, who play without
// one. Their seats are simply never linked, so nothing is recorded for them.
async function currentUserId(base44) {
  try {
    const me = await base44.auth.me();
    return me && me.id ? me.id : null;
  } catch (e) {
    return null;
  }
}

// A finished game writes one result per seat that belongs to an account.
// Placement: the winner is 1st, then the rest by how late they were wiped out.
async function recordResults(db, gameId, rec, state) {
  const players = state.players || [];
  const winnerId = state.winner || null;
  const ranked = players.slice().sort((a, b) => {
    if (a.id === winnerId) return -1;
    if (b.id === winnerId) return 1;
    return (b.eliminatedAt || 0) - (a.eliminatedAt || 0);
  });
  for (let i = 0; i < ranked.length; i++) {
    const seat = ranked[i];
    if (!seat.userId) continue;
    const already = await db.GameResult.filter({ gameId, userId: seat.userId });
    if (already.length) continue;
    const heroDefIds = (seat.heroIds || [])
      .map((hid) => (state.heroes && state.heroes[hid] ? state.heroes[hid].defId : null))
      .filter(Boolean);
    await db.GameResult.create({
      gameId,
      code: rec.code || "",
      mode: rec.mode || "hotseat",
      userId: seat.userId,
      playerName: seat.name || "",
      placement: i + 1,
      totalPlayers: ranked.length,
      won: i === 0,
      heroDefIds
    });
  }
}