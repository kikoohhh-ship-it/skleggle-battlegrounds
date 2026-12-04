// Creator lock for the character and deck editors. With Base44 the password is
// checked inside the backend function; on the independent (Supabase) path there
// is no server of our own, so the lock is enforced here. It keeps the editors
// out of players' way — it is not a security boundary.

export const CREATOR_PASSWORD = "Skleggle$100";
export const CREATOR_TOKEN = "skleggle-creator-7c41a9";

export function unlock(password) {
  if (password !== CREATOR_PASSWORD) return { ok: false, error: "That password is not correct." };
  return { ok: true, creatorToken: CREATOR_TOKEN };
}