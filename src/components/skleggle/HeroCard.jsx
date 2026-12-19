import React, { useState } from "react";
import { Heart, Footprints, Crosshair, Swords, Shield, Sparkles } from "lucide-react";
import { Image } from "@/components/ui/image";
import SpriteImage from "@/components/skleggle/SpriteImage";
import { heroDef, pieceArt, isSprite, baLabel, initials, statuses, effRange, effMovement, effArmor, baValue, apLabel, FENRIR_WEREWOLF_ART, OLAF_SLEEP_ART, COCOON_ART } from "@/lib/skleggle";
import { cn } from "@/lib/utils";

// Character card inspector: art window, stat bar, and ability text,
// styled after the physical cards (bronze frame, parchment, serif headers).
export default function HeroCard({ state, piece, compact }) {
  // which equipped item's description is open — clicking an item reads it out
  const [openItem, setOpenItem] = useState(null);
  const def = heroDef(state, piece);
  const team = state.players.find((p) => p.id === piece.playerId);
  if (!def && piece.kind === "summon") {
    return (
      <div className="rounded-lg border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-card-background-2))] p-3">
        <div className="font-serif font-bold text-black">{piece.name} <span className="text-xs text-[hsl(var(--theme-muted-text-1))]">(summon{piece.ownerId ? " — dies with its owner" : ""})</span></div>
        <div className="text-xs text-black/70 mt-1">
          HP {piece.hp}/{piece.maxHp} · Move {piece.movement} · BA {baLabel(piece)} · Range {piece.range} · {apLabel(piece)}
        </div>
        <div className="text-[11px] text-black/60 mt-1">Provisional stats — awaiting designer confirmation. Cannot act the turn it is summoned; cannot use items or upgrades.</div>
      </div>
    );
  }
  // effective range folds in every bonus the engine would apply right now
  const er = effRange(state, piece);
  const rangeLabel = er === piece.range ? piece.range : er > 900 ? "∞" : `${piece.range}→${er}`;
  // live comparisons the equipped upgrades need
  const enemiesAlive = Object.values(state.heroes).filter((h) => h.alive && h.playerId !== piece.playerId);
  const topBa = enemiesAlive.length ? Math.max(...enemiesAlive.map(baValue)) : null;
  const topBaNames = topBa === null ? [] : enemiesAlive.filter((h) => baValue(h) === topBa).map((h) => h.name);
  const deadEnemies = Object.values(state.heroes).filter((h) => !h.alive && h.playerId !== piece.playerId).length;
  // Bounty Hunter and Hero's Soul spell out what they are worth right now
  const upgradeName = (u) => {
    const base = (state.catalog.cards[u] || { name: u }).name;
    if (u === "bounty_hunter" && topBa !== null) return `${base} (top BA: ${topBaNames.join(", ")} ${topBa})`;
    if (u === "heros_soul") return `${base} (+${1 + deadEnemies} BA)`;
    return base;
  };
  // Henry's Big Game Hunter compares against the live enemy team
  const enemyHeroes = def && def.id === "henry" ? enemiesAlive : [];
  const henryInfo =
    enemyHeroes.length > 0
      ? (() => {
          const topHp = Math.max(...enemyHeroes.map((h) => h.hp));
          const topBa = Math.max(...enemyHeroes.map(baValue));
          const hpTargets = enemyHeroes.filter((h) => h.hp === topHp).map((h) => h.name);
          const baTargets = enemyHeroes.filter((h) => baValue(h) === topBa).map((h) => h.name);
          const same = hpTargets.some((n) => baTargets.includes(n));
          return `Big Game Hunter: +3 vs ${hpTargets.join(", ")} (top HP ${topHp}) and +3 vs ${baTargets.join(", ")} (top BA ${topBa})${same ? " — same hero, +5 total" : " — +6 across both"}.`;
        })()
      : null;
  const stat = (Icon, label, value, color) => (
    <div className="flex items-center gap-1 bg-[hsl(var(--theme-muted-background-4))] rounded px-1.5 py-0.5 border border-[hsl(var(--theme-muted-border-1))]">
      <Icon className="w-3 h-3 text-[hsl(var(--theme-foreground-text-3))]" />
      <span className="text-[10px] font-bold text-black">{value}</span>
      <span className="text-[9px] text-[hsl(var(--theme-foreground-text-3))]">{label}</span>
    </div>
  );
  return (
    <div className="rounded-lg overflow-hidden border-2 border-[#C89B3C] bg-[hsl(var(--theme-border-background-2))] shadow-[inset_0_0_0_2px_#C9B385,0_3px_0_#0a0806]">
      <div className="bg-[hsl(var(--theme-card-background-2))] m-1 rounded border border-[#7D684A]/60">
        <div className="flex items-center justify-between px-2 py-1 bg-[hsl(var(--theme-border-background-2))]">
          <span className="font-pixel-display text-[13px] font-bold text-black">{def.name}</span>
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full text-white" style={{ background: team ? team.color : "#666" }}>
            {team ? team.name : "—"}
          </span>
        </div>
        <div className={"w-full flex items-center justify-center bg-gradient-to-b from-[#C8B58F]/40 to-transparent " + (compact ? "h-28" : "h-60")}>
          {pieceArt(state, piece) ? (
            isSprite(def) ? (
              // the whole sprite, uncropped and background-free
              <SpriteImage
                src={pieceArt(state, piece)}
                alt={def.name}
                trim={pieceArt(state, piece) === FENRIR_WEREWOLF_ART || pieceArt(state, piece) === OLAF_SLEEP_ART || pieceArt(state, piece) === COCOON_ART}
                className="max-w-full max-h-full object-contain"
                style={{ imageRendering: "pixelated" }}
              />
            ) : (
              <Image
                src={pieceArt(state, piece)}
                alt={def.name}
                fittingType="fit"
                className="w-full h-full object-contain"
              />
            )
          ) : (
            <div className={"w-full h-full flex items-center justify-center " + (compact ? "text-2xl" : "text-4xl")}>
              <span className="font-serif font-black text-black/40 drop-shadow">{initials(def.name)}</span>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-1 px-2 py-1.5">
          {stat(Heart, "HP", `${piece.hp}/${piece.maxHp}`)}
          {stat(Footprints, "Move", effMovement(state, piece) === piece.movement ? piece.movement : `${piece.movement}→${effMovement(state, piece)}`)}
          {stat(Crosshair, "Range", rangeLabel)}
          {stat(Swords, "BA", baLabel(piece))}
          {stat(Shield, "Armor", effArmor(state, piece) === (piece.armor || 0) ? piece.armor || 0 : `${piece.armor || 0}→${effArmor(state, piece)}`)}
        </div>
        <div className="px-2 pb-2 space-y-1.5 text-[11px] text-black">
          <div>
            <span className="font-serif font-bold text-[hsl(var(--theme-secondary-text-1))]">(P) {def.passive.name}:</span>{" "}
            <span className="text-black/85">{def.passive.text}</span>
          </div>
          <div>
            <span className="font-serif font-bold text-[hsl(var(--theme-accent-text-3))]">(T) {def.tactical.name}:</span>{" "}
            <span className="text-black/85">{def.tactical.text}</span>{" "}
            <span className="font-bold text-[hsl(var(--theme-secondary-text-1))]">CD {def.tactical.cooldown}</span>
          </div>
          <div>
            <span className="font-serif font-bold text-[hsl(var(--theme-secondary-text-1))]">(U) {def.ultimate.name}:</span>{" "}
            <span className="text-black/85">{def.ultimate.text}</span>{" "}
            <span className="font-bold text-[hsl(var(--theme-secondary-text-1))]">{def.ultimate.cooldown === 1 && def.ultimate.cap === null ? "always available" : "CD " + def.ultimate.cooldown}</span>
          </div>
          {(piece.effects || []).filter((e) => e.kind === "ba").length > 0 && (
            <div className="flex items-center gap-1 text-[hsl(var(--theme-destructive-text-1))] font-semibold">
              <Sparkles className="w-3 h-3" />
              {`+${piece.effects.filter((e) => e.kind === "ba").reduce((a, e) => a + e.value, 0)} BA bonus (permanent bonuses included)`}
            </div>
          )}
          {henryInfo && (
            <div className="text-[hsl(var(--theme-destructive-text-1))] font-semibold border-t border-[#7D684A]/30 pt-1">{henryInfo}</div>
          )}
          {(piece.upgrades || []).includes("rival") && (
            <div className="text-fuchsia-800 font-semibold border-t border-[#7D684A]/30 pt-1">
              {`Rival: ${(state.heroes[(piece.flags || {}).rivalId] || {}).name || "pick one"} — +3 basic attack damage against them.`}
            </div>
          )}
          {piece.defId === "upgrade_master" && (piece.flags || {}).teamUpgrade && (
            <div className="text-[hsl(var(--theme-destructive-text-1))] font-semibold border-t border-[#7D684A]/30 pt-1">
              {`Gauntlet of Advancement — "${upgradeName(piece.flags.teamUpgrade)}" applies to the whole team.`}
            </div>
          )}
          {(piece.upgrades || []).length > 0 && (
            <div className="flex flex-wrap gap-1">
              {piece.upgrades.map((u) => (
                <span key={u} className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[hsl(var(--theme-muted-background-3))] text-white" title={[(state.catalog.cards[u] || {}).name, (state.catalog.cards[u] || {}).text].filter(Boolean).join(" — ")}>
                  {upgradeName(u)}
                </span>
              ))}
            </div>
          )}
          {(piece.upgrades || []).length > 0 && (
            <details className="text-[10px] text-[hsl(var(--theme-foreground-text-3))]">
              <summary className="cursor-pointer font-semibold">Upgrade details</summary>
              <ul className="list-disc pl-4 mt-0.5 space-y-0.5 text-black/75">
                {piece.upgrades.map((u) => {
                  const c = state.catalog.cards[u] || {};
                  return (
                    <li key={u}>
                      <b>{upgradeName(u)}</b>
                      {c.text ? ` — ${c.text}` : ""}
                    </li>
                  );
                })}
              </ul>
            </details>
          )}
          {(piece.items || []).length > 0 && (
            <div className="space-y-1">
              <div className="flex flex-wrap gap-1">
                {piece.items.map((it, i) => {
                  const isOpen = openItem === i;
                  return (
                    <button
                      key={it + i}
                      type="button"
                      onClick={() => setOpenItem(isOpen ? null : i)}
                      title="Click to read what this item does"
                      className={cn(
                        "text-[9px] font-bold px-1.5 py-0.5 rounded text-white transition-colors",
                        isOpen
                          ? "bg-[hsl(var(--theme-secondary-foreground-background-1))] ring-2 ring-black/30"
                          : "bg-[hsl(var(--theme-secondary-background-2))] hover:bg-[hsl(var(--theme-primary-background-2))]"
                      )}
                    >
                      Item: {(state.catalog.cards[it] || { name: it }).name}
                    </button>
                  );
                })}
              </div>
              {piece.items[openItem] !== undefined && (
                <div className="rounded border border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-3))] px-2 py-1.5">
                  <div className="font-serif font-bold text-[11px] text-black">
                    {(state.catalog.cards[piece.items[openItem]] || { name: piece.items[openItem] }).name}
                  </div>
                  <div className="text-[10px] text-black/80">
                    {(state.catalog.cards[piece.items[openItem]] || {}).text || "No description recorded."}
                  </div>
                </div>
              )}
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
          {piece.underground && <div className="text-[hsl(var(--theme-secondary-text-1))] font-semibold">Underground — cannot be damaged.</div>}
        </div>
      </div>
    </div>
  );
}