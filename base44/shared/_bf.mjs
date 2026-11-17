import { createGame, applyAction } from "./skleggle/engine.js";

const s = createGame({ cardsPerTurn: 1, zoeCards: 0, players: [{ name: "A", color: "#f00" }, { name: "B", color: "#00f" }] });
s.players = [{ id: "p1", name: "A", color: "#f00", index: 0 }, { id: "p2", name: "B", color: "#00f", index: 1 }];
s.heroes = {};
s.summons = {};
s.buildings = [];
s.objects = [];
s.phase = "playing";
s.round = 1;
s.log = [];
s.pendingChoice = null;
s.pendingPos = null;
s.deck = [];
s.discard = [];
s.turn = { playerIndex: 0, step: "actions", possession: null };
s.heroes.a1 = {
  id: "a1", kind: "hero", defId: "camo", name: "Attacker", playerId: "p1", hp: 20, maxHp: 40, alive: true,
  pos: { x: 5, y: 5 }, actionsLeft: 4, movement: 4, range: 1, effects: [], flags: {},
  upgrades: ["battle_forged"], items: [], ultimateTokens: 9, ultimateUsed: false, tacticalUsed: false,
  basicAttackUsed: false, punchUsed: false, baTargets: [], baDamage: { type: "fixed", value: 5 }
};
s.heroes.b1 = {
  id: "b1", kind: "hero", defId: "ian", name: "Victim", playerId: "p2", hp: 4, maxHp: 20, alive: true,
  pos: { x: 6, y: 5 }, actionsLeft: 4, movement: 4, range: 1, effects: [], flags: {},
  upgrades: [], items: [], ultimateTokens: 0, ultimateUsed: false, tacticalUsed: false,
  basicAttackUsed: false, punchUsed: false, baTargets: [], baDamage: { type: "fixed", value: 5 }
};
const res = applyAction(s, { type: "basicAttack", playerId: "p1", pieceKind: "hero", pieceId: "a1", targetKind: "hero", targetId: "b1" });
console.log("err", res.error);
console.log(res.state.log.map((e) => e.text).join("\n"));
console.log("hp", res.state.heroes.a1.hp);