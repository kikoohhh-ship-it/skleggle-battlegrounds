import React from "react";
import { Heart, Footprints, Crosshair, Swords, Shield, Sparkles } from "lucide-react";
import { Image } from "@/components/ui/image";
import { heroDef, baLabel, initials, statuses } from "@/lib/skleggle";
import { cn } from "@/lib/utils";

// Character card inspector: art window, stat bar, and ability text,
// styled after the physical cards (bronze frame, parchment, serif headers).
export default function HeroCard({ state, piece, compact }) {
  const def = heroDef(state, piece);
  const team = state.players.find((p) => p.id === piece.playerId);
  if (!def && piece.kind === "summon") {
    return (
      <div className="rounded-lg border-2 border-[#7D684A] bg-[#E8E3D3] p-3">
        <div className="font-serif font-bold text-black">{piece.name} <span className="text-xs text-[#7D684A]">(summon{piece.ownerId ? " — dies with its owner" : ""})</span></div>
        <div className="text-xs text-black/70 mt-1">
          HP {piece.hp}/{piece.maxHp} · Move {piece.movement} · BA {baLabel(piece)} · Range {piece.range} · Actions {piece.actionsLeft}
        </div>
        <div className="text-[11px] text-black/60 mt-1">Provisional stats — awaiting designer confirmation. Cannot act the turn it is summoned; cannot use items or upgrades.</div>
      </div>
    );
  }
  const stat = (Icon, label, value, color) => (
    <div className="flex items-center gap-1 bg-[#C8B58F] rounded px-1.5 py-0.5 border border-[#7D684A]">
      <Icon className="w-3 h-3 text-[#5D4037]" />
      <span className="text-[10px] font-bold text-black">{value}</span>
      <span className="text-[9px] text-[#5D4037]">{label}</span>
    </div>
  );
  return (
    <div className="rounded-lg overflow-hidden border-2 border-[#7D684A] bg-[#B89C6F] shadow-lg">
      <div className="bg-[#E8E3D3] m-1 rounded border border-[#7D684A]/60">
        <div className="flex items-center justify-between px-2 py-1 bg-[#B89C6F]">
          <span className="font-serif font-black text-black text-sm">{def.name}</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: team ? team.color : "#666" }}>
            {team ? team.name : "—"}
          </span>
        </div>
        <div className={compact ? "h-24" : "h-40"}>
          {def.art ? (
            <Image src={def.art} alt={def.name} className="w-full h-full object-cover object-top" />
          ) : (
            <div className={"w-full h-full flex items-center justify-center bg-gradient-to-br from-[#C8B58F] to-[#8B7355] " + (compact ? "text-2xl" : "text-4xl")}>
              <span className="font-serif font-black text-white/90 drop-shadow">{initials(def.name)}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1 px-2 py-1.5">
          {stat(Heart, "HP", `${piece.hp}/${piece.maxHp}`)}
          {stat(Footprints, "Move", piece.movement)}
          {stat(Crosshair, "Range", piece.range)}
          {stat(Swords, "BA", baLabel(piece))}
          {stat(Shield, "Armor", piece.armor || 0)}
        </div>
        <div className="px-2 pb-2 space-y-1.5 text-[11px] text-black">
          <div>
            <span className="font-serif font-bold text-[#3C5885]">(P) {def.passive.name}:</span>{" "}
            <span className="text-black/85">{def.passive.text}</span>
          </div>
          <div>
            <span className="font-serif font-bold text-[#7B4E8C]">(T) {def.tactical.name}:</span>{" "}
            <span className="text-black/85">{def.tactical.text}</span>{" "}
            <span className="font-bold text-[#3C5885]">CD {def.tactical.cooldown}</span>
          </div>
          <div>
            <span className="font-serif font-bold text-[#3C5885]">(U) {def.ultimate.name}:</span>{" "}
            <span className="text-black/85">{def.ultimate.text}</span>{" "}
            <span className="font-bold text-[#3C5885]">{def.ultimate.cooldown === 1 && def.ultimate.cap === null ? "always available" : "CD " + def.ultimate.cooldown}</span>
          </div>
          {(piece.effects || []).filter((e) => e.kind === "ba").length > 0 && (
            <div className="flex items-center gap-1 text-[#B45309] font-semibold">
              <Sparkles className="w-3 h-3" />
              {`+${piece.effects.filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0)} BA bonus (permanent bonuses included)`}
            </div>
          )}
          {(piece.upgrades || []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {piece.upgrades.map((u) => (
                <span key={u} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#7D684A] text-white" title={(state.catalog.cards[u] || {}).text}>
                  {(state.catalog.cards[u] || { name: u }).name}
                </span>
              ))}
            </div>
          )}
          {(piece.items || []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {piece.items.map((it, i) => (
                <span key={it + i} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#3C5885] text-white" title={(state.catalog.cards[it] || {}).text}>
                  Item: {(state.catalog.cards[it] || { name: it }).name}
                </span>
              ))}
            </div>
          )}
          {statuses(piece, state).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {statuses(piece, state).map((s, i) => (
                <span key={i} className={cn("text-[9px] font-bold px-1.5 py-0.5 rounded", s.cls)}>
                  {s.label}
                </span>
              ))}
            </div>
          )}
          {piece.underground && <div className="text-[#3C5885] font-semibold">Underground — cannot be damaged.</div>}
        </div>
      </div>
    </div>
  );
}