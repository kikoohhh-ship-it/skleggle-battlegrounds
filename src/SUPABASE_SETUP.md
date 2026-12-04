# Running Skleggle without Base44

The game can run on its own: Netlify serves the app, Supabase stores the games,
and the rules engine runs in the browser. Nothing calls Base44 when a Supabase
project is configured.

The app picks its backend at build time:

| `VITE_SUPABASE_URL` + `VITE_SUPABASE_ANON_KEY` | Backend used |
| --- | --- |
| set | Supabase (independent) |
| missing | Base44 (the original setup) |

## 1. Create the Supabase project

1. Sign in at [supabase.com](https://supabase.com) and create a project.
2. Open **SQL Editor**, paste all of `supabase/schema.sql`, and run it.
   This creates three tables (`sk_games`, `sk_hero_overrides`,
   `sk_deck_overrides`) and their access rules.
3. Open **Project Settings → API** and copy:
   - **Project URL** (looks like `https://xxxxx.supabase.co`)
   - the **anon public** key

## 2. Point Netlify at it

In Netlify: **Site configuration → Environment variables → Add a variable**

```
VITE_SUPABASE_URL       = https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY  = eyJhbGciOi...        (the anon public key)
```

Then redeploy (Deploys → Trigger deploy → Deploy site). Vite reads these at build
time, so a redeploy is required after changing them.

`netlify.toml` already sets the build command (`npm run build`) and the publish
directory (`dist`), plus the redirect that lets `/game/:id` and `/lobby/:id`
load directly.

## 3. Play

- **Play on this device (hotseat)** — the game is created in Supabase and the
  engine runs in the browser. No account, no Base44.
- **Host / Join online** — the lobby code, the seats and the board all live in
  `sk_games`. Every player's browser validates a move with the rules engine and
  writes it back only if the board has not changed since it was read, so two
  players moving at once cannot overwrite each other.
- **Characters / Cards editors** — saved in the two override tables.

## What to know

- **No accounts.** Players join with a lobby code, so the tables are open to the
  public anon key (that is what the policies in `schema.sql` do). Anyone who
  knows a game's id could read its board. The creator password on the editors is
  a lock, not a security boundary. If the game ever needs real accounts, add
  Supabase Auth and tighten the policies.
- **The rules engine lives in two places.** `base44/shared/skleggle/` is the copy
  the Base44 function runs; `engine/skleggle/` (project root) is the copy the
  browser runs. They are identical — when a rule changes, change both.
- **Hero art** is loaded from Base44's public media CDN as plain image URLs. That
  is static hosting, not the backend, so it keeps working. To drop Base44
  entirely, copy those images into Supabase Storage and update
  `src/lib/skleggle.js` and `engine/skleggle/heroes.js`.
- **Login / register pages** still use Base44 auth. The game does not require
  them; with Supabase configured the app skips that check on load.
