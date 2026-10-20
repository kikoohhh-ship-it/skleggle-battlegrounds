// Skleggle action endpoint: the single authoritative server function.
// All game state lives in the SkleggleGame entity; every action is validated
// by the rules engine before anything is saved.

import { createClientFromRequest } from "npm:@base44/sdk@0.8.54";
import { createGame, applyAction } from "../../shared/skleggle/engine.js";

export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: "Unauthorized" }, { status: 401 });

    const payload = await req.json();
    if (!payload || !payload.type) return Response.json({ error: "Missing action type" }, { status: 400 });

    if (payload.type === "createGame") {
      const state = createGame(payload.config || {});
      const rec = await base44.entities.SkleggleGame.create({
        status: "active",
        state
      });
      return Response.json({ ok: true, gameId: rec.id, state });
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