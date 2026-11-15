import { createGame, applyAction } from "./base44/shared/skleggle/engine.js";

const P0 = ["rudy", "henry", "maggie"];
const P1 = ["frost", "moji", "grigri"];

function boot() {
  let s = createGame({ players: [{ name: "A", color: "#DC2626" }, { name: "B", color: "#2563EB" }], zoeCards: 0 });
  const step = (a) => {
    const r = applyAction(s, a);
    if (!r.ok) throw new Error("step failed: " + JSON.stringify(a).slice(0, 120) + " -> " + r.error);
    s = r.state;
    return s;
  };
  const tryStep = (a) => {
    const r = applyAction(s, a);
    if (r.ok) s = r.state;
    return r;
  };
  step({ type: "rollFirstDraft", playerId: "p0" });
  const pools = { p0: [...P0], p1: [...P1] };
  while (s.phase === "draft") {
    const who = s.draft.order[s.draft.pickNo];
    step({ type: "draftPick", playerId: who, defId: pools[who].shift() });
  }
  const free = [];
  for (let x = 0; x < 24; x++)
    for (let y = 0; y < 16; y++)
      if (!s.buildings.some((b) => x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)) free.push([x, y]);
  let i = 0;
  while (s.phase === "placement") {
    const hh = s.heroes[s.placement.sequence[s.placement.index]];
    step({ type: "placeHero", playerId: hh.playerId, x: free[i][0], y: free[i][1] });
    i++;
  }
  return {
    get s() {
      return s;
    },
    set s(v) {
      s = v;
    },
    step,
    tryStep
  };
}

const h = (s, defId) => Object.values(s.heroes).find((x) => x.alive && x.defId === defId);
const checks = [];
const check = (name, ok, extra) => {
  checks.push({ name, ok });
  console.log((ok ? "PASS  " : "FAIL  ") + name + (extra && !ok ? "  [" + extra + "]" : ""));
};

const ctx = boot();
let s = ctx.s;

// ---- A: Double Strike grants a second basic attack
{
  const rudy = h(s, "rudy");
  const frost = h(s, "frost");
  const moji = h(s, "moji");
  rudy.upgrades.push("double_strike");
  rudy.actionsLeft = 4;
  rudy.flags.baCount = 0;
  const spot = rudy.pos;
  frost.pos = { x: spot.x + 1, y: spot.y };
  moji.pos = { x: spot.x, y: spot.y + 1 };
  const cur = s.players[s.turn.playerIndex].id;
  if (cur !== "p0") {
    ctx.step({ type: "skipDraw", playerId: cur });
    ctx.step({ type: "endTurn", playerId: cur });
  }
  ctx.step({ type: "skipDraw", playerId: "p0" });
  s = ctx.s;
  const first = ctx.tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: rudy.id, targetKind: "hero", targetId: frost.id });
  check("double strike: first attack lands", first.ok, first.error);
  s = first.state;
  const second = ctx.tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: rudy.id, targetKind: "hero", targetId: moji.id });
  check("double strike: second attack allowed", second.ok, second.error);
  s = second.state;
  const third = ctx.tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: rudy.id, targetKind: "hero", targetId: frost.id });
  check("double strike: third attack refused", !third.ok);
}

// ---- B: Overcharged lets an ultimate fire short of tokens
{
  const henry = h(s, "henry");
  henry.upgrades.push("overcharged");
  henry.ultimateTokens = 0;
  henry.ultimateUsed = false;
  henry.actionsLeft = 4;
  const res = ctx.tryStep({ type: "ultimate", playerId: "p0", pieceKind: "hero", pieceId: henry.id, targetKind: "hero", targetId: h(s, "grigri").id });
  const err = res.error || "";
  check("overcharged: token gate does not block the ultimate", !/Not enough tokens/.test(err), err);
}

