// Skleggle — client helpers. The rules engine validates every action before it
// is saved; these lightweight copies of the geometry rules only drive
// highlights and suggestions. The backend behind these calls is chosen in
// @/lib/skBackend (Supabase when configured, otherwise Base44).

import { backend } from "@/lib/skBackend";
import unoSpriteUrl from "../../unosprite.png";
import grigriSpriteUrl from "../../GrigriSprite.png";

export const BOARD_W = 24;
export const BOARD_H = 16;
export const CELL = 38;
