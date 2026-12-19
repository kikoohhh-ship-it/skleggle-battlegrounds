import React, { useEffect, useRef, useState } from "react";
import { Skull, Flame, Heart, Plus, Minus, Maximize, Wind } from "lucide-react";
import { BOARD_W, BOARD_H, CELL, ZONE_COLORS, zoneAt, k, initials, statuses, losBlocked, heroDef, pieceArt, isSprite, FENRIR_WEREWOLF_ART, HEX_TOTEM_ART, LANTERN_ART, FLOWER_ART, OLAF_SLEEP_ART } from "@/lib/skleggle";
import AbilityBadges from "@/components/skleggle/AbilityBadges";
import { Image } from "@/components/ui/image";
import SpriteImage from "@/components/skleggle/SpriteImage";
import { cn } from "@/lib/utils";

const ZONE_LIST = [
  { z: 1, x0: 0, y0: 0 },
  { z: 6, x0: 8, y0: 0 },
  { z: 3, x0: 16, y0: 0 },
  { z: 4, x0: 0, y0: 8 },
  { z: 5, x0: 8, y0: 8 },
  { z: 2, x0: 16, y0: 8 }
];

// Grigri's tactical walls are drawn as stone segment art, one image per wall square.
const GRIGRI_WALL_ART =
  "https://base44.app/api/apps/6ad6abed5cb1965e4dbd5758/files/mp/public/6ad6abed5cb1965e4dbd5758/177800b2429aa5fe334f9bc7d079e52e_grigri-wall.webp";

const HL_STYLE = {
  move: { dot: true, color: "rgba(37,99,235,.9)" },
  target: { ring: true, color: "rgba(220,38,38,.95)" },
  place: { ring: true, color: "rgba(22,163,74,.95)" },
  fly: { dot: true, color: "rgba(22,163,74,.85)" },
  coals: { dot: true, color: "rgba(249,115,22,.9)" },
  wall: { dot: true, color: "rgba(120,113,108,.95)" },
  burn: { ring: true, color: "rgba(249,115,22,.95)" },
  ally: { ring: true, color: "rgba(124,58,237,.95)" },
  preview: { ring: true, color: "rgba(14,165,233,.9)" }
};

