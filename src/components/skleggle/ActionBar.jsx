import React from "react";
import { Move, Sword, Grab, Zap, Star, Flame } from "lucide-react";
import { heroDef } from "@/lib/skleggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// Action buttons for the selected character. mode-setting actions are handled
// by the parent page; direct actions fire immediately.
export default function ActionBar({ state, piece, busy, mode, onSetMode, onAct }) {
  const def = heroDef(state, piece);
  if (!def) {
    // summon: move + basic attack only
    return (
      <div className="flex flex-wrap gap-1.5">
        <Btn active={mode && mode.type === "move"} onClick={() => onSetMode("move")} icon={Move} label={`Move (${piece.actionsLeft >= 1 ? piece.movement : 0})`} disabled={piece.actionsLeft < 1} />
        <Btn active={mode && mode.type === "attack"} onClick={() => onSetMode("attack")} icon={Sword} label="Basic Attack" disabled={piece.basicAttackUsed || piece.actionsLeft < 1} />
      </div>
    );
  }
  const isRamses = def.id === "ramses";
  const isGrigri = def.id === "grigri";
  const ultReady = def.ultimate.cap === null ? piece.ultimateTokens >= 1 : piece.ultimateTokens >= def.ultimate.cooldown;
  return (
    <div className="flex flex-wrap gap-1.5">
      <Btn
        active={mode && mode.type === "move" && !mode.underground}
        onClick={() => onSetMode("move")}
        icon={Move}
        label={`Move (${moveBudget(state, piece)})`}
        disabled={moveBudget(state, piece) < 1}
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
      <Btn
        active={mode && mode.type === "attack"}
        onClick={() => onSetMode("attack")}
        icon={Sword}
        label={isRamses ? `Basic Attack (free, ${piece.baDamage.value})` : "Basic Attack"}
        disabled={piece.actionsLeft < 1 || (!isRamses && piece.basicAttackUsed)}
      />
      {piece.kind === "hero" && (
        <Btn active={mode && mode.type === "punch"} onClick={() => onSetMode("punch")} icon={Grab} label="Punch" disabled={piece.actionsLeft < 1 || piece.punchUsed} />
      )}
      <Btn
        active={mode && mode.type === "tactical"}
        onClick={() => onSetMode("tactical")}
        icon={Zap}
        label={`${def.tactical.name} (${piece.tacticalTokens}/${def.tactical.cooldown})`}
        disabled={piece.actionsLeft < 1 || piece.tacticalUsed || piece.tacticalTokens < def.tactical.cooldown || busy}
      />
      <Btn
        active={mode && mode.type === "ultimate"}
        onClick={() => onSetMode("ultimate")}
        icon={Star}
        label={`${def.ultimate.name} (${def.ultimate.cap === null ? piece.ultimateTokens + " tokens" : piece.ultimateTokens + "/" + def.ultimate.cooldown})`}
        disabled={piece.actionsLeft < 1 || piece.ultimateUsed || !ultReady || busy}
      />
      {def.id === "fernando" && !piece.flags.buildingBurned && (
        <Btn active={mode && mode.type === "burn"} onClick={() => onSetMode("burn")} icon={Flame} label="Burn Building (once/game)" />
      )}
    </div>
  );
}

function moveBudget(state, piece) {
  if (piece.actionsLeft < 1) return 0;
  let m = piece.movement;
  const valk = Object.values(state.heroes).find(
    (h) => h.alive && h.defId === "valkyrie" && h.playerId === piece.playerId && h.id !== piece.id
  );
  if (valk) m += 1;
  return Math.max(1, m);
}

function Btn({ active, onClick, icon: Icon, label, disabled }) {
  return (
    <Button
      size="sm"
      variant={active ? "default" : "secondary"}
      onClick={onClick}
      disabled={disabled}
      className={cn("h-7 text-[11px] gap-1", active && "bg-[#3C5885]")}
    >
      <Icon className="w-3 h-3" />
      {label}
    </Button>
  );
}