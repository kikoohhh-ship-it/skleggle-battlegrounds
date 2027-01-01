// The independent path: Supabase stores the games and runs the rules engine in
// the browser, so the app needs no Base44 backend. Set VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY (see SUPABASE_SETUP.md) and this backend takes over.
//
// Every write is a compare-and-swap on the game's `version` column: the database
// serialises the table, so two players acting at the same moment cannot both
// overwrite each other — the loser re-reads the board and its action is applied
// to the new state instead. The rules engine validates each action before it is
// written; an invalid action never reaches the database.

import { createClient } from "@supabase/supabase-js";
import { createGame as buildGame, applyAction, PLAYABLE_HEROES, summonsFor, applyOverrides, CARD_CATALOG, deckEditorView, validatePlayoff, applyPlayoffStart } from "@/lib/skEngine";
import { TEAM_COLORS, cleanName, newToken, newCode, seatFor, publicState, isGameId } from "./state";
import { CREATOR_TOKEN, unlock } from "./creator";

const URL_ = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = URL_ && KEY ? createClient(URL_, KEY) : null;
export const ready = !!supabase;

const GAMES = "sk_games";
const HEROES = "sk_hero_overrides";
const DECKS = "sk_deck_overrides";

const fail = (error) => ({ error: error && error.message ? error.message : "The game server is unavailable." });

async function loadOverrides() {
  const [heroes, decks] = await Promise.all([
    supabase.from(HEROES).select("data"),
    supabase.from(DECKS).select("data")
  ]);
  return {
    heroOverrides: (heroes.data || []).map((r) => r.data),
    deckOverrides: (decks.data || []).map((r) => r.data)
  };
}

async function loadGame(gameId) {
  if (!isGameId(gameId)) return null;
  const { data, error } = await supabase.from(GAMES).select("id,status,mode,code,state,version").eq("id", gameId).maybeSingle();
  if (error || !data) return null;
  return data;
}

// writes the new state only if nobody else wrote in the meantime
async function saveState(rec, state, status) {
  const { data, error } = await supabase
    .from(GAMES)
    .update({ state, status, version: rec.version + 1 })
    .eq("id", rec.id)
    .eq("version", rec.version)
    .select("id");
  if (error) return { error: error.message };
  return { ok: !!(data && data.length) };
}

// ---------------------------------------------------------------- hotseat

export async function createGame(config = {}) {
  if (!supabase) return fail(null);
  const overrides = await loadOverrides();
  const state = buildGame({ ...config, ...overrides });
  if (config.playoff) {
    const order = (Array.isArray(config.playoffOrder) ? config.playoffOrder : [])
      .map((i) => (state.players[Number(i)] || {}).id)
      .filter(Boolean);
    const cards = {};
    Object.entries(config.playoffCards || {}).forEach(([i, row]) => {
      const pl = state.players[Number(i)];
      if (pl) cards[pl.id] = row;
    });
    const err = applyPlayoffStart(state, order, cards);
    if (err) return { error: err };
  }
  const { data, error } = await supabase
    .from(GAMES)
    .insert({ status: "active", mode: "hotseat", state })
    .select("id")
    .single();
  if (error) return fail(error);
  return { ok: true, gameId: data.id, state };
}

export async function getState(gameId, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  const rec = await loadGame(gameId);
  if (!rec) return { error: "Game not found" };
  const seat = seatFor(rec.state, token);
  return {
    ok: true,
    state: publicState(rec.state),
    mode: rec.mode || "hotseat",
    code: rec.code || "",
    status: rec.status,
    you: seat ? seat.id : null
  };
}