export default function Board({ state, highlights, onCell, onHover, selectedId, offBoard }) {
  const wrapRef = useRef(null);
  const dragRef = useRef(null);
  const tapHandledRef = useRef(false);
  const lastDraggedRef = useRef(false);
  const [view, setView] = useState({ x: 0, y: 0, scale: 1 });

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      setView((v) => {
        const factor = e.deltaY < 0 ? 1.12 : 0.89;
        const ns = Math.min(2.6, Math.max(0.35, v.scale * factor));
        const rect = el.getBoundingClientRect();
        const lx = e.clientX - rect.left;
        const ly = e.clientY - rect.top;
        const wx = (lx - v.x) / v.scale;
        const wy = (ly - v.y) / v.scale;
        return { scale: ns, x: lx - wx * ns, y: ly - wy * ns };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const fit = () => {
    const el = wrapRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const s = Math.min(r.width / (BOARD_W * CELL), r.height / (BOARD_H * CELL), 1.6);
    setView({ x: (r.width - BOARD_W * CELL * s) / 2, y: (r.height - BOARD_H * CELL * s) / 2, scale: s });
  };

  useEffect(() => {
    fit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tapAt = (clientX, clientY) => {
    if (!onCell || !wrapRef.current) return;
    const rect = wrapRef.current.getBoundingClientRect();
    const cx = Math.floor((clientX - rect.left - view.x) / (CELL * view.scale));
    const cy = Math.floor((clientY - rect.top - view.y) / (CELL * view.scale));
    if (cx >= 0 && cx < BOARD_W && cy >= 0 && cy < BOARD_H) onCell(cx, cy);
    // dropping a building off the edge needs taps just past the board
    else if (offBoard && cx >= -6 && cx < BOARD_W + 6 && cy >= -6 && cy < BOARD_H + 6) onCell(cx, cy);
  };
  const onPointerDown = (e) => {
    dragRef.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
    tapHandledRef.current = false;
    lastDraggedRef.current = false;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {
      // synthetic / unsupported pointer id — pan still works via move events
    }
  };
  const onPointerMove = (e) => {
    const d = dragRef.current;
    if (d && !d.moved && onHover && wrapRef.current) {
      const rect = wrapRef.current.getBoundingClientRect();
      const hx = Math.floor((e.clientX - rect.left - view.x) / (CELL * view.scale));
      const hy = Math.floor((e.clientY - rect.top - view.y) / (CELL * view.scale));
      onHover(hx >= 0 && hx < BOARD_W && hy >= 0 && hy < BOARD_H ? { x: hx, y: hy } : null);
    }
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 6) {
      d.moved = true;
      lastDraggedRef.current = true;
      if (onHover) onHover(null);
    }
    if (d.moved) setView((v) => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const onPointerUp = (e) => {
    const d = dragRef.current;
    dragRef.current = null;
    if (!d || d.moved) return;
    tapHandledRef.current = true;
    setTimeout(() => {
      tapHandledRef.current = false;
    }, 0);
    tapAt(e.clientX, e.clientY);
  };
  const onClick = (e) => {
    // fallback for pointerless clicks (and test automation); real pointer taps
    // are handled in onPointerUp and flagged so this doesn't double-fire
    if (tapHandledRef.current || lastDraggedRef.current) return;
    tapAt(e.clientX, e.clientY);
  };

  const pieces = [
    ...Object.values(state.heroes).filter((h) => h.alive && h.pos).map((h) => ({ ...h, kind: "hero" })),
    ...Object.values(state.summons).filter((m) => m.alive && m.pos).map((m) => ({ ...m, kind: "summon" }))
  ];
  // characters can share a square — fan stacked pieces out slightly so all are visible
  const stackInfo = {};
  pieces.forEach((p) => {
    const key = k(p.pos.x, p.pos.y);
    if (!stackInfo[key]) stackInfo[key] = { n: 0, total: 0 };
    p._si = stackInfo[key].n++;
    stackInfo[key].total++;
  });
  const colorOf = (piece) => {
    const pl = state.players.find((p) => p.id === piece.playerId);
    return pl ? pl.color : "#666";
  };

  return (
    <div
      ref={wrapRef}
      className="relative w-full h-full overflow-hidden rounded-xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-[hsl(var(--theme-muted-background-1))] cursor-grab active:cursor-grabbing select-none touch-none"
    >
      <div
        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
        className="absolute top-0 left-0 origin-top-left"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (dragRef.current = null)}
        onClick={onClick}
      >
        <div className="relative" style={{ width: BOARD_W * CELL, height: BOARD_H * CELL, background: "hsl(var(--theme-muted-background-2))" }}>
          {/* grid */}
          {Array.from({ length: BOARD_H }).map((_, y) =>
            Array.from({ length: BOARD_W }).map((_, x) => (
              <div
                key={k(x, y)}
                data-cell={k(x, y)}
                className="absolute"
                style={{
                  left: x * CELL,
                  top: y * CELL,
                  width: CELL,
                  height: CELL,
                  border: "1px solid rgba(139,69,19,.35)"
                }}
              />
            ))
          )}
          {/* zone borders + labels + ZOE tint */}
          {ZONE_LIST.map(({ z, x0, y0 }) => (
            <div
              key={z}
              className="absolute pointer-events-none"
              style={{
                left: x0 * CELL,
                top: y0 * CELL,
                width: 8 * CELL,
                height: 8 * CELL,
                border: `3px solid ${ZONE_COLORS[z]}`,
                boxShadow: "inset 0 0 0 1px rgba(255,255,255,.25)"
              }}
            >
              <div
                className="absolute inset-0 flex items-center justify-center font-serif font-black"
                style={{ color: ZONE_COLORS[z], opacity: 0.28, fontSize: 110, textShadow: "0 2px 6px rgba(0,0,0,.15)" }}
              >
                {z}
              </div>
              {state.zoeZones && state.zoeZones.includes(z) && (
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      "repeating-linear-gradient(45deg, rgba(200,30,30,.4) 0 14px, rgba(255,120,40,.22) 14px 28px)",
                    border: "3px dashed #B91C1C"
                  }}
                >
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 text-white font-bold text-sm px-2 py-0.5 rounded-full bg-red-700/90 shadow">
                    <Flame className="w-3.5 h-3.5" /> EXTINCTION
                  </div>
                </div>
              )}
            </div>
          ))}
          {/* active Zone of Healing — glowing green boundary */}
          {/* Race Against Time — yellow glow around its zone */}
          {state.objects.filter((o) => o.type === "race").map((o) => {
            const zl = ZONE_LIST.find((q) => q.z === o.zone);
            if (!zl) return null;
            return (
              <div
                key={"race" + o.id}
                className="absolute pointer-events-none animate-pulse"
                style={{
                  left: zl.x0 * CELL,
                  top: zl.y0 * CELL,
                  width: 8 * CELL,
                  height: 8 * CELL,
                  border: "4px solid #FDE047",
                  boxShadow: "0 0 30px 10px rgba(250,204,21,.75), inset 0 0 70px rgba(250,204,21,.22)",
                  background: "rgba(250,204,21,.08)",
                  borderRadius: 6
                }}
              >
                <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 text-amber-950 font-bold text-sm px-2 py-0.5 rounded-full bg-yellow-300 shadow whitespace-nowrap">
                  <Flame className="w-3.5 h-3.5" /> RACE AGAINST TIME
                </div>
              </div>
            );
          })}
          {/* Pop-up Shop — marker on the square it appears on */}
          {state.objects.filter((o) => o.type === "shop").map((o) => (
            <div
              key={"shop" + o.id}
              className="absolute pointer-events-none flex items-center justify-center animate-pulse"
              style={{
                left: o.x * CELL + 2,
                top: o.y * CELL + 2,
                width: CELL - 4,
                height: CELL - 4,
                background: "linear-gradient(145deg, #FDE68A, #D97706)",
                border: "2px solid #92400E",
                borderRadius: 6,
                boxShadow: "0 0 16px 4px rgba(217,119,6,.9)"
              }}
            >
              <span style={{ fontSize: 18, lineHeight: 1 }}>🏪</span>
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[6px] font-black bg-amber-900 text-white px-1 rounded whitespace-nowrap">
                SHOP{(o.usedBy || []).length ? ` ${o.usedBy.length}✓` : ""}
              </span>
            </div>
          ))}
          {/* Zone of Healing — glows only while its one-round window is open */}
          {state.objects.filter((o) => o.type === "healing_zone" && !o.healingOver && !o.lockLifted).map((o) => {
            const zl = ZONE_LIST.find((q) => q.z === o.zone);
            if (!zl) return null;
            return (
              <div
                key={"heal" + o.id}
                className="absolute pointer-events-none animate-pulse rounded-md"
                style={{
                  left: zl.x0 * CELL,
                  top: zl.y0 * CELL,
                  width: 8 * CELL,
                  height: 8 * CELL,
                  border: `4px solid #22C55E`,
                  boxShadow: "0 0 26px 8px rgba(34,197,94,.7), inset 0 0 70px rgba(34,197,94,.28)",
                  background: "rgba(34,197,94,.10)"
                }}
              >
                <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 text-white font-bold text-sm px-2 py-0.5 rounded-full bg-green-700/90 shadow whitespace-nowrap">
                  <Heart className="w-3.5 h-3.5" /> ZONE OF HEALING
                </div>
              </div>
            );
          })}
          {/* numbered spaces */}
          {state.numberedSpaces.map((n) => (
            <div
              key={k(n.x, n.y)}
              className="absolute flex items-center justify-center rounded-full bg-[hsl(var(--theme-primary-background-1))] text-white font-bold pointer-events-none"
              style={{ left: n.x * CELL + CELL / 2 - 10, top: n.y * CELL + CELL / 2 - 10, width: 20, height: 20, fontSize: 11, border: "2px solid #F5E6C8" }}
            >
              {n.zone}
            </div>
          ))}
          {/* buildings — wooden waystation sprite sized to the footprint */}
          {state.buildings.map((b, i) => (
            <div
              key={"b" + i}
              className="absolute pointer-events-none"
              style={{
                left: b.x * CELL,
                top: b.y * CELL,
                width: b.w * CELL,
                height: b.h * CELL,
                filter: "drop-shadow(3px 4px 4px rgba(0,0,0,.4))"
              }}
            >
              <Image
                src="https://media.base44.com/images/public/6ad6abed5cb1965e4dbd5758/87a385cbc_generated_21b7c922.png"
                alt="Building"
                fittingType="fit"
                className="block w-full h-full [&>span>img]:!object-fill"
                style={{ imageRendering: "pixelated" }}
              />
            </div>
          ))}
          {/* walls */}
          {state.objects.filter((o) => o.type === "wall").map((o) =>
            o.squares.map((q) => (
              <div
                key={o.id + k(q.x, q.y)}
                className="absolute pointer-events-none flex items-center justify-center overflow-hidden rounded-sm"
                style={{
                  left: q.x * CELL + 2,
                  top: q.y * CELL + 2,
                  width: CELL - 4,
                  height: CELL - 4,
                  border: "2px solid #57534E",
                  boxShadow: "2px 2px 4px rgba(0,0,0,.3)"
                }}
              >
                <img
                  src={GRIGRI_WALL_ART}
                  alt="Wall"
                  className="absolute inset-0 w-full h-full"
                  style={{ objectFit: "cover", imageRendering: "pixelated" }}
                />
                <span className="relative text-white text-[10px] font-bold" style={{ textShadow: "0 1px 2px #000" }}>{o.hp}</span>
              </div>
            ))
          )}
          {/* coals */}
          {state.objects.filter((o) => o.type === "coals").map((o) => (
            <div
              key={o.id}
              className="absolute pointer-events-none"
              style={{
                left: o.x * CELL + 2,
                top: o.y * CELL + 2,
                width: (o.w || 5) * CELL - 4,
                height: (o.h || 5) * CELL - 4,
                background: "repeating-linear-gradient(45deg, rgba(249,115,22,.5) 0 10px, rgba(220,38,38,.35) 10px 20px)",
                border: "2px solid #C2410C",
                borderRadius: 4
              }}
            />
          ))}
          {/* gas leak — green gas hanging over the affected zones */}
          {state.objects
            .filter((o) => o.type === "gas")
            .map((o) =>
              ZONE_LIST.filter((zl) => (o.zones || []).includes(zl.z)).map((zl) => (
                <div
                  key={o.id + "-" + zl.z}
                  className="absolute pointer-events-none animate-pulse"
                  style={{
                    left: zl.x0 * CELL,
                    top: zl.y0 * CELL,
                    width: 8 * CELL,
                    height: 8 * CELL,
                    background: "radial-gradient(circle at 50% 50%, rgba(34,197,94,.42), rgba(21,128,61,.22))",
                    border: "3px dashed rgba(22,163,74,.9)",
                    boxShadow: "inset 0 0 90px rgba(22,163,74,.45)",
                    borderRadius: 6
                  }}
                >
                  <div className="absolute top-2 left-1/2 -translate-x-1/2 flex items-center gap-1 text-white font-bold text-sm px-2 py-0.5 rounded-full bg-green-800/95 shadow whitespace-nowrap">
                    <Wind className="w-3.5 h-3.5" /> GAS LEAK
                  </div>
                </div>
              ))
            )}
          {/* smoke */}
          {state.objects.filter((o) => o.type === "smoke").map((o) => (
            <div
              key={o.id}
              className="absolute pointer-events-none"
              style={{
                left: (o.x - 1) * CELL + 1,
                top: (o.y - 1) * CELL + 1,
                width: 3 * CELL - 2,
                height: 3 * CELL - 2,
                background: "radial-gradient(circle, rgba(120,113,108,.55), rgba(120,113,108,.25))",
                border: "2px dashed #57534E",
                borderRadius: 6
              }}
            />
          ))}
          {/* celestial shrine — stands until a character claims it */}
          {state.objects.filter((o) => o.type === "shrine" && !o.used).map((o) => (
            <div
              key={"shrine" + o.id}
              className="absolute pointer-events-none flex items-center justify-center rounded-md animate-pulse"
              style={{
                left: o.x * CELL + 2,
                top: o.y * CELL + 2,
                width: CELL - 4,
                height: CELL - 4,
                background: "radial-gradient(circle, #FFFBEB, #FCD34D 55%, #B45309)",
                border: "2px solid #FDE68A",
                boxShadow: "0 0 18px 5px rgba(253,230,138,.9)"
              }}
            >
              <span style={{ fontSize: 17, lineHeight: 1 }}>✦</span>
              <span className="absolute -top-2 left-1/2 -translate-x-1/2 text-[6px] font-black bg-amber-800 text-white px-1 rounded whitespace-nowrap">
                SHRINE
              </span>
            </div>
          ))}
          {/* surprise party marker */}
          {state.objects.filter((o) => o.type === "party").map((o) => (
            <div
              key={o.id}
              className="absolute pointer-events-none flex items-center justify-center rounded-md animate-pulse"
              style={{
                left: o.x * CELL + 1,
                top: o.y * CELL + 1,
                width: CELL - 2,
                height: CELL - 2,
                background: "radial-gradient(circle, #FDE68A, #DB2777)",
                border: "2px solid #BE185D",
                boxShadow: "0 0 14px rgba(219,39,119,.9)"
              }}
            >
              <span style={{ fontSize: 16, lineHeight: 1 }}>🎉</span>
              <span
                className="absolute -top-2 left-1/2 -translate-x-1/2 text-[6px] font-black bg-pink-700 text-white px-1 rounded"
                style={{ whiteSpace: "nowrap" }}
              >
                PARTY
              </span>
            </div>
          ))}
          {/* aura overlays: Turtinator's shell circle + lantern buff radius */}
          {pieces.filter((q) => q.kind === "hero" && q.defId === "turtinator").map((q) => {
            const r = (q.effects || []).some((e) => e.kind === "baImmune") ? 3 : 2;
            return (
              <div
                key={"shell" + q.id}
                className="absolute pointer-events-none rounded-full"
                style={{
                  left: q.pos.x * CELL + CELL / 2 - ((2 * r + 1) * CELL) / 2,
                  top: q.pos.y * CELL + CELL / 2 - ((2 * r + 1) * CELL) / 2,
                  width: (2 * r + 1) * CELL,
                  height: (2 * r + 1) * CELL,
                  border: "2px dashed rgba(13,148,136,.75)",
                  background: "rgba(13,148,136,.07)"
                }}
              />
            );
          })}
          {state.objects.filter((o) => o.type === "lantern").map((o) => (
            <div
              key={"lring" + o.id}
              className="absolute pointer-events-none rounded-full"
              style={{
                left: o.x * CELL + CELL / 2 - (5 * CELL) / 2,
                top: o.y * CELL + CELL / 2 - (5 * CELL) / 2,
                width: 5 * CELL,
                height: 5 * CELL,
                border: "2px solid #FACC15",
                background: "rgba(250,204,21,.10)",
                boxShadow: "0 0 10px rgba(250,204,21,.8)"
              }}
            />
          ))}
          {/* totems, lanterns, flowers, campfires */}
          {state.objects.filter((o) => ["totem", "lantern", "flower", "campfire"].includes(o.type)).map((o) => (
            <div
              key={o.id}
              className="absolute pointer-events-none flex items-center justify-center rounded-sm"
              style={{
                left: o.x * CELL + 5,
                top: o.y * CELL + 5,
                width: CELL - 10,
                height: CELL - 10,
                background:
                  o.type === "totem"
                    ? "transparent"
                    : o.type === "lantern"
                      ? "transparent"
                      : o.type === "flower"
                        ? "transparent"
                        : "radial-gradient(circle, #FDBA74, #DC2626)",
                border: o.type === "totem" || o.type === "lantern" || o.type === "flower" ? "none" : "2px solid rgba(0,0,0,.45)",
                boxShadow: o.type === "campfire" ? "0 0 10px rgba(251,146,60,.9)" : o.type === "totem" || o.type === "lantern" || o.type === "flower" ? "none" : "2px 2px 4px rgba(0,0,0,.3)",
                borderRadius: o.type === "flower" ? 99 : 4,
                fontSize: 10,
                color: "hsl(var(--theme-primary-foreground-text-1))",
                fontWeight: 800,
                textShadow: "0 1px 2px #000"
              }}
            >
              {o.type === "totem" ? (
                <SpriteImage src={HEX_TOTEM_ART} alt="Totem" trim className="h-full w-full object-contain" />
              ) : o.type === "lantern" ? (
                <SpriteImage src={LANTERN_ART} alt="Lantern" trim className="h-full w-full object-contain" />
              ) : o.type === "flower" ? (
                <SpriteImage src={FLOWER_ART} alt="Flower" trim className="h-full w-full object-contain" />
              ) : "🔥"}
              {o.type !== "campfire" && <span style={{ position: "absolute", bottom: -2, right: -4, background: "rgba(0,0,0,.65)", borderRadius: 4, padding: "0 2px", fontSize: 8 }}>{o.hp}</span>}
            </div>
          ))}
          {/* Oakley's aura — a green circle reaching three spaces around him */}
          {pieces
            .filter((p) => p.kind === "hero" && p.defId === "oakley")
            .map((p) => {
              const r = 3.5 * CELL;
              return (
                <div
                  key={"oakley-radius-" + p.id}
                  className="absolute pointer-events-none"
                  style={{
                    left: p.pos.x * CELL + CELL / 2 - r,
                    top: p.pos.y * CELL + CELL / 2 - r,
                    width: r * 2,
                    height: r * 2,
                    borderRadius: "50%",
                    border: "3px solid rgba(22,163,74,.9)",
                    background: "rgba(22,163,74,.10)",
                    boxShadow: "0 0 12px rgba(22,163,74,.35) inset"
                  }}
                />
              );
            })}
          {/* highlights */}
          {highlights &&
            Object.entries(highlights).map(([key, type]) => {
              const [x, y] = key.split(",").map(Number);
              const st = HL_STYLE[type] || HL_STYLE.move;
              return (
                <div
                  key={"hl" + key}
                  className={cn("absolute pointer-events-none", type === "target" && "animate-pulse")}
                  style={
                    st.dot
                      ? { left: x * CELL + CELL / 2 - 7, top: y * CELL + CELL / 2 - 7, width: 14, height: 14, borderRadius: 99, background: st.color, opacity: 0.85, boxShadow: "0 0 0 2px rgba(255,255,255,.7)" }
                      : { left: x * CELL + 3, top: y * CELL + 3, width: CELL - 6, height: CELL - 6, borderRadius: 4, border: `3px solid ${st.color}`, background: st.color + "22" }
                  }
                />
              );
            })}
          {/* pieces */}
          {pieces.map((p) => {
            // concentric rings: lantern buff (amber), Fiery Personality (orange),
            // Sigil of Death (red)
            const lit = pieces.some((l) => l.kind === "hero" && l.defId === "lantern_keeper" && l.playerId !== p.playerId && !losBlocked(state, l.pos, p.pos, false));
            const fiery = (p.upgrades || []).includes("fiery_personality");
            const sigil = (p.effects || []).some((e) => e.kind === "vuln");
            let spread = 0;
            const rings = [];
            if (lit) {
              spread += 3;
              rings.push(`0 0 0 ${spread}px rgba(234,179,8,.85)`);
            }
            if (fiery) {
              spread += 3;
              rings.push(`0 0 0 ${spread}px rgba(249,115,22,.95)`);
            }
            if (sigil) {
              spread += 3;
              rings.push(`0 0 0 ${spread}px rgba(190,18,60,.95)`);
            }
            // summons with their own sprite (Irina's Attack Dog) draw it instead of a token
            const art = pieceArt(state, p);
            const asSprite = p.kind === "summon" ? !!art : isSprite(heroDef(state, p));
            return (
            <div
              key={p.id}
              className="absolute pointer-events-none"
              style={{
                left: p.pos.x * CELL + 4 + (p._si - (stackInfo[k(p.pos.x, p.pos.y)].total - 1) / 2) * 9,
                top: p.pos.y * CELL + 2,
                width: CELL - 8,
                borderRadius: 999,
                boxShadow: rings.length ? rings.join(", ") : undefined
              }}
            >
              {asSprite ? (
                <SpriteImage
                  src={art}
                  alt={p.name}
                  trim={art === FENRIR_WEREWOLF_ART || art === OLAF_SLEEP_ART}
                  className={cn("object-contain transition-all", p.underground && "opacity-50")}
                  style={{
                    width: CELL - 2,
                    height: CELL - 2,
                    marginLeft: -3,
                    marginTop: -4,
                    imageRendering: "pixelated",
                    filter:
                      selectedId === p.id
                        ? "drop-shadow(0 0 3px rgba(255,255,255,.95)) drop-shadow(1px 2px 1px rgba(0,0,0,.55))"
                        : "drop-shadow(1px 2px 1px rgba(0,0,0,.55))"
                  }}
                />
              ) : (
                <div
                  className={cn(
                    "rounded-full flex items-center justify-center text-white shadow-lg border-2 transition-all p-[2px] overflow-hidden",
                    selectedId === p.id && "ring-4 ring-white/90 z-10",
                    p.underground && "opacity-50"
                  )}
                  style={{
                    width: CELL - 8,
                    height: CELL - 8,
                    background: colorOf(p),
                    borderColor: "rgba(255,255,255,.85)",
                    borderStyle: p.underground ? "dashed" : "solid"
                  }}
                >
                  {p.kind === "hero" && art ? (
                    <Image
                      src={art}
                      alt={p.name}
                      className="w-full h-full rounded-full object-cover object-top bg-black/20"
                      style={{ imageRendering: "pixelated" }}
                    />
                  ) : p.kind === "summon" ? (
                    <Skull className="w-4 h-4" />
                  ) : (
                    <span className="font-extrabold" style={{ fontSize: 11 }}>{initials(p.name)}</span>
                  )}
                </div>
              )}
              <div className="h-1.5 mt-0.5 rounded-full bg-black/40 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: Math.max(0, Math.min(100, (p.hp / p.maxHp) * 100)) + "%",
                    background: colorOf(p)
                  }}
                />
              </div>
              {/* ready abilities: silver tactical, gold ultimate */}
              {p.kind === "hero" && <AbilityBadges state={state} piece={p} />}
              {/* badges hang below the piece so they never cover the sprite */}
              {statuses(p, state).slice(0, 3).map((s, i) => (
                <span
                  key={i}
                  className={cn("absolute text-[7px] font-bold px-1 rounded-sm whitespace-nowrap pointer-events-none", s.cls)}
                  style={{ left: i * 30, top: "calc(100% + 1px)" }}
                >
                  {s.label}
                </span>
              ))}
            </div>
            );
          })}
        </div>
      </div>
      {/* zoom controls */}
      <div className="absolute top-2 right-2 flex gap-1">
        {[
          { icon: Plus, fn: () => setView((v) => ({ ...v, scale: Math.min(2.6, v.scale * 1.2) })) },
          { icon: Minus, fn: () => setView((v) => ({ ...v, scale: Math.max(0.35, v.scale / 1.2) })) },
          { icon: Maximize, fn: fit }
        ].map((b, i) => (
          <button
            key={i}
            onClick={b.fn}
            className="bg-white/95 hover:bg-white rounded-md shadow px-1.5 py-1 text-slate-800 border border-[hsl(var(--theme-primary-border-1))]"
          >
            <b.icon className="w-4 h-4" />
          </button>
        ))}
      </div>
      <div className="absolute bottom-2 left-2 text-[10px] text-[#5D4037]/80 bg-white/50 rounded px-1.5 py-0.5 pointer-events-none">
        drag to pan · scroll to zoom · click to select
      </div>
    </div>
  );
}