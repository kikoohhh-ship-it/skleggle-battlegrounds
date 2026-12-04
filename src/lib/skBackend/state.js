// Shared helpers for the game backends: seat handling, lobby codes and the
// trimmed state the browser is allowed to see.

import { PLAYABLE_HEROES } from "@/lib/skEngine";

export const TEAM_COLORS = ["#DC2626", "#2563EB", "#16A34A", "#EAB308", "#7C3AED", "#EA580C", "#0891B2", "#DB2777"];
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const GAME_ID = /^[A-Za-z0-9_-]{1,64}$/;

export function cleanName(name) {
  return typeof name === "string" ? name.trim().slice(0, 24) : "";
}

export function newToken() {
  const uuid =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  return uuid.replace(/-/g, "");
}

export function newCode() {
  let code = "";
  for (let i = 0; i < 5; i++) code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return code;
}

export function seatFor(state, token) {
  if (!token || typeof token !== "string" || !state || !state.players) return null;
  return state.players.find((p) => p.seatToken && p.seatToken === token) || null;
}

// seat tokens never leave the game they belong to
export function publicState(state) {
  const s = JSON.parse(JSON.stringify(state));
  (s.players || []).forEach((p) => {
    delete p.seatToken;
  });
  // Major Dan's passive was reworked — games already in progress show the new text
  const liveDan = PLAYABLE_HEROES.find((h) => h.id === "major_dan");
  const savedDan = s.catalog && s.catalog.heroes ? s.catalog.heroes.find((h) => h.id === "major_dan") : null;
  if (liveDan && savedDan) savedDan.passive = { ...liveDan.passive };
  return s;
}

export function isGameId(id) {
  return typeof id === "string" && GAME_ID.test(id);
}