export async function doAction(gameId, action, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  if (!action || typeof action !== "object" || !action.type) return { error: "Missing action" };
  // three tries: a clash means another seat moved first, so the action is
  // replayed against the board as it now stands
  for (let attempt = 0; attempt < 3; attempt++) {
    const rec = await loadGame(gameId);
    if (!rec) return { error: "Game not found" };
    if (rec.status === "lobby") return { error: "The game has not started yet." };
    if ((rec.mode || "hotseat") === "online") {
      const seat = seatFor(rec.state, token);
      if (!seat) return { error: "You are not seated in this game." };
      if (action.playerId !== seat.id) return { error: "It is not your turn." };
    }
    const result = applyAction(rec.state, action);
    if (!result.ok) return { ok: false, error: result.error };
    queueAbilitySound(result.state, action);
    const status = result.state.phase === "finished" ? "finished" : "active";
    const saved = await saveState(rec, result.state, status);
    if (saved.error) return { error: saved.error };
    if (saved.ok) return { ok: true, state: publicState(result.state) };
  }
  return { error: "The board is busy right now — try again." };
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

// ---------------------------------------------------------------- online lobby

async function uniqueCode() {
  for (let i = 0; i < 6; i++) {
    const code = newCode();
    const { data } = await supabase.from(GAMES).select("id").eq("code", code).limit(1);
    if (!data || !data.length) return code;
  }
  return newCode();
}

export async function createLobby({ hostName, teams, playoff }) {
  if (!supabase) return fail(null);
  const count = Math.max(2, Math.min(8, Number(teams) || 2));
  const name = cleanName(hostName);
  if (!name) return { error: "Enter your name." };
  const overrides = await loadOverrides();
  const seats = Array.from({ length: count }, (_, i) => ({
    name: i === 0 ? name : "Open seat " + (i + 1),
    color: TEAM_COLORS[i]
  }));
  const state = buildGame({ players: seats, playoff: playoff === true, ...overrides });
  state.players.forEach((p, i) => {
    p.claimed = i === 0;
    p.seatToken = i === 0 ? newToken() : null;
  });
  const code = await uniqueCode();
  const { data, error } = await supabase
    .from(GAMES)
    .insert({ status: "lobby", mode: "online", code, state })
    .select("id")
    .single();
  if (error) return fail(error);
  return { ok: true, gameId: data.id, code, token: state.players[0].seatToken, playerId: state.players[0].id };
}

export async function joinLobby(code, name) {
  if (!supabase) return fail(null);
  const c = String(code || "").trim().toUpperCase();
  const nm = cleanName(name);
  if (!c) return { error: "Enter the lobby code." };
  if (!nm) return { error: "Enter your name." };
  for (let attempt = 0; attempt < 3; attempt++) {
    const { data: rows, error } = await supabase
      .from(GAMES)
      .select("id,status,state,version")
      .eq("code", c)
      .limit(1);
    if (error) return fail(error);
    const rec = (rows || [])[0];
    if (!rec) return { error: "No game with that code." };
    if (rec.status !== "lobby") return { error: "That game has already started." };
    const state = JSON.parse(JSON.stringify(rec.state));
    const seat = (state.players || []).find((p) => !p.claimed);
    if (!seat) return { error: "That lobby is full." };
    seat.claimed = true;
    seat.name = nm;
    seat.seatToken = newToken();
    const saved = await saveState({ id: rec.id, version: rec.version }, state, rec.status);
    if (saved.error) return { error: saved.error };
    if (saved.ok) return { ok: true, gameId: rec.id, code: c, token: seat.seatToken, playerId: seat.id };
  }
  return { error: "That lobby is busy right now — try again." };
}

export async function getLobby(gameId, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  const rec = await loadGame(gameId);
  if (!rec) return { error: "Game not found" };
  const seat = seatFor(rec.state, token);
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
  return {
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
  };
}

// A finished online game can be replayed by the exact same players: the first
// one to ask builds a fresh lobby with every seat already claimed, and each
// seat turns ready as its player hits Play Again. The last one ready starts it.
export async function playAgain(gameId, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  for (let attempt = 0; attempt < 3; attempt++) {
    const rec = await loadGame(gameId);
    if (!rec) return { error: "Game not found" };
    if ((rec.mode || "hotseat") !== "online") return { error: "Only online games can be replayed." };
    if (rec.status !== "finished") return { error: "This game is not finished yet." };
    if (!seatFor(rec.state, token)) return { error: "You are not seated in this game." };

    const origin = JSON.parse(JSON.stringify(rec.state));
    const rm = origin.rematch || null;
    if (rm && rm.discontinued) return { ok: false, discontinued: true, error: "The rematch was cancelled." };

    let lobby = rm && rm.gameId ? await loadGame(rm.gameId) : null;
    if (lobby && lobby.status !== "lobby") {
      const mine = seatFor(lobby.state, token);
      return { ok: true, gameId: lobby.id, code: lobby.code || "", token: mine ? mine.seatToken : null, started: true };
    }

    if (!lobby) {
      // same players and team colors, brand new board and draft — only the
      // seats that were actually taken carry over, so nobody waits on a ghost
      const claimed = (origin.players || []).filter((p) => p.claimed);
      if (claimed.length < 2) return { error: "You need at least two players to rematch." };
      const overrides = await loadOverrides();
      const seats = claimed.map((p) => ({ name: p.name, color: p.color }));
      const newState = buildGame({ players: seats, ...overrides });
      newState.rematchOf = gameId;
      newState.players.forEach((p, i) => {
        const old = claimed[i];
        p.claimed = true;
        p.seatToken = (old && old.seatToken) || newToken();
        p.rematchReady = false;
      });
      const code = await uniqueCode();
      const { data, error } = await supabase
        .from(GAMES)
        .insert({ status: "lobby", mode: "online", code, state: newState })
        .select("id,version")
        .single();
      if (error) return fail(error);
      lobby = { id: data.id, version: data.version, status: "lobby", code, state: newState };
      origin.rematch = { gameId: lobby.id, code, discontinued: false, declinedBy: null };
      const saved = await saveState(rec, origin, rec.status);
      if (saved.error) return { error: saved.error };
      if (!saved.ok) return { error: "The board is busy right now — try again." };
    }

    const lobbyState = JSON.parse(JSON.stringify(lobby.state));
    const mine = (lobbyState.players || []).find((p) => p.seatToken && p.seatToken === token);
    if (!mine) return { error: "You are not seated in this game." };
    mine.rematchReady = true;
    const allReady = (lobbyState.players || []).every((p) => p.rematchReady);
    const saved = await saveState(lobby, lobbyState, allReady ? "active" : "lobby");
    if (saved.error) return { error: saved.error };
    if (!saved.ok) continue;
    return { ok: true, gameId: lobby.id, code: lobby.code || "", token: mine.seatToken, started: allReady };
  }
  return { error: "That lobby is busy right now — try again." };
}

// anyone choosing not to replay discontinues the rematch for everyone
export async function declineRematch(gameId, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  const rec = await loadGame(gameId);
  if (!rec) return { error: "Game not found" };
  const seat = seatFor(rec.state, token);
  if (!seat) return { error: "You are not seated in this game." };
  const state = JSON.parse(JSON.stringify(rec.state));
  state.rematch = { ...(state.rematch || {}), discontinued: true, declinedBy: seat.name };
  const saved = await saveState(rec, state, rec.status);
  if (saved.error) return { error: saved.error };
  if (!saved.ok) return { error: "The board is busy right now — try again." };
  if (state.rematch.gameId) {
    const lobby = await loadGame(state.rematch.gameId);
    if (lobby && lobby.status === "lobby") {
      const lobbyState = JSON.parse(JSON.stringify(lobby.state));
      lobbyState.rematchDiscontinued = true;
      lobbyState.rematchDeclinedBy = seat.name;
      await saveState(lobby, lobbyState, "lobby");
    }
  }
  return { ok: true };
}

export async function startGame(gameId, token) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  const rec = await loadGame(gameId);
  if (!rec) return { error: "Game not found" };
  if (rec.status !== "lobby") return { error: "That game has already started." };
  const seat = seatFor(rec.state, token);
  const host = (rec.state.players || [])[0];
  if (!seat || !host || seat.id !== host.id) return { error: "Only the host can start the game." };
  const players = rec.state.players || [];
  const claimed = players.filter((p) => p.claimed).length;
  if (claimed < 2) return { error: "Wait for at least one more player to join." };
  // a playoff game needs every seat filled and the host's setup locked in
  if (rec.state.playoff && rec.state.playoff.enabled) {
    if (claimed < players.length) return { error: "Every seat must be filled before a playoff game can start." };
    const err = applyPlayoffStart(rec.state, rec.state.playoff.order, rec.state.playoff.cards);
    if (err) return { error: err };
  }
  const saved = await saveState(rec, rec.state, "active");
  if (saved.error) return { error: saved.error };
  if (!saved.ok) return { error: "The lobby just changed — try again." };
  return { ok: true, state: publicState(rec.state) };
}

