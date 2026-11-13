// Skleggle action endpoint: the single authoritative server function.
// All game state lives in the SkleggleGame entity; every action is validated
// by the rules engine before anything is saved.
//
// Hotseat games are open to visitors: a game can be created and played without
// an account. The endpoint only ever touches the two Skleggle entities, and
// roster writes still require the creator token.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { createGame, applyAction } from "../../shared/skleggle/engine.js";
import { PLAYABLE_HEROES } from "../../shared/skleggle/heroes.js";
import { applyOverrides } from "../../shared/skleggle/roster.js";
import { CARD_CATALOG } from "../../shared/skleggle/cards.js";
import { deckEditorView } from "../../shared/skleggle/deck.js";

// The roster editor is creator-only. The password never leaves the server; the
// browser only ever receives this token after a correct unlock.
const CREATOR_PASSWORD = "Skleggle$100";
const CREATOR_TOKEN = "skleggle-creator-7c41a9";

const PUBLIC_TYPES = ["createGame", "getState", "action", "listGames", "getRoster", "getDeck", "rosterUnlock"];
const CREATOR_TYPES = ["saveRoster", "resetHero", "saveDeck"];
const GAME_ID = /^[A-Za-z0-9_-]{1,64}$/;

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
      const rec = await db.SkleggleGame.create({
        status: "active",
        state
      });
      return Response.json({ ok: true, gameId: rec.id, state });
    }

    if (payload.type === "listGames") {
      const page = await db.SkleggleGame.filter({}, { sort: "-created_date", limit: 6 });
      const games = ((page && page.items) || []).map((g) => ({
        id: g.id,
        status: g.status,
        phase: (g.state && g.state.phase) || "",
        players: ((g.state && g.state.players) || []).map((p) => ({ name: p.name, color: p.color }))
      }));
      return Response.json({ ok: true, games });
    }

    if (payload.type === "getRoster") {
      const overrides = await db.HeroOverride.list();
      const heroes = applyOverrides(PLAYABLE_HEROES, overrides);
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
      const values: Record<string, number> = {};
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

    if (payload.type === "getState") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      return Response.json({ ok: true, state: rec.state });
    }

    if (payload.type === "action") {
      if (!isGameId(payload.gameId)) return Response.json({ error: "Missing game id" }, { status: 400 });
      if (!payload.action || typeof payload.action !== "object" || !payload.action.type) {
        return Response.json({ error: "Missing action" }, { status: 400 });
      }
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      const result = applyAction(rec.state, payload.action);
      if (!result.ok) return Response.json({ ok: false, error: result.error });
      const status = result.state.phase === "finished" ? "finished" : "active";
      await db.SkleggleGame.update(payload.gameId, { state: result.state, status });
      return Response.json({ ok: true, state: result.state });
    }

    return Response.json({ error: "Unknown payload type" }, { status: 400 });
  } catch (error) {
    console.error("skleggleAction failed", error);
    return Response.json({ error: (error && error.message) || "Unexpected error" }, { status: 500 });
  }
}

function isGameId(id) {
  return typeof id === "string" && GAME_ID.test(id);
}

async function loadGame(db, gameId) {
  try {
    return await db.SkleggleGame.get(gameId);
  } catch (e) {
    return null;
  }
}