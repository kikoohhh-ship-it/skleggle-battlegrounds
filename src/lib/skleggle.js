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

const ZONE_LAYOUT = [[1, 6, 3], [4, 5, 2]];
export const ZONE_COLORS = { 1: "#D32F2F", 6: "#2E7D32", 3: "#0288D1", 4: "#1565C0", 5: "#7B1FA2", 2: "#F9A825" };

export const TEAM_COLORS = [
  { name: "Red", hex: "#DC2626" },
  { name: "Blue", hex: "#2563EB" },
  { name: "Green", hex: "#16A34A" },
  { name: "Yellow", hex: "#EAB308" },
  { name: "Purple", hex: "#7C3AED" },
  { name: "Orange", hex: "#EA580C" },
  { name: "Cyan", hex: "#0891B2" },
  { name: "Pink", hex: "#DB2777" }
];

export const k = (x, y) => x + "," + y;
export const zoneAt = (x, y) => ZONE_LAYOUT[Math.floor(y / 8)][Math.floor(x / 8)];
export const inB = (x, y) => x >= 0 && x < BOARD_W && y >= 0 && y < BOARD_H;
export const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

export const skCreateGame = (config) => backend.createGame(config);
export const skGetState = (gameId, token) => backend.getState(gameId, token);
export const skDoAction = (gameId, action, token) => backend.doAction(gameId, action, token);
export const skCreateLobby = ({ hostName, teams, playoff }) => backend.createLobby({ hostName, teams, playoff });
export const skUpdatePlayoff = (gameId, token, order, cards) => backend.updatePlayoff(gameId, token, order, cards);
export const skJoinLobby = (code, name) => backend.joinLobby(code, name);
export const skGetLobby = (gameId, token) => backend.getLobby(gameId, token);
export const skStartGame = (gameId, token) => backend.startGame(gameId, token);
export const skPlayAgain = (gameId, token) => backend.playAgain(gameId, token);
export const skDeclineRematch = (gameId, token) => backend.declineRematch(gameId, token);
export const skListGames = () => backend.listGames();
export const skGetRoster = () => backend.getRoster();
export const skUnlockRoster = (password) => backend.unlockRoster(password);
export const skSaveRoster = (overrides, creatorToken) => backend.saveRoster(overrides, creatorToken);
export const skResetHero = (heroId, creatorToken) => backend.resetHero(heroId, creatorToken);
export const skGetDeck = () => backend.getDeck();
export const skSaveDeck = (cardId, changes, creatorToken) => backend.saveDeck(cardId, changes, creatorToken);

export function allPieces(state) {
  const arr = [];
  Object.values(state.heroes).forEach((h) => {
    if (h.alive && h.pos) arr.push({ ...h, kind: "hero" });
  });
  Object.values(state.summons).forEach((m) => {
    if (m.alive && m.pos) arr.push({ ...m, kind: "summon" });
  });
  return arr;
}

export function pieceAt(state, x, y) {
  return allPieces(state).find((p) => p.pos.x === x && p.pos.y === y) || null;
}

export function piecesAt(state, x, y) {
  return allPieces(state).filter((p) => p.pos.x === x && p.pos.y === y);
}

export function getPiece(state, ref) {
  if (!ref) return null;
  const src = ref.kind === "summon" ? state.summons : state.heroes;
  const p = src[ref.id];
  return p ? { ...p, kind: ref.kind } : null;
}

export function heroDef(state, piece) {
  if (piece.kind === "summon") return null;
  return state.catalog.heroes.find((d) => d.id === piece.defId);
}