// the host's playoff setup: draft order and each player's starting cards
export async function updatePlayoff(gameId, token, order, cards) {
  if (!supabase) return fail(null);
  if (!isGameId(gameId)) return { error: "Missing game id" };
  const rec = await loadGame(gameId);
  if (!rec) return { error: "Game not found" };
  if (rec.status !== "lobby") return { error: "That game has already started." };
  const seat = seatFor(rec.state, token);
  const host = (rec.state.players || [])[0];
  if (!seat || !host || seat.id !== host.id) return { error: "Only the host can change the playoff setup." };
  if (!rec.state.playoff || !rec.state.playoff.enabled) return { error: "This lobby is not a playoff game." };
  const checked = validatePlayoff(rec.state, order, cards);
  if (checked.error) return { error: checked.error };
  rec.state.playoff.order = checked.order;
  rec.state.playoff.cards = checked.cards;
  const saved = await saveState(rec, rec.state, rec.status);
  if (saved.error) return { error: saved.error };
  if (!saved.ok) return { error: "The lobby just changed — try again." };
  return { ok: true, playoff: rec.state.playoff };
}

export async function listGames() {
  if (!supabase) return fail(null);
  const { data, error } = await supabase
    .from(GAMES)
    .select("id,status,state")
    .order("created_at", { ascending: false })
    .limit(8);
  if (error) return fail(error);
  const games = (data || [])
    .filter((g) => g.status !== "lobby")
    .map((g) => ({
      id: g.id,
      status: g.status,
      phase: (g.state && g.state.phase) || "",
      players: ((g.state && g.state.players) || []).map((p) => ({ name: p.name, color: p.color }))
    }));
  return { ok: true, games };
}

