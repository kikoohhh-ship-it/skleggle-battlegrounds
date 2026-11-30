import React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { HeartPulse, Footprints, Crosshair, Swords, RotateCcw, Save } from "lucide-react";
import { Image } from "@/components/ui/image";
import { initials } from "@/lib/skleggle";

function Num({ icon: Icon, label, value, onChange }) {
  return (
    <label className="flex items-center gap-1 text-[11px] font-semibold text-black/80">
      <Icon className="w-3 h-3 text-[hsl(var(--theme-secondary-text-1))]" />
      {label}
      <Input
        type="number"
        value={value}
        onChange={(e) => onChange(e.target.value === "" ? "" : Number(e.target.value))}
        className="h-7 w-14 px-1 text-xs bg-white"
      />
    </label>
  );
}

// One editable row of the character roster.
export default function RosterCard({ hero, dirty, customised, busy, onChange, onSave, onReset }) {
  const ba = hero.baDamage;
  const set = (patch) => onChange(patch);
  return (
    <div className="rounded-xl border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-card-background-2))] overflow-hidden">
      <div className="flex items-center gap-2 px-2 py-1.5 bg-[hsl(var(--theme-border-background-2))]">
        <div className="w-8 h-8 rounded overflow-hidden bg-[hsl(var(--theme-muted-background-7))] shrink-0">
          {hero.art ? (
            <Image src={hero.art} alt={hero.name} className="w-full h-full object-cover object-top" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-white text-[10px] font-black">{initials(hero.name)}</div>
          )}
        </div>
        <div className="min-w-0 flex-1">
          <div className="font-serif font-black text-black text-sm truncate">{hero.name}</div>
          {customised && <div className="text-[9px] font-bold text-[hsl(var(--theme-accent-text-3))] uppercase tracking-wide">customised</div>}
        </div>
        {dirty && <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[hsl(var(--theme-destructive-background-1))] text-white">unsaved</span>}
      </div>

      <div className="p-2 space-y-2">
        <div className="flex flex-wrap gap-2">
          <Num icon={HeartPulse} label="HP" value={hero.hp} onChange={(v) => set({ hp: v })} />
          <Num icon={Footprints} label="M" value={hero.movement} onChange={(v) => set({ movement: v })} />
          <Num icon={Crosshair} label="R" value={hero.range} onChange={(v) => set({ range: v })} />
        </div>

        <div className="flex items-center gap-1.5 flex-wrap text-[11px] font-semibold text-black/80">
          <Swords className="w-3 h-3 text-[hsl(var(--theme-secondary-text-1))]" />
          BA
          <select
            value={ba.type}
            onChange={(e) => set({ baType: e.target.value })}
            className="h-7 rounded border border-input bg-white px-1 text-xs"
          >
            <option value="fixed">fixed</option>
            <option value="dice">dice</option>
          </select>
          {ba.type === "fixed" ? (
            <Input
              type="number"
              value={ba.value != null ? ba.value : ""}
              onChange={(e) => set({ baValue: e.target.value === "" ? "" : Number(e.target.value) })}
              className="h-7 w-14 px-1 text-xs bg-white"
            />
          ) : (
            <>
              <Input
                type="number"
                value={ba.count != null ? ba.count : 1}
                onChange={(e) => set({ baCount: e.target.value === "" ? "" : Number(e.target.value) })}
                className="h-7 w-12 px-1 text-xs bg-white"
              />
              dice ×
              <Input
                type="number"
                value={ba.mult != null ? ba.mult : 1}
                onChange={(e) => set({ baMult: e.target.value === "" ? "" : Number(e.target.value) })}
                className="h-7 w-12 px-1 text-xs bg-white"
              />
            </>
          )}
        </div>

        <div className="space-y-1">
          <label className="block text-[10px] font-bold uppercase tracking-wide text-black/60">
            Passive
            <Input value={hero.passive.name} onChange={(e) => set({ passiveName: e.target.value })} className="h-7 text-xs bg-white" />
          </label>
          <label className="block text-[10px] font-bold uppercase tracking-wide text-black/60">
            Tactical
            <Input value={hero.tactical.name} onChange={(e) => set({ tacticalName: e.target.value })} className="h-7 text-xs bg-white" />
          </label>
          <label className="block text-[10px] font-bold uppercase tracking-wide text-black/60">
            Ultimate
            <Input value={hero.ultimate.name} onChange={(e) => set({ ultimateName: e.target.value })} className="h-7 text-xs bg-white" />
          </label>
        </div>

        <div className="flex gap-1.5">
          <Button size="sm" className="h-7 text-xs gap-1 flex-1" disabled={!dirty || busy} onClick={onSave}>
            <Save className="w-3 h-3" /> Save
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="h-7 text-xs gap-1"
            disabled={!customised || busy}
            onClick={onReset}
            title="Restore the printed values"
          >
            <RotateCcw className="w-3 h-3" /> Default
          </Button>
        </div>
      </div>
    </div>
  );
}