import React, { useState } from "react";
import { ChevronDown, Flame, Heart, ShieldAlert, Skull, Swords, Zap } from "lucide-react";
import SpriteImage from "@/components/skleggle/SpriteImage";
import { Image } from "@/components/ui/image";

const STAT_CELLS = [
  { key: "dmgDealt", label: "Damage dealt", Icon: Swords },
  { key: "kills", label: "Eliminations", Icon: Skull },
  { key: "dmgTaken", label: "Damage taken", Icon: ShieldAlert },
  { key: "healing", label: "Healing done", Icon: Heart },
  { key: "tactical", label: "Tacticals", Icon: Zap },
  { key: "ultimate", label: "Ultimates", Icon: Flame }
];

const cardName = (cards, id) => (cards[id] || {}).name || id.replace(/_/g, " ");

// One character's line in the end-of-game breakdown: the six tracked numbers,
// then everything they were carrying and every item they used along the way.
export default function CharacterStatRow({ hero, art, sprite, stats, cards }) {
  const [open, setOpen] = useState(false);
  // a fallen character keeps the loadout they fell with
  const upgrades = (hero.alive ? hero.upgrades : (hero.flags && hero.flags.finalUpgrades) || hero.upgrades) || [];
  const held = hero.items || [];
  const used = Object.entries(stats.items || {});
  const hasDetails = upgrades.length > 0 || held.length > 0 || used.length > 0;

  return (
    <div className="rounded-lg border border-border bg-background p-2.5">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-md bg-[hsl(var(--theme-muted-background-2))]">
            {art &&
              (sprite ? (
                <SpriteImage src={art} alt={hero.name} className="h-full w-full object-contain" />
              ) : (
                <Image src={art} alt={hero.name} fittingType="fit" className="h-full w-full" />
              ))}
          </div>
          <div className="min-w-0">
            <div className="truncate font-serif text-sm font-bold text-foreground">{hero.name}</div>
            <div className="text-[11px] font-semibold text-muted-foreground">
              {hero.alive
                ? "Survived"
                : hero.flags && hero.flags.diedRound
                  ? `Eliminated in round ${hero.flags.diedRound}`
                  : "Eliminated"}
              {upgrades.length ? ` · ${upgrades.length} upgrade${upgrades.length === 1 ? "" : "s"}` : ""}
            </div>
          </div>
        </div>
        <div className="ml-auto grid w-full grid-cols-3 gap-1.5 sm:w-auto sm:grid-cols-6">
          {STAT_CELLS.map(({ key, label, Icon }) => (
            <div
              key={key}
              title={label}
              className="rounded-md border border-border/70 bg-card px-1.5 py-1 text-center"
            >
              <Icon className="mx-auto h-3 w-3 text-[hsl(var(--theme-primary-text-1))]" />
              <div className="font-serif text-sm font-black leading-tight text-foreground">{stats[key] || 0}</div>
              <div className="text-[9px] font-bold uppercase tracking-wide text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
        {hasDetails && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-[11px] font-bold text-muted-foreground hover:bg-accent"
          >
            {open ? "Hide" : "Loadout"}
            <ChevronDown className={"h-3 w-3 transition-transform " + (open ? "rotate-180" : "")} />
          </button>
        )}
      </div>

      {open && (
        <div className="mt-2 grid gap-2 border-t border-border/70 pt-2 sm:grid-cols-3">
          <div>
            <div className="mb-1 text-[10px] font-black uppercase tracking-wide text-muted-foreground">Upgrades equipped</div>
            {upgrades.length ? (
              <ul className="space-y-1">
                {upgrades.map((cid, i) => (
                  <li key={cid + i} className="text-xs text-foreground" title={(cards[cid] || {}).text || ""}>
                    <span className="font-semibold">{cardName(cards, cid)}</span>
                    {(cards[cid] || {}).text && (
                      <span className="block text-[11px] text-muted-foreground">{cards[cid].text}</span>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">None</p>
            )}
          </div>
          <div>
            <div className="mb-1 text-[10px] font-black uppercase tracking-wide text-muted-foreground">Held at the end</div>
            {held.length ? (
              <ul className="space-y-1">
                {held.map((cid, i) => (
                  <li key={cid + i} className="text-xs font-semibold text-foreground">
                    {cardName(cards, cid)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">No item</p>
            )}
          </div>
          <div>
            <div className="mb-1 text-[10px] font-black uppercase tracking-wide text-muted-foreground">Items used</div>
            {used.length ? (
              <ul className="space-y-1">
                {used.map(([cid, n]) => (
                  <li key={cid} className="text-xs text-foreground">
                    <span className="font-semibold">{cardName(cards, cid)}</span>
                    <span className="text-muted-foreground"> ×{n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">None</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}