// ---------------------------------------------------------------- roster / deck

export async function getRoster() {
  if (!supabase) return fail(null);
  const { data, error } = await supabase.from(HEROES).select("data");
  if (error) return fail(error);
  const overrides = (data || []).map((r) => r.data);
  const heroes = applyOverrides(PLAYABLE_HEROES, overrides).map((h) => ({ ...h, summons: summonsFor(h.id) }));
  return { ok: true, heroes, overrideIds: overrides.map((o) => o.heroId) };
}

export async function getDeck() {
  if (!supabase) return fail(null);
  const { data, error } = await supabase.from(DECKS).select("data");
  if (error) return fail(error);
  return { ok: true, cards: deckEditorView(CARD_CATALOG, (data || []).map((r) => r.data)) };
}

export async function unlockRoster(password) {
  return unlock(password);
}

export async function saveRoster(overrides, creatorToken) {
  if (!supabase) return fail(null);
  if (creatorToken !== CREATOR_TOKEN) return { ok: false, error: "Creator access is locked." };
  const rows = (overrides || [])
    .filter((it) => it && it.heroId)
    .map((it) => ({
      hero_id: it.heroId,
      data: {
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
      }
    }));
  if (rows.length) {
    const { error } = await supabase.from(HEROES).upsert(rows, { onConflict: "hero_id" });
    if (error) return fail(error);
  }
  const { data } = await supabase.from(HEROES).select("data");
  const saved = (data || []).map((r) => r.data);
  return { ok: true, heroes: applyOverrides(PLAYABLE_HEROES, saved), overrideIds: saved.map((o) => o.heroId) };
}

export async function resetHero(heroId, creatorToken) {
  if (!supabase) return fail(null);
  if (creatorToken !== CREATOR_TOKEN) return { ok: false, error: "Creator access is locked." };
  if (heroId) {
    const { error } = await supabase.from(HEROES).delete().eq("hero_id", heroId);
    if (error) return fail(error);
  }
  const { data } = await supabase.from(HEROES).select("data");
  const saved = (data || []).map((r) => r.data);
  return { ok: true, heroes: applyOverrides(PLAYABLE_HEROES, saved), overrideIds: saved.map((o) => o.heroId) };
}

export async function saveDeck(cardId, changes, creatorToken) {
  if (!supabase) return fail(null);
  if (creatorToken !== CREATOR_TOKEN) return { ok: false, error: "Creator access is locked." };
  if (typeof cardId !== "string" || !CARD_CATALOG[cardId]) return { ok: false, error: "Unknown card." };
  const values = {};
  if (changes && changes.values && typeof changes.values === "object") {
    Object.entries(changes.values).forEach(([k, v]) => {
      const n = Number(v);
      if (Number.isFinite(n)) values[k] = n;
    });
  }
  const excluded = changes && changes.excluded === true;
  if (!excluded && !Object.keys(values).length) {
    await supabase.from(DECKS).delete().eq("card_id", cardId);
  } else {
    const { error } = await supabase
      .from(DECKS)
      .upsert({ card_id: cardId, data: { cardId, excluded, values } }, { onConflict: "card_id" });
    if (error) return fail(error);
  }
  const { data } = await supabase.from(DECKS).select("data");
  return { ok: true, cards: deckEditorView(CARD_CATALOG, (data || []).map((r) => r.data)) };
}