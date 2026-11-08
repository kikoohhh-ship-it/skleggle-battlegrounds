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
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const payload = await req.json();
    if (!payload || !payload.type) return Response.json({ error: "Missing action type" }, { status: 400 });

    if (payload.type === "createGame") {
      // the roster editor's saved values apply to every new game
      const overrides = await base44.entities.HeroOverride.list();
      const state = createGame({ ...(payload.config || {}), heroOverrides: overrides });
      const rec = await base44.entities.SkleggleGame.create({
        status: "active",
        state
      });
      return Response.json({ ok: true, gameId: rec.id, state });
    }

    if (payload.type === "getRoster") {
      const overrides = await base44.entities.HeroOverride.list();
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
        const existing = await base44.entities.HeroOverride.filter({ heroId: it.heroId });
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
        if (existing.length) await base44.entities.HeroOverride.update(existing[0].id, data);
        else await base44.entities.HeroOverride.create(data);
      }
      const overrides = await base44.entities.HeroOverride.list();
      return Response.json({ ok: true, heroes: applyOverrides(PLAYABLE_HEROES, overrides), overrideIds: overrides.map((o) => o.heroId) });
    }

    if (payload.type === "resetHero") {
      if (payload.creatorToken !== CREATOR_TOKEN) return Response.json({ ok: false, error: "Creator access is locked." });
      if (payload.heroId) await base44.entities.HeroOverride.deleteMany({ heroId: payload.heroId });
      const overrides = await base44.entities.HeroOverride.list();
      return Response.json({ ok: true, heroes: applyOverrides(PLAYABLE_HEROES, overrides), overrideIds: overrides.map((o) => o.heroId) });
    }

    if (payload.type === "getState") {
      const rec = await base44.entities.SkleggleGame.get(payload.gameId);
      return Response.json({ ok: true, state: rec.state });
    }

    if (payload.type === "action") {
      const rec = await base44.entities.SkleggleGame.get(payload.gameId);
      if (!rec) return Response.json({ error: "Game not found" }, { status: 404 });
      const result = applyAction(rec.state, payload.action);
      if (!result.ok) return Response.json({ ok: false, error: result.error });
      const status = result.state.phase === "finished" ? "finished" : "active";
      await base44.entities.SkleggleGame.update(payload.gameId, { state: result.state, status });
      return Response.json({ ok: true, state: result.state });
    }

    return Response.json({ error: "Unknown payload type" }, { status: 400 });
  } catch (error) {
    return Response.json({ error: (error && error.message) || "Unexpected error" }, { status: 500 });
  }
}