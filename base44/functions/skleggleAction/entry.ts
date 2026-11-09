// Skleggle action endpoint: the single authoritative server function.
// All game state lives in the SkleggleGame entity; every action is validated
// by the rules engine before anything is saved.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { createGame, applyAction } from "../../shared/skleggle/engine.js";
import { PLAYABLE_HEROES } from "../../shared/skleggle/heroes.js";
import { applyOverrides } from "../../shared/skleggle/roster.js";

// The roster editor is creator-only. The password never leaves the server; the
// browser only ever receives this token after a correct unlock.
const CREATOR_PASSWORD = "Skleggle$100";
const CREATOR_TOKEN = "skleggle-creator-7c41a9";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);

    // A rejected/expired session throws — treat it as "not signed in" instead of
    // letting it surface as a 500.
    let user = null;
    try {
      user = await base44.auth.me();
    } catch (e) {
      user = null;
    }
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    let payload = null;
    try {
      payload = await req.json();
    } catch (e) {
      payload = null;
    }
    if (!payload || !payload.type) return Response.json({ error: "Missing action type" }, { status: 400 });

    // Games and roster overrides belong to the app, not to one player's permissions:
    // the game is shared between all seats at the table, so the server reads and
    // writes it with service rights after authenticating the caller above.
    const db = base44.asServiceRole.entities;

    if (payload.type === "createGame") {
      // the roster editor's saved values apply to every new game
      const overrides = await db.HeroOverride.list();
      const state = createGame({ ...(payload.config || {}), heroOverrides: overrides });
      const rec = await db.SkleggleGame.create({
        status: "active",
        state
      });
      return Response.json({ ok: true, gameId: rec.id, state });
    }

    if (payload.type === "getRoster") {
      const overrides = await db.HeroOverride.list();
      const heroes = applyOverrides(PLAYABLE_HEROES, overrides);
      return Response.json({ ok: true, heroes, overrideIds: overrides.map((o) => o.heroId) });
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
      if (!payload.gameId) return Response.json({ error: "Missing game id" }, { status: 400 });
      const rec = await loadGame(db, payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      return Response.json({ ok: true, state: rec.state });
    }

    if (payload.type === "action") {
      if (!payload.gameId) return Response.json({ error: "Missing game id" }, { status: 400 });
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

async function loadGame(db, gameId) {
  try {
    return await db.SkleggleGame.get(gameId);
  } catch (e) {
    return null;
  }
}