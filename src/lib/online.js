// Local record of the online games this browser is seated in. The seat token is
// the only thing that lets a player act for their team, so it is kept on the
// device that joined (there are no accounts in the way).

const KEY = "skleggle_my_games";

function readAll() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function writeAll(list) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list.slice(0, 12)));
  } catch (e) {
    /* storage unavailable — the game still works, it just won't be listed */
  }
}

export function seatTokenFor(gameId) {
  const hit = readAll().find((g) => g.gameId === gameId);
  return hit ? hit.token : null;
}

export function rememberSeat({ gameId, token, name, code }) {
  if (!gameId || !token) return;
  const rest = readAll().filter((g) => g.gameId !== gameId);
  writeAll([{ gameId, token, name, code, savedAt: Date.now() }, ...rest]);
}

export function forgetSeat(gameId) {
  writeAll(readAll().filter((g) => g.gameId !== gameId));
}

export function myGames() {
  return readAll();
}