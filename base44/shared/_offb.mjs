import { createGame, applyAction } from "./skleggle/engine.js";

const seed = (s) => {
  s.players = [{ id: "p1", name: "A", color: "#f00" }, { id: "p2", name: "B", color: "#00f" }];
  s.heroes = {};
  s.summons = {};
  s.buildings = [
    { x: 0, y: 0, w: 3, h: 3 },
    { x: 19, y: 2, w: 3, h: 3 }
  ];
  s.objects = [];
  s.phase = "playing";
  s.round = 1;
  s.log = [];
  s.pendingChoice = null;
  s.pendingPos = null;
  s.turn = { playerIndex: 0, step: "actions", possession: null };
  const mk = (id, pid, x, y) => {
    s.heroes[id] = {
      id, defId: "architect", name: id, playerId: pid, hp: 30, maxHp: 30, alive: true, pos: { x, y },
      pos: { x, y }, actionsLeft: 4, actions: 4, movement: 4, range: 1, effects: [], flags: {}, upgrades: [],
      ultimateTokens: 9, ultimateUsed: false, tacticalUsed: false, baDamage: { type: "fixed", value: 3 }
    };
  };
  mk("arch", "p1", 17, 1);
  mk("foe", "p2", 20, 3);
};

const run = (label, dest) => {
  const s = createGame({ cardsPerTurn: 1, zoeCards: 0, players: [{ name: "A", color: "#f00" }, { name: "B", color: "#00f" }] });
  seed(s);
  const res = applyAction(s, { type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: "arch", pos: { x: 20, y: 3 }, dest });
  if (res.error) return console.log("---", label, "ERR", res.error);
  const n = res.state;
  console.log("---", label);
  console.log("buildings", JSON.stringify(n.buildings));
  console.log("foe alive", n.heroes.foe.alive, "pos", JSON.stringify(n.heroes.foe.pos), "hp", n.heroes.foe.hp);
  console.log((n.log || []).slice(-2).map((e) => e.text).join(" | "));
};

// partial: the 3x3 building grinds right so two columns hang off the east edge
run("partial overhang", { x: 22, y: 2 });
// full: shoved entirely past the edge
run("off the board entirely", { x: 24, y: 2 });