// current transparent sprite art — read live so games already in progress pick
// up art updates too (their saved catalog still holds the older images)
export const SPRITE_ART = {
  camo: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/731f71153_generated_e38017b1.png",
  ian: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/fe4626212_generated_e8fb06bb.png",
  c137: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/f3b2b5f12_generated_de2ae2fe.png",
  crazy_eyes: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/354f81edb_generated_7323eeb8.png",
  apollo: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/09a8a20d1_generated_70835c6d.png",
  telly: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/c034d7260_generated_1c8ba66e.png",
  ramses: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/4632d4d5b_generated_3bec0ee1.png",
  valkyrie: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/b0390d253_generated_8b649d4b.png",
  oakley: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/eb8358fa3_generated_fa7c374d.png",
  krabulon: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/b39348496_generated_f61949de.png",
  fernando: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/f527340fc_generated_135d8249.png",
  machine_whisperer: "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/5e3516c6e3e626af084eba21bdced35c_MachineWhisperer.png",
  captain_redfoot: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/e0743623d_generated_2cb097d0.png",
  insectus: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/06b311c98_generated_6782c1c9.png",
  olaf: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/cb670ec4f_generated_de931f7d.png",
  major_dan: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/a724e4737_generated_51342518.png",
  shank: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/3b12a4f08_generated_7069c7ec.png",
  ambrosia: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/be565dd98_generated_d5e06a03.png",
  bite_bite: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/a03974ae5_generated_b59e7437.png",
  blood_moon: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/9791a716b_generated_65024801.png",
  frost: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/c6f895abd_generated_db3c2aea.png",
  henry: "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/c5304cddc7211e100c4933cc5600686c_Henry.png",
  grigri: grigriSpriteUrl,
  irina: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/dc19f74eb_generated_73524a99.png",
  lord_of_extinction: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/528248000_generated_288ace09.png",
  maggie: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/6a5fe28c6_generated_8c6bee5f.png",
  moji: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/ba6bc711c_generated_c48bcf24.png",
  hex: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/978d0fa33_generated_4cc08899.png",
  lantern_keeper: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/ca23dcb47_generated_4bd1e819.png",
  luminara: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/2b1c0b5b6_generated_cd1fee6a.png",
  max_fenrir: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/0801497e7_generated_5596ef28.png",
  old_man_jenkins: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/c4f39fd27_generated_87f44e36.png",
  monk_clazo: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/cf249f855_generated_dc9fdefa.png",
  rudy: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/7ea32cdd6_generated_57562ed4.png",
  senshi: "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/c835349dfb95ea3e7f909fbcaf3c9365_Senshi.webp",
  the_inspector: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/b4903521e_generated_0b307a3f.png",
  turtinator: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/1da528606_generated_0957387d.png",
  swift_arrow: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/e220ca49b_generated_43c9e166.png",
  traitor_joe: "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/f94c34ad51c94ae47396df45a8d31c1a_TraitorJoe.png",
  upgrade_master: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/7ef1f8d2b_generated_b978df3a.png",
  uno: unoSpriteUrl,
  architect: "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/c96523155b12f3cd2efd79af4c59d3f8_Architect2.png"
};

// Irina rides her War Elephant while the elephant still has HP — the board and
// her card switch to this art, and back to her own sprite once it collapses.
export const IRINA_ELEPHANT_ART =
  "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/b53413173_generated_2f4e59ea.png";

// Oakley's summoned flowers on the board
export const FLOWER_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/ec1262e9851add5ce9ba830403f42f24_OakleyFlower.png";

// Lantern Keeper's tactical lantern on the board
export const LANTERN_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/ad7cda858fa36d7ca7b41c482b506bef_LanternKeeperLantern.png";

// Hex's tactical totem on the board
export const HEX_TOTEM_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/c469488a237bf0513ec1850df69d7455_HexTotem.png";

// Swift Arrow's campfire on the board
export const CAMPFIRE_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/5845760587df52112b31328b6e5ad805_SwiftArrowCampfire.png";

// Olaf's sprite while he sleeps after his ultimate
export const OLAF_SLEEP_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/cddb8311cee4b6583088aa9116b90c67_OlafSleeping.png";

// Insectus's sprite while his Cocoon is active
export const COCOON_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/8d8e746725bd24dc3e349cb9e5e54cd8_InsectusCocoon.webp";

// Max Fenrir's ultimate turns him into this werewolf
export const FENRIR_WEREWOLF_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/ac44e68f1c76460179dc18d4a6f8f675_FenrirWerewolf.webp";

// summon sprites, keyed by the summon's summonKey
export const SUMMON_ART = {
  attack_dog: "https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/e1a8a5689_generated_13144b49.png",
  celestial_guardian:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/66eecfe88b0d255f0142c810000d6775_CelestialGuardian.png",
  celestial_warden:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/d1b66980495e1e1a6bbd21446642fd22_CelestialWarden.png",
  sentry_1:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/7c23065acffdd9cbab90276991148ca0_Sentry1.png",
  sentry_2:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/1979e4d7739d2a3bc48684726cb21715_Sentry2.png",
  blizzard_buddy:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/ea0dda4c5585d9f3202dc549359841af_FrostGolem.png",
  skeleton_pirate:
    "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/1e03c8595db5b064ca1c10474c4b39b2_SkeletonPirate.png"
};

