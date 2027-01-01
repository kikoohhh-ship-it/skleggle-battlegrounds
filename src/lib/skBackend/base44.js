// The original Base44 path: every call is relayed to the skleggleAction backend
// function, which owns the engine and the stored games. Used whenever the app
// runs inside Base44 (no Supabase project configured).

import { base44 } from "@/api/base44Client";

const invoke = async (payload) => {
  const r = await base44.functions.invoke("skleggleAction", payload);
  return r.data;
};

export const createGame = (config) => invoke({ type: "createGame", config });
export const getState = (gameId, token) => invoke({ type: "getState", gameId, token });
export const doAction = (gameId, action, token) => invoke({ type: "action", gameId, action, token });
export const createLobby = ({ hostName, teams, playoff }) => invoke({ type: "createLobby", hostName, teams, playoff });
export const updatePlayoff = (gameId, token, order, cards) => invoke({ type: "updatePlayoff", gameId, token, order, cards });
export const joinLobby = (code, name) => invoke({ type: "joinLobby", code, name });
export const getLobby = (gameId, token) => invoke({ type: "getLobby", gameId, token });
export const startGame = (gameId, token) => invoke({ type: "startGame", gameId, token });
export const playAgain = (gameId, token) => invoke({ type: "playAgain", gameId, token });
export const declineRematch = (gameId, token) => invoke({ type: "declineRematch", gameId, token });
export const listGames = () => invoke({ type: "listGames" });
export const getRoster = () => invoke({ type: "getRoster" });
export const unlockRoster = (password) => invoke({ type: "rosterUnlock", password });
export const saveRoster = (overrides, creatorToken) => invoke({ type: "saveRoster", overrides, creatorToken });
export const resetHero = (heroId, creatorToken) => invoke({ type: "resetHero", heroId, creatorToken });
export const getDeck = () => invoke({ type: "getDeck" });
export const saveDeck = (cardId, changes, creatorToken) =>
  invoke({ type: "saveDeck", cardId, excluded: changes.excluded, values: changes.values, creatorToken });