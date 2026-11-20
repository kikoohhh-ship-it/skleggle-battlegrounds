import React from "react";
import { Heart, Footprints, Crosshair, Swords, Shield, Clock, Sparkles, Zap, Star, PawPrint } from "lucide-react";
import { Image } from "@/components/ui/image";
import { heroArt, isSprite, initials } from "@/lib/skleggle";

const baText = (b) => {
  if (!b) return "—";
  if (b.type === "fixed") return String(b.value);
  const count = b.count || 1;
  return `${count}d${b.mult || 1}`;
};

const Chip = ({ Icon, label, value }) => (
  <span className="flex items-center gap-1 rounded border border-[#7D684A] bg-[#C8B58F] px-1.5 py-0.5">
    {Icon && <Icon className="w-3 h-3 text-[#5D4037]" />}
    <span className="text-[11px] font-bold text-black">{value}</span>
    <span className="text-[9px] uppercase tracking-wide text-[#5D4037]">{label}</span>
  </span>
);

const Ability = ({ Icon, tag, name, cooldown, text, tone }) => (
  <div className="rounded border border-[#7D684A]/40 bg-white/50 p-2">
    <div className="flex items-baseline gap-1.5">
      <Icon className={"w-3.5 h-3.5 shrink-0 " + tone} />
      <span className="text-[9px] font-black uppercase tracking-wider text-[#7D684A]">{tag}</span>
      <span className="font-serif font-bold text-[13px] text-black leading-tight">{name}</span>
      {cooldown != null && (
        <span className="ml-auto shrink-0 text-[9px] font-bold text-[#5D4037]">CD {cooldown}</span>
      )}
    </div>
    <p className="mt-1 text-[11px] leading-snug text-black/75">{text}</p>
  </div>
);

// One character in the roster browser: sprite, stats, all three abilities and
// the summons that character can put on the board.
export default function CharacterCard({ def }) {
  const art = heroArt(def);
  const summons = def.summons || [];
  return (
    <article className="flex flex-col overflow-hidden rounded-xl border-2 border-[#7D684A] bg-[#E8E3D3] shadow-md">
      <div className="relative flex h-52 items-center justify-center bg-gradient-to-b from-[#C8B58F] to-[#A98F63] p-2">
        {art ? (
          <Image
            src={art}
            alt={def.name}
            fittingType={isSprite(def) ? "fit" : "fill"}
            className={isSprite(def) ? "h-full w-full" : "h-full w-full object-cover object-top"}
            style={isSprite(def) ? { imageRendering: "pixelated" } : undefined}
          />
        ) : (
          <span className="font-serif text-3xl font-black text-white/90 drop-shadow">{initials(def.name)}</span>
        )}
      </div>

      <div className="bg-[#8B4513] px-3 py-1.5">
        <h3 className="truncate font-serif text-lg font-black text-white">{def.name}</h3>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-2.5">
        <div className="flex flex-wrap gap-1">
          <Chip Icon={Heart} label="hp" value={def.hp} />
          <Chip Icon={Footprints} label="move" value={def.movement} />
          <Chip Icon={Crosshair} label="range" value={def.range} />
          <Chip Icon={Swords} label="ba" value={baText(def.baDamage)} />
          <Chip Icon={Shield} label="armor" value={def.armor || 0} />
        </div>

        <div className="space-y-1.5">
          <Ability Icon={Sparkles} tag="Passive" name={def.passive.name} text={def.passive.text} tone="text-[#3C5885]" />
          <Ability Icon={Zap} tag="Tactical" name={def.tactical.name} cooldown={def.tactical.cooldown} text={def.tactical.text} tone="text-[#7B4E8C]" />
          <Ability Icon={Star} tag="Ultimate" name={def.ultimate.name} cooldown={def.ultimate.cooldown} text={def.ultimate.text} tone="text-[#B45309]" />
        </div>

        {summons.length > 0 && (
          <div className="mt-auto space-y-1.5 rounded border border-[#7D684A]/40 bg-[#D9D0BA] p-2">
            <div className="flex items-center gap-1">
              <PawPrint className="w-3.5 h-3.5 text-[#5D4037]" />
              <span className="text-[9px] font-black uppercase tracking-wider text-[#5D4037]">
                Summons
              </span>
            </div>
            {summons.map((m) => (
              <div key={m.key} className="rounded bg-white/60 p-1.5">
                <div className="flex flex-wrap items-baseline gap-x-2">
                  <span className="font-serif text-[13px] font-bold text-black">{m.name}</span>
                  {m.limit && <span className="text-[9px] font-bold uppercase tracking-wide text-[#8B4513]">{m.limit}</span>}
                </div>
                <div className="mt-1 flex flex-wrap gap-1">
                  <Chip Icon={Heart} label="hp" value={m.hp} />
                  <Chip Icon={Footprints} label="move" value={m.movement} />
                  <Chip Icon={Crosshair} label="range" value={m.range} />
                  <Chip Icon={Swords} label="ba" value={baText(m.baDamage)} />
                  <Chip Icon={Clock} label="acts" value={m.actions != null ? m.actions : "1 move + 1 attack"} />
                </div>
                <p className="mt-1 text-[11px] leading-snug text-black/75">{m.text}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}