export const heroArt = (def) => (def ? SPRITE_ART[def.id] || def.art || null : null);

// the art a piece should show right now (Irina changes while she rides)
export function pieceArt(state, piece) {
  if (!piece) return null;
  if (piece.kind === "summon") return SUMMON_ART[piece.summonKey] || null;
  const def = heroDef(state, piece);
  if (!def) return null;
  if (def.id === "irina" && ((piece.flags || {}).elephantHp || 0) > 0) return IRINA_ELEPHANT_ART;
  if (def.id === "max_fenrir" && (piece.flags || {}).werewolf) return FENRIR_WEREWOLF_ART;
  if (def.id === "olaf" && (piece.flags || {}).sleeping) return OLAF_SLEEP_ART;
  if (def.id === "insectus" && hasEff(piece, "invuln")) return COCOON_ART;
  return heroArt(def);
}

export const isSprite = (def) => !!(def && (SPRITE_ART[def.id] || def.sprite));

export function hasEff(piece, kind) {
  return (piece.effects || []).some((e) => e.kind === kind);
}

// upgrade-driven movement (running shoes, juggernaut, adrenaline rush)
export function upgradeMoveBonus(piece) {
  if (!piece || piece.kind !== "hero") return 0;
  const has = (id) => (piece.upgrades || []).includes(id);
  let m = 0;
  if (has("running_shoes")) m += 2;
  if (has("juggernaut")) m -= 1;
  if (has("adrenaline_rush")) m += piece.hp > piece.maxHp / 2 ? 1 : 3;
  return m;
}

// upgrade-driven basic ****** range (Longshot)
export function upgradeRangeBonus(piece) {
  if (!piece || piece.kind !== "hero") return 0;
  return (piece.upgrades || []).includes("longshot") ? 2 : 0;
}

// effective armor: armor upgrades + Turtinator's shell + armor effects
export function effArmor(state, piece) {
  if (!piece || piece.kind !== "hero") return (piece && piece.armor) || 0;
  let a = piece.armor || 0;
  const has = (id) => (piece.upgrades || []).includes(id);
  const count = (piece.upgrades || []).length;
  if (has("big_boned")) a += 2;
  if (has("cub_scout")) a += count;
  if (has("eagle_scout")) a += count;
  // As Stubborn as an Ox: with Hex on the team the shared pool decides
  const hexPool = Object.values(state.heroes).find((h) => h.alive && h.playerId === piece.playerId && h.defId === "hex");
  if (has("stubborn_ox") && (hexPool ? hexPool.hp < hexPool.maxHp / 2 : piece.hp < piece.maxHp / 2)) a += 3;
  Object.values(state.heroes).forEach((h) => {
    // a character still waiting to be placed has no square yet — no aura applies
    if (piece.pos && h.alive && h.pos && h.defId === "turtinator" && h.playerId === piece.playerId && h.id !== piece.id && cheb(h.pos, piece.pos) <= 2) a += 2;
  });
  (piece.effects || []).forEach((e) => {
    if (e.kind === "armorAdd") a += e.value;
  });
  return a;
}

export function effMovement(state, piece) {
  let m = piece.movement;
  if (piece.kind === "hero") {
    const valk = Object.values(state.heroes).find(
      (h) => h.alive && h.defId === "valkyrie" && h.playerId === piece.playerId && h.id !== piece.id
    );
    if (valk) m += 1;
    m += upgradeMoveBonus(piece);
  }
  (piece.effects || []).forEach((e) => {
    if (e.kind === "moveAdd") m += e.value;
  });
  (piece.effects || []).forEach((e) => {
    if (e.kind === "moveMult") m = Math.ceil(m * e.value);
  });
  return Math.max(0, m);
}