// ---- C: Greed offers the fallen hero's upgrades
{
  const henry = h(s, "henry");
  const frost = h(s, "frost");
  henry.upgrades.push("greed");
  frost.upgrades = ["longshot"];
  frost.hp = 1;
  frost.pos = { x: henry.pos.x + 1, y: henry.pos.y };
  const res = ctx.tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: henry.id, targetKind: "hero", targetId: frost.id });
  s = res.state;
  const pc = s.pendingChoice;
  check("greed: a choice is offered on the kill", !!pc && pc.meta && pc.meta.about === "greed", JSON.stringify(pc && pc.meta));
  if (pc && pc.meta && pc.meta.about === "greed") {
    const idx = pc.options.findIndex((o) => o.label === "Longshot");
    const pick = ctx.tryStep({ type: "chooseOption", playerId: "p0", choiceKey: pc.options[idx === -1 ? 0 : idx].key });
    s = pick.state;
    const after = s.heroes[henry.id];
    check("greed: the chosen upgrade is taken", (after.upgrades || []).includes("longshot"), JSON.stringify(after.upgrades));
  }
}

// ---- D: Blood Bounty is claimed by the first kill, whoever drew it
{
  s.bloodBountyTeam = "p1";
  const henry = h(s, "henry");
  const moji = h(s, "moji");
  moji.hp = 1;
  moji.pos = { x: henry.pos.x + 1, y: henry.pos.y };
  henry.actionsLeft = 3;
  henry.basicAttackUsed = false;
  henry.flags.baCount = 0;
  const res = ctx.tryStep({ type: "basicAttack", playerId: "p0", pieceKind: "hero", pieceId: henry.id, targetKind: "hero", targetId: moji.id });
  s = res.state;
  const logged = (s.log || []).some((e) => /Blood Bounty is claimed/.test(e.text));
  check("blood bounty: claimed by the killing team", logged && !s.bloodBountyTeam, "logged=" + logged + " team=" + s.bloodBountyTeam);
  if (s.pendingChoice) {
    const pc = s.pendingChoice;
    s = ctx.tryStep({ type: "chooseOption", playerId: pc.playerId, choiceKey: pc.options[0].key }).state;
  }
}

// ---- E: You're Not Done Yet raises a full character with its tokens
{
  const henry = h(s, "henry");
  const dead = Object.values(s.heroes).find((x) => !x.alive && x.defId === "frost");
  henry.items = ["not_done_yet"];
  henry.actionsLeft = 4;
  const before = Object.keys(s.heroes).length;
  const res = ctx.tryStep({ type: "useItem", playerId: "p0", pieceId: henry.id, itemId: "not_done_yet", targetId: dead.id });
  s = res.state;
  const zombie = Object.values(s.heroes).find((x) => x.alive && x.flags && x.flags.zombieOf === dead.id);
  const tokens = (dead.flags && dead.flags.deathTokens) || {};
  check("not done yet: the zombie is a full character", !!zombie && Object.keys(s.heroes).length === before + 1, res.error);
  if (zombie) {
    check("not done yet: keeps its hero definition", zombie.defId === dead.defId);
    check(
      "not done yet: inherits the tokens it died with",
      zombie.tacticalTokens === (tokens.tactical || 0) && zombie.ultimateTokens === (tokens.ultimate || 0),
      JSON.stringify({ zombie: [zombie.tacticalTokens, zombie.ultimateTokens], tokens })
    );
    const tac = ctx.tryStep({ type: "tactical", playerId: "p0", pieceKind: "hero", pieceId: zombie.id, targetKind: "hero", targetId: h(s, "grigri") ? h(s, "grigri").id : henry.id });
    check("not done yet: its tactical is usable", !/Summons have no abilities/.test(tac.error || ""), tac.error);
    s = tac.state;
  }
}

