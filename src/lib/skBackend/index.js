// Which backend the game talks to. A Supabase project (configured through
// VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY) makes the app run on its own;
// without one it falls back to the Base44 backend it was built on.

import * as base44Backend from "./base44";
import * as supabaseBackend from "./supabase";
import { ready as supabaseReady } from "./supabase";

export const backend = supabaseReady ? supabaseBackend : base44Backend;
export { supabaseReady };