// Summons act on their own rules: unless their stats grant action points (the
// sentries), a summon gets one move and one basic ****** each turn.
export function summonTurnReady(piece) {
  if (!piece || piece.kind !== "summon") return null;
  if (piece.actions != null) {
    return { move: piece.actionsLeft >= 1, attack: piece.actionsLeft >= 1 && !piece.basicAttackUsed, points: true };
  }
  return { move: !(piece.movesUsed > 0), attack: !piece.basicAttackUsed, points: false };
}

// how a character's remaining turn budget reads in the UI
export function apLabel(piece) {
  const ready = summonTurnReady(piece);
  if (ready && !ready.points) return "1 move + 1 attack";
  return `${piece.actionsLeft} AP`;
}

export function effRange(state, piece) {
  if (piece.kind === "summon") return piece.range;
  let r = piece.range;
  const swift = Object.values(state.heroes).find(
    (h) => h.alive && h.defId === "swift_arrow" && h.playerId === piece.playerId && h.id !== piece.id
  );
  if (swift) r += 1;
  r += upgradeRangeBonus(piece);
  (state.objects || []).forEach((o) => {
    if (o.type === "lantern" && o.playerId === piece.playerId && piece.pos && cheb({ x: o.x, y: o.y }, piece.pos) <= 2) r += 3;
  });
  (piece.effects || []).forEach((e) => {
    if (e.kind === "rangeInf") r = 999;
    if (e.kind === "rangeAdd") r += e.value;
  });
  return r;
}

export function ultCost(state, piece) {
  const def = heroDef(state, piece);
  let cost = def.ultimate.cooldown;
  const insp = Object.values(state.heroes).some(
    (h) => h.alive && h.defId === "the_inspector" && h.playerId === piece.playerId && h.id !== piece.id
  );
  if (insp) cost = Math.max(1, cost - 1);
  const discount = (piece.flags && piece.flags.ultDiscount) || 0;
  if (discount) cost = Math.max(1, cost - discount);
  // Prodigy: ultimate cooldown reduced by 1
  if ((piece.upgrades || []).includes("prodigy")) cost = Math.max(1, cost - 1);
  return cost;
}

export function buildingAt(state, x, y) {
  return (state.buildings || []).some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h);
}

export function wallAt(state, x, y) {
  return (state.objects || []).find((o) => o.type === "wall" && o.squares.some((q) => q.x === x && q.y === y)) || null;
}

export function coalsAt(state, x, y) {
  return (
    (state.objects || []).find(
      (o) => o.type === "coals" && x >= o.x && x < o.x + (o.w || 5) && y >= o.y && y < o.y + (o.h || 5)
    ) || null
  );
}

// destructible placed objects (totems, lanterns, flowers)
export function objAt(state, x, y) {
  return (
    (state.objects || []).find((o) => ["totem", "lantern", "flower"].includes(o.type) && o.x === x && o.y === y) || null
  );
}

// buildings or Grigri's walls meeting at a corner close the diagonal gap
export function cornerGap(state, px, py, nx, ny) {
  const dx = nx - px;
  const dy = ny - py;
  if (!dx || !dy || Math.abs(dx) !== 1 || Math.abs(dy) !== 1) return false;
  const blocked = (x, y) => buildingAt(state, x, y) || !!wallAt(state, x, y);
  return blocked(px + dx, py) && blocked(px, py + dy);
}

export function losBlocked(state, from, to, ignoreTerrain) {
  let x0 = from.x;
  let y0 = from.y;
  const x1 = to.x;
  const y1 = to.y;
  const dx = Math.abs(x1 - x0);
  const dy = Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx - dy;
  while (!(x0 === x1 && y0 === y1)) {
    const e2 = 2 * err;
    const px = x0;
    const py = y0;
    if (e2 > -dy) {
      err -= dy;
      x0 += sx;
    }
    if (e2 < dx) {
      err += dx;
      y0 += sy;
    }
    // a diagonal step squeezes through the corner shared by the two squares
    // either side of it: two buildings meeting at that corner close the gap
    if (!ignoreTerrain && cornerGap(state, px, py, x0, y0)) return true;
    if (x0 === x1 && y0 === y1) break;
    if (!ignoreTerrain && (buildingAt(state, x0, y0) || wallAt(state, x0, y0))) return true;
  }
  return false;
}