// ---- F: Gravitational Fluctuations lasts the drawer's full round
{
  s.deck = (s.deck || []).filter((c) => c !== "grav_fluctuations");
  s.deck.push("grav_fluctuations");
  s.turn = { playerIndex: 0, step: "draw" };
  s.pendingChoice = null;
  s = ctx.tryStep({ type: "drawCards", playerId: "p0" }).state;
  const aliveHeroes = Object.values(s.heroes).filter((x) => x.alive);
  const shifted = aliveHeroes.filter((x) => x.movement !== 3);
  const tagged = aliveHeroes.filter((x) => (x.effects || []).some((e) => e.kind === "moveAdd"));
  check("gravity: shifts every hero whose movement is not 3", tagged.length === shifted.length, `${tagged.length}/${shifted.length}`);
  check("gravity: keyed to the drawer's next turn", tagged.every((x) => (x.effects || []).some((e) => e.kind === "moveAdd" && e.untilOwnTurnStartOf === "p0")));
  if (s.pendingChoice) s = ctx.tryStep({ type: "chooseOption", playerId: s.pendingChoice.playerId, choiceKey: "discard" }).state;
  s = ctx.tryStep({ type: "endTurn", playerId: "p0" }).state;
  s = ctx.tryStep({ type: "skipDraw", playerId: "p1" }).state;
  s = ctx.tryStep({ type: "endTurn", playerId: "p1" }).state;
  const still = Object.values(s.heroes).filter((x) => x.alive && (x.effects || []).some((e) => e.kind === "moveAdd"));
  check("gravity: lapses when the drawer's next turn begins", still.length === 0, still.length);
  while (s.pendingChoice) {
    const pc = s.pendingChoice;
    s = ctx.tryStep({ type: "chooseOption", playerId: pc.playerId, choiceKey: pc.options[pc.options.length - 1].key }).state;
  }
}

// ---- G: Swap Meet lists every enemy upgrade and steals the chosen one
{
  const rudy = h(s, "rudy");
  const grigri = h(s, "grigri");
  rudy.upgrades = ["dig_deep"];
  grigri.upgrades = ["longshot", "big_boned"];
  s.deck = (s.deck || []).filter((c) => c !== "swap_meet");
  s.deck.push("swap_meet");
  s.turn = { playerIndex: 0, step: "draw" };
  s.pendingChoice = null;
  s = ctx.tryStep({ type: "drawCards", playerId: "p0" }).state;
  let pc = s.pendingChoice;
  check("swap meet: asks which of mine trades", !!pc && pc.meta.eventId === "swap_meet" && pc.meta.step === "mine", JSON.stringify(pc && pc.meta));
  s = ctx.tryStep({ type: "chooseOption", playerId: "p0", choiceKey: rudy.id }).state;
  pc = s.pendingChoice;
  check("swap meet: asks which upgrade you give up", !!pc && pc.meta.step === "which" && pc.options.length === 1, JSON.stringify(pc && pc.meta));
  s = ctx.tryStep({ type: "chooseOption", playerId: "p0", choiceKey: "dig_deep" }).state;
  pc = s.pendingChoice;
  const labels = pc && pc.options ? pc.options.map((o) => o.label).join(" | ") : "";
  check("swap meet: lists every enemy upgrade", !!pc && pc.options.length === 2 && /Longshot/.test(labels) && /Big Boned/.test(labels), labels);
  const steal = pc.options.find((o) => /Big Boned/.test(o.label));
  s = ctx.tryStep({ type: "chooseOption", playerId: "p0", choiceKey: steal.key }).state;
  check("swap meet: takes the chosen upgrade", (s.heroes[rudy.id].upgrades || []).includes("big_boned"), JSON.stringify(s.heroes[rudy.id].upgrades));
  check("swap meet: hands over the chosen upgrade", (s.heroes[grigri.id].upgrades || []).includes("dig_deep"), JSON.stringify(s.heroes[grigri.id].upgrades));
}

const failed = checks.filter((c) => !c.ok).length;
console.log(`\n${checks.length - failed}/${checks.length} checks passed`);
process.exit(failed ? 1 : 0);