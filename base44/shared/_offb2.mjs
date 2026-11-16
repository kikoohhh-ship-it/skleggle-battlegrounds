import { createGame, applyAction } from "./skleggle/engine.js";

const seed = (s) => {
  s.players = [{ id: "p1", name: "A", color: "#f00" }, { id: "p2", name: "B", color: "#00f" }];
  s.heroes = {};
  s.summons = {};
  s.buildings = [
    { x: 0, y: 0, w: 3, h: 3 },
    { x: 10, y: 6, w: 3, h: 3 }
  ];
  s.objects = [];
  s.phase = "playing";
  s.round = 1;
  s.log = [];
  s.pendingChoice = null;
  s.pendingPos = null;
  s.turn = { playerIndex: 0, step: "actions", possession: null };
  s.heroes.arch = {
    id: "arch", defId: "architect", name: "Arch", playerId: "p1", hp: 30, maxHp: 30, alive: true,
    pos: { x: 9, y: 6 }, actionsLeft: 4, actions: 4, movement: 4, range: 1, effects: [], flags: {},
    upgrades: [], ultimateTokens: 9, ultimateUsed: false, tacticalUsed: false, baDamage: { type: "fixed", value: 3 }
  };
};

const s = createGame({ cardsPerTurn: 1, zoeCards: 0, players: [{ name: "A", color: "#f00" }, { name: "B", color: "#00f" }] });
seed(s);
const res = applyAction(s, { type: "ultimate", playerId: "p1", pieceKind: "hero", pieceId: "arch", pos: { x: 10, y: 6 }, offBoard: true });
if (res.error) console.log("ERR", res.error);
else {
  console.log("buildings", JSON.stringify(res.state.buildings));
  console.log(res.state.log.filter((e) => /board/.test(e.text)).map((e) => e.text).join(" | "));
}