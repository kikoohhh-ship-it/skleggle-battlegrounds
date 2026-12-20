import React from "react";
import { Move, Sword, Grab, Zap, Star, Flame, EyeOff, Dices, Hand, HeartPulse, Undo2, FlameKindling, FlaskConical } from "lucide-react";
import { heroDef, effMovement, ultCost, ABILITY_UI, EXTRAS, summonTurnReady } from "@/lib/skleggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const EXTRA_ICONS = {
  camoVanish: EyeOff,
  mirrorDie: Dices,
  irinaSteal: Hand,
  ambrosiaHeal: HeartPulse,
  senshiReturn: Undo2
};

// items are usable once per turn — ready again at the owner's next turn
const usedThisTurn = (piece, itemId) => ((piece.flags && piece.flags.itemsUsedThisTurn) || []).includes(itemId);

// Action buttons for the selected character. mode-setting actions are handled
// by the parent page; direct actions fire immediately.
export default function ActionBar({ state, piece, busy, mode, onSetMode, onAct }) {
  const def = heroDef(state, piece);
  if (!def) {
    // summon: one move and one basic attack each turn (action points only when
    // the summon's own stats grant them)
    const ready = summonTurnReady(piece);
    return (
      <div className="flex flex-wrap gap-1.5">
        <Btn active={mode && mode.type === "move"} onClick={() => onSetMode("move")} icon={Move} label={`Move (${ready.move ? piece.movement : 0})`} disabled={!ready.move} />
        <Btn active={mode && mode.type === "attack"} onClick={() => onSetMode("attack")} icon={Sword} label="Basic Attack" disabled={!ready.attack} />
        <CampfireBtn state={state} piece={piece} mode={mode} onSetMode={onSetMode} />
      </div>
    );
  }
  const isRamses = def.id === "ramses";
  const isOakley = def.id === "oakley";
  const isSwift = def.id === "swift_arrow";
  const isGrigri = def.id === "grigri";
  const isLantern = def.id === "lantern_keeper";
  const freeBA = isRamses;
  const extraBA = (piece.flags && piece.flags.extraBA) || 0;
  // Double Strike: one extra basic ****** per turn, as a separate action
  const doubleStrike = (piece.upgrades || []).includes("double_strike") && ((piece.flags && piece.flags.baCount) || 0) < 2;
  let baBlocked;
  if (freeBA) baBlocked = false;
  else if (piece.basicAttackUsed) baBlocked = !doubleStrike && extraBA < 1;
  else baBlocked = piece.actionsLeft < 1;
  const ui = ABILITY_UI[def.id] || {};
  // Overcharged lets an ultimate fire short of tokens (paying 5 hp per missing one)
  const overcharged = (piece.upgrades || []).includes("overcharged");
  const ultReady =
    def.ultimate.cap === null ? piece.ultimateTokens >= 1 : piece.ultimateTokens >= ultCost(state, piece) || overcharged;
  const extra = EXTRAS[def.id];
  return (
    <div className="flex flex-wrap gap-1.5">
      <Btn
        active={mode && mode.type === "move" && !mode.underground}
        onClick={() => onSetMode("move")}
        icon={Move}
        label={`Move (${piece.actionsLeft >= 1 || (piece.flags && (piece.flags.freeMove > 0 || piece.flags.scaredyMove)) ? effMovement(state, piece) : 0})`}
        disabled={piece.actionsLeft < 1 && !(piece.flags && (piece.flags.freeMove > 0 || piece.flags.scaredyMove))}
      />
      {isGrigri && (
        <Btn
          active={mode && mode.type === "move" && mode.underground}
          onClick={() => onSetMode("moveUnder")}
          icon={Move}
          label="Move Underground"
          disabled={piece.actionsLeft < 1}
        />
      )}
      {/* Oakley's basic attack fires on its own at the start of his team's turn */}
      {!isOakley && (
        <Btn
          active={mode && mode.type === "attack"}
          onClick={() => onSetMode("attack")}
          icon={Sword}
          label={
            isRamses
              ? `Basic Attack (free, ${piece.baDamage.value})`
              : isSwift
                ? "Basic Attack (pick up to 3)"
                : isLantern
                  ? "Basic Attack (everyone in range)"
                  : "Basic Attack"
          }
          disabled={baBlocked}
        />
      )}
      {piece.kind === "hero" && (
        <Btn active={mode && mode.type === "punch"} onClick={() => onSetMode("punch")} icon={Grab} label="Punch" disabled={piece.actionsLeft < 1 || (piece.punchUsed && !(piece.flags && piece.flags.extraPunch > 0))} />
      )}
      {ui.t === "readiness" ? (
        <Btn
          active={piece.tacticalTokens >= def.tactical.cooldown && !piece.tacticalUsed}
          onClick={() => onSetMode("tactical")}
          icon={Zap}
          label={`${def.tactical.name}: ${piece.tacticalTokens}/${def.tactical.cooldown}${piece.tacticalTokens >= def.tactical.cooldown ? " — READY" : ""}`}
          disabled
        />
      ) : (
        ui.t !== "hidden" && (
          <Btn
            active={mode && (mode.type === "tactical" || (["abilityTarget", "allyTarget", "anyTarget", "posTarget", "sprint", "throwTarget", "throwDest"].includes(mode.type) && mode.ability === "tactical"))}
            onClick={() => onSetMode("tactical")}
            icon={Zap}
            label={`${def.tactical.name} (${piece.tacticalTokens}/${def.tactical.cooldown})`}
            disabled={piece.actionsLeft < 1 || piece.tacticalUsed || piece.tacticalTokens < def.tactical.cooldown || busy}
          />
        )
      )}
      {ui.u !== "hidden" && (
        <Btn
          active={mode && (mode.type === "ultimate" || (["abilityTarget", "allyTarget", "anyTarget", "posTarget"].includes(mode.type) && mode.ability === "ultimate"))}
          onClick={() => onSetMode("ultimate")}
          icon={Star}
          label={`${def.ultimate.name} (${def.ultimate.cap === null ? piece.ultimateTokens + " tokens" : piece.ultimateTokens + "/" + ultCost(state, piece)})`}
          disabled={piece.actionsLeft < 1 || piece.ultimateUsed || !ultReady || busy}
        />
      )}
      {def.id === "fernando" && !piece.flags.buildingBurned && (
        <Btn active={mode && mode.type === "burn"} onClick={() => onSetMode("burn")} icon={Flame} label="Burn Building (once/game)" />
      )}
      {extra && (
        <Btn
          active={mode && mode.type === "extraTarget" && mode.key === extra.key}
          onClick={() => onSetMode("extra:" + extra.key)}
          icon={EXTRA_ICONS[extra.key] || Star}
          label={extra.label(piece)}
          disabled={!extra.enabled(piece, state) || busy}
        />
      )}
      {/* Old Man Jenkins' vegetable sits in ANY hero's item slot — they choose when to eat it */}
      {def.id !== "old_man_jenkins" && (piece.flags && piece.flags.vegetable) > 0 && (
        <Btn
          onClick={() => onAct({ type: "extra", key: "eatVegetable", playerId: piece.playerId, pieceKind: "hero", pieceId: piece.id })}
          icon={HeartPulse}
          label={usedThisTurn(piece, "vegetable") ? "Vegetable eaten this turn" : `Eat Vegetable +4 (${piece.flags.vegetable})`}
          disabled={busy || usedThisTurn(piece, "vegetable")}
        />
      )}
      <CampfireBtn state={state} piece={piece} mode={mode} onSetMode={onSetMode} />
      {(piece.items || []).map((itemId, i) => {
        const spent = usedThisTurn(piece, itemId);
        const name = (state.catalog.cards[itemId] || { name: itemId }).name;
        return (
          <Btn
            key={itemId + i}
            onClick={() => onAct({ type: "useItem", playerId: piece.playerId, pieceId: piece.id, itemId })}
            icon={FlaskConical}
            label={spent ? `${name} — used this turn` : `Use ${name}`}
            disabled={busy || spent}
          />
        );
      })}
      {def.id === "the_inspector" && (
        <span className="basis-full text-[10px] text-[#6B5540]">
          {piece.flags && piece.flags.copycatDodge && piece.flags.lastAttacked && !piece.tacticalUsed && piece.tacticalTokens >= def.tactical.cooldown
            ? `Copycat armed: ${piece.flags.lastAttacked.name}'s Slip — if someone attacks you before your next turn you may spend Copycat to try to dodge (4+)`
            : piece.flags && piece.flags.lastAttacked
              ? `Copycat will repeat: ${piece.flags.lastAttacked.name}'s tactical — the button aims it exactly like they do`
              : "Copycat: basic attack someone first — you'll repeat their tactical"}
        </span>
      )}
    </div>
  );
}

function CampfireBtn({ state, piece, mode, onSetMode }) {
  const fire = (state.objects || []).find((o) => o.type === "campfire" && o.playerId === piece.playerId);
  if (!fire) return null;
  return (
    <Btn
      active={mode && mode.type === "campfireHop"}
      onClick={() => onSetMode("campfire")}
      icon={FlameKindling}
      label="To Campfire (1 AP)"
      disabled={piece.actionsLeft < 1}
    />
  );
}

function Btn({ active, onClick, icon: Icon, label, disabled }) {
  return (
    <Button
      size="sm"
      variant={active ? "default" : "secondary"}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        "h-auto min-h-7 justify-start whitespace-normal border-2 border-[#C89B3C] bg-[#3A2C20] px-2 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29] hover:text-white",
        active && "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611] hover:bg-[#E0B654] hover:text-[#1D1611]"
      )}
    >
      <Icon className="w-3 h-3" />
      {label}
    </Button>
  );
}