// BFS of legal single-step movement (diagonals cost the same as straight
// steps, passes through characters, blocked by buildings/walls unless
// underground; Senshi wraps across edges).
export function reachable(state, piece, underground) {
  const freebie = !!(piece.flags && (piece.flags.freeMove > 0 || piece.flags.scaredyMove));
  const summonReady = summonTurnReady(piece);
  const canMove = summonReady ? summonReady.move : piece.actionsLeft >= 1 || freebie;
  const budget = canMove ? effMovement(state, piece) : 0;
  const startKey = k(piece.pos.x, piece.pos.y);
  const map = { [startKey]: { x: piece.pos.x, y: piece.pos.y, parentKey: null } };
  if (budget < 1) return { budget: 0, map };
  const senshi = piece.kind === "hero" && piece.defId === "senshi";
  const lock = (piece.effects || []).find((e) => e.kind === "zoneLock");
  const zoeZones = state.zoeZones || [];
  // how many single steps the route already stored for a square takes
  const chainLen = (key) => {
    let n = 0;
    let cur = map[key];
    while (cur && cur.parentKey) {
      n++;
      cur = map[cur.parentKey];
    }
    return n;
  };
  // Safe squares are searched first and Zones of Extinction only afterwards, so
  // a diagonal step between two safe zones never routes through the extinction
  // zones that meet at that corner.
  const walk = (avoidZoe) => {
    const dist = { [startKey]: 0 };
    const queue = [{ x: piece.pos.x, y: piece.pos.y }];
    while (queue.length) {
      const cur = queue.shift();
      const d = dist[k(cur.x, cur.y)];
      if (d >= budget) continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([dx, dy]) => {
        let nx = cur.x + dx;
        let ny = cur.y + dy;
        if (senshi) {
          nx = (nx + BOARD_W) % BOARD_W;
          ny = (ny + BOARD_H) % BOARD_H;
        }
        const nk = k(nx, ny);
        if (dist[nk] !== undefined) return;
        if (!inB(nx, ny)) return;
        if (lock && zoneAt(nx, ny) !== lock.zone) return;
        if (!underground && (buildingAt(state, nx, ny) || wallAt(state, nx, ny))) return;
        if (!underground && cornerGap(state, cur.x, cur.y, nx, ny)) return;
        if (avoidZoe && zoeZones.includes(zoneAt(nx, ny))) return;
        dist[nk] = d + 1;
        // the stored route may be the longer safe one, so only keep a square the
        // move can still pay for
        if (!map[nk] && chainLen(k(cur.x, cur.y)) + 1 <= budget) map[nk] = { x: nx, y: ny, parentKey: k(cur.x, cur.y) };
        if (!map[nk]) return;
        queue.push({ x: nx, y: ny });
      });
    }
  };
  walk(true);
  walk(false);
  delete map[startKey];
  return { budget, map };
}

export function buildPath(map, destKey) {
  const path = [];
  let cur = map[destKey];
  while (cur && cur.parentKey) {
    path.unshift({ x: cur.x, y: cur.y });
    cur = map[cur.parentKey];
  }
  return path;
}

export function attackTargets(state, piece) {
  const def = heroDef(state, piece);
  const moji = def && def.id === "moji";
  // Rule Breaker ignores anything that protects a character from being attacked
  const ruleBreaker = (piece.upgrades || []).includes("rule_breaker");
  const range = effRange(state, piece);
  const out = [];
  allPieces(state).forEach((t) => {
    if (t.playerId === piece.playerId) return;
    if (t.kind === "hero" && t.underground) return;
    if (!ruleBreaker && hasEff(t, "invisible")) return;
    if (!ruleBreaker && hasEff(t, "baImmune")) return;
    if (cheb(piece.pos, t.pos) > range) return;
    if (!moji && losBlocked(state, piece.pos, t.pos, false)) return;
    out.push(t);
  });
  const wallKeys = [];
  (state.objects || []).forEach((o) => {
    if (o.type !== "wall") return;
    const center = o.squares[0];
    if (cheb(piece.pos, center) <= range && (!moji ? !losBlocked(state, piece.pos, center, false) : true)) {
      o.squares.forEach((q) => wallKeys.push(q));
    }
  });
  const objects = [];
  (state.objects || []).forEach((o) => {
    if (!["totem", "lantern", "flower"].includes(o.type)) return;
    if (o.playerId === piece.playerId) return; // you cannot attack your own placed objects
    if (cheb(piece.pos, { x: o.x, y: o.y }) <= range && (moji || !losBlocked(state, piece.pos, { x: o.x, y: o.y }, false))) {
      objects.push(o);
    }
  });
  return { targets: out, wallKeys, objects };
}

export function punchTargets(state, piece) {
  return allPieces(state).filter((t) => {
    if (t.playerId === piece.playerId) return false;
    if (cheb(piece.pos, t.pos) > 1) return false;
    if (t.kind === "hero" && t.underground) return false;
    if (hasEff(t, "invisible")) return false;
    const d = t.kind === "hero" ? heroDef(state, t) : null;
    if (d && d.id === "rudy") return false; // cannot be punched
    return true;
  });
}

export function initials(name) {
  const words = name.split(" ").filter(Boolean);
  if (words.length >= 2) return words.map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

// basic ****** damage the way Henry's passive compares it (fixed value or dice
// average, plus every basic-attack bonus on the piece)
export function baValue(piece) {
  if (!piece || !piece.baDamage) return 0;
  const base =
    piece.baDamage.type === "fixed"
      ? piece.baDamage.value
      : Math.floor(piece.baDamage.count * 3.5) * (piece.baDamage.mult || 1);
  return base + (piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0);
}

export function baLabel(piece) {
  const b = piece.baDamage;
  if (!b) return "—";
  if (b.type === "dice") return b.count > 1 ? `${b.count} dice${b.mult && b.mult > 1 ? " x" + b.mult : ""}` : `dice x${b.mult || 1}`;
  return String(b.value + ((piece.effects || []).filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0)));
}

// ---------------------------------------------------------------- status badges

const STATUS = {
  invisible: { label: "Invisible", cls: "bg-slate-700 text-white" },
  invuln: { label: "Invulnerable", cls: "bg-amber-500 text-black" },
  baImmune: { label: "Shielded", cls: "bg-blue-600 text-white" },
  splitShield: { label: "Split Shield", cls: "bg-sky-500 text-white" },
  abilityLock: { label: "Silenced", cls: "bg-purple-700 text-white" },
  stun: { label: "Stunned", cls: "bg-yellow-500 text-black" },
  curse: { label: "Cursed", cls: "bg-green-800 text-white" },
  cursedGround: { label: "Cursed Ground", cls: "bg-green-900 text-white" },
  zoneLock: { label: "Zone-Locked", cls: "bg-red-800 text-white" },
  banBA: { label: "Blade Bound", cls: "bg-rose-700 text-white" },
  focus: { label: "Focus Fire", cls: "bg-orange-600 text-white" },
  vuln: { label: "Sigil of Death", cls: "bg-rose-900 text-white" },
  baX2: { label: "2× BA", cls: "bg-emerald-600 text-white" },
  baHalf: { label: "½ Damage", cls: "bg-stone-500 text-white" }
};

export function statuses(piece, state) {
  const out = [];
  const seen = new Set();
  (piece.effects || []).forEach((e) => {
    const s = STATUS[e.kind];
    if (s && !seen.has(e.kind)) {
      seen.add(e.kind);
      out.push(s);
    }
  });
  const flags = piece.flags || {};
  if (state && piece.kind === "hero") {
    const marked = Object.values(state.heroes).some((h) => h.alive && h.flags && h.flags.markedId === piece.id);
    if (marked && !seen.has("marked")) out.push({ label: "Marked", cls: "bg-orange-700 text-white" });
  }
  if (state && piece.kind === "hero") {
    // markers for the heroes other abilities watch
    if (flags.shrineImmune) out.push({ label: "Shrine", cls: "bg-amber-600 text-white", mark: "shrine" });
    if (flags.guardianId) out.push({ label: "Guarded", cls: "bg-cyan-700 text-white" });
    if (flags.elephantHp > 0) out.push({ label: `War Elephant ${flags.elephantHp}hp`, cls: "bg-amber-800 text-white" });
    if (piece.itemId) out.push({ label: "Item: " + (piece.itemId === "vegetable" ? "Vegetable" : piece.itemId), cls: "bg-lime-700 text-white" });
    const enemies = Object.values(state.heroes).filter((h) => h.alive && h.playerId !== piece.playerId);
    const henryNear = Object.values(state.heroes).some((h) => h.alive && h.defId === "henry" && h.playerId !== piece.playerId);
    if (henryNear && enemies.length) {
      const topHp = Math.max(...enemies.map((e) => e.hp));
      const topBa = Math.max(...enemies.map(baValue));
      if (piece.hp === topHp) out.push({ label: `Top HP ${piece.hp}`, cls: "bg-orange-700 text-white" });
      if (baValue(piece) === topBa) out.push({ label: `Top BA ${baValue(piece)}`, cls: "bg-orange-600 text-white" });
    }
  }
  if (state && piece.kind === "hero" && (piece.upgrades || []).includes("rival")) {
    const rv = state.heroes[flags.rivalId];
    out.push({ label: rv ? `Rival: ${rv.name}` : "Rival: none", cls: "bg-fuchsia-800 text-white" });
  }
  if (state && piece.kind === "hero") {
    const hunters = Object.values(state.heroes).filter(
      (h) => h.alive && h.playerId !== piece.playerId && (h.upgrades || []).includes("rival") && h.flags && h.flags.rivalId === piece.id
    );
    if (hunters.length) out.push({ label: "Their Rival +3", cls: "bg-fuchsia-600 text-white" });
  }
  if (flags.frenzy) out.push({ label: "Frenzy", cls: "bg-red-600 text-white" });
  if (flags.sleeping) out.push({ label: "Deep Sleep", cls: "bg-indigo-500 text-white" });
  if (flags.freeMove > 0 || flags.scaredyMove) out.push({ label: "Free Move", cls: "bg-teal-600 text-white" });
  if (flags.lastStand > 0) out.push({ label: "Last Stand ×" + flags.lastStand, cls: "bg-red-700 text-white" });
  return out;
}

// ---------------------------------------------------------------- ability targeting config for the 2026 roster
// t/u = tactical/ultimate targeting; null = fires immediately (no target),
// "hidden" = no button (reactive/passive-only).

export const ABILITY_UI = {
  camo: {
    t: { mode: "enemy", range: 10, label: "Tongue Grab: pull an enemy next to you (10R)" },
    u: { mode: "ally", range: 999, label: "Cloak Ally: pick an ally to turn invisible" }
  },
  ian: {
    t: { mode: "sprint", label: "Sprint: click a square EXACTLY 10 spaces away (straight or diagonal)" },
    u: { mode: "enemy", range: 10, label: "Stunning Blow: pick a target (10R)" }
  },
  crazy_eyes: {
    t: { mode: "enemy", range: 1, label: "Curse of Wasting: pick a target (1R)" },
    u: null
  },
  rudy: {
    t: { mode: "ally", range: 999, includeSelf: true, label: "Bulwark: shield yourself or an ally" },
    u: null
  },
  the_inspector: {
    t: null,
    u: { mode: "pos", range: 8, label: "Flashbang: pick the impact square (8R)" }
  },
  major_dan: {
    t: { mode: "ally", range: 999, includeSelf: true, label: "Split Shield: shield yourself or an ally" },
    u: null
  },
  frost: { t: null, u: null },
  irina: { t: null, u: null },
  swift_arrow: {
    t: { mode: "enemy", range: 10, label: "Triple Shot: pick a target (10R) — triple basic ****** damage" },
    u: { mode: "pos", range: 1, label: "Campfire: build it within 1 square of Swift Arrow — teammates teleport to it for 1 AP" }
  },
  old_man_jenkins: {
    t: { mode: "ally", range: 999, includeSelf: true, label: "Fresh Vegetable: give a vegetable item (+4 HP when they choose to eat it)" },
    u: null
  },
  apollo: { t: "hidden", u: { mode: "enemy", range: 1, label: "Wrestling Takedown: pick an adjacent hero" } },
  telly: {
    t: { mode: "pos", range: 7, label: "Short Hop: click a square within 7" },
    u: { mode: "any", range: 11, label: "Warp Beam: pick any character (11R) — then choose where they reappear" }
  },
  krabulon: {
    t: { mode: "pos", range: 10, previewSplash: 1, label: "Water Wave: pick the center of the 3×3 wave (10R), then choose the direction" },
    u: { mode: "pos", range: 8, previewSplash: 1, label: "Whirlpool: pick where it spawns (8R) — enemies within 5 take 5 and are pulled in" }
  },
  c137: {
    t: { mode: "pos", range: 4, previewSplash: 2, label: "Grenade: pick where it lands (4R) — 13 damage to everyone within 2 spaces" },
    u: { mode: "enemy", range: 10, label: "Dice Cannon: pick a target (10R)" }
  },
  machine_whisperer: {
    t: { mode: "pos", range: 1, label: "Deploy Sentry: click a square within 1 space of the Machine Whisperer" },
    u: null
  },
  oakley: {
    t: { mode: "pos", range: 1, label: "Plant Flower: click a square within 1 space of Oakley" },
    u: null
  },
  hex: {
    t: { mode: "pos", range: 1, label: "Totem: place it within 1 space of Hex" },
    u: { mode: "enemy", range: 999, label: "Possession: pick any enemy hero anywhere and act 4 times as them" }
  },
  senshi: {
    t: { mode: "pos", range: 5, label: "Smoke Bomb: pick the center square (5R)" },
    u: "hidden"
  },
  ambrosia: {
    t: { mode: "enemy", range: 999, label: "Blade Bind: pick an enemy hero" },
    u: { mode: "enemy", range: 999, label: "Wither: pick an enemy hero" }
  },
  insectus: { t: null, u: null },
  henry: {
    t: { mode: "enemy", range: 999, label: "Mark Target: pick an enemy hero" },
    u: null
  },
  captain_redfoot: {
    t: { mode: "enemy", range: 8, label: "Cutlass Slash: pick a target (8R)" },
    u: null
  },
  lord_of_extinction: { t: null, u: null },
  turtinator: {
    t: { mode: "enemy", range: 20, label: "Snipe: pick a target (20R)" },
    u: null
  },
  luminara: {
    t: { mode: "ally", range: 999, includeSelf: true, label: "Celestial Guardian: pick the hero it protects — it absorbs their damage (8 HP)" },
    u: null
  },
  max_fenrir: { t: null, u: null },
  bite_bite: { t: null, u: null },
  // Event Cancel is automatic; the button only shows how close it is to ready.
  uno: { t: "readiness", u: null },
  traitor_joe: { t: null, u: null },
  lantern_keeper: {
    t: { mode: "pos", range: 1, label: "Place Lantern: pick a square within 1" },
    u: null
  },
  olaf: {
    t: { mode: "throw", label: "Throw: pick a character within 1 space" },
    u: null
  },
  blood_moon: {
    t: { mode: "enemy", range: 10, label: "Grave Pull: drag an enemy 4 spaces toward you (10R)" },
    u: { mode: "enemy", range: 999, label: "Cursed Ground: pick an enemy hero" }
  },
  architect: {
    t: { mode: "building", label: "Architect's Advantage: stand next to a building, click ANOTHER building, then pick the square to step out on" },
    u: { mode: "building", range: 8, label: "Blueprint Migration: click a building within 8 spaces, then drop it within 5 squares — or past the edge to shove it off the board" }
  }
};

// hero-specific extra action buttons (passive-powered).
// target = null fires immediately; otherwise a targeting mode is entered.
export const EXTRAS = {
  // Upgrade Master's Gauntlet of Advancement is chosen when an upgrade is
  // equipped to him, so he has no extra action button of his own.
  old_man_jenkins: {
    key: "eatVegetable",
    label: (p) => `Eat Vegetable +4 (${(p.flags && p.flags.vegetable) || 0})`,
    enabled: (p) => (p.flags && p.flags.vegetable) > 0,
    target: null
  },
  irina: {
    key: "irinaSteal",
    label: () => "Pickpocket",
    enabled: (p) => !(p.flags && p.flags.stealUsed),
    target: { mode: "enemy", range: 999, label: "Pickpocket: pick any enemy hero with an upgrade" }
  },
  ambrosia: {
    key: "ambrosiaHeal",
    label: () => "Heal Ally +2",
    enabled: (p) => !p.basicAttackUsed && p.actionsLeft > 0,
    target: { mode: "ally", range: 999, includeSelf: false, label: "Versatile Strike: pick a teammate to heal +2" }
  },
  senshi: {
    key: "senshiReturn",
    label: () => "Shadow Return",
    enabled: (p, state) => p.actionsLeft === 0 && p.ultimateTokens >= ultCost(state, p) && !p.ultimateUsed,
    target: null
  }
};