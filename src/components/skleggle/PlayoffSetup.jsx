import React from "react";
import { Button } from "@/components/ui/button";
import { ArrowUp, ArrowDown, Star, Save } from "lucide-react";
import { MED_PANEL, MED_BTN, MED_BTN_ON, MED_INPUT } from "@/lib/medieval";

const KINDS = [
  { key: "starred", label: "Starred" },
  { key: "upgrade", label: "Upgrades" },
  { key: "item", label: "Items" }
];

// The host's playoff setup: the draft order (which is also the turn order) and
// how many starting cards of each kind every player is dealt after the draft.
export default function PlayoffSetup({ lobby, setup, onChange, onSave, isHost, busy, dirty, hideSave }) {
  if (!lobby.playoff || !lobby.playoff.enabled || !setup) return null;
  const byId = (id) => lobby.players.find((p) => p.id === id) || { name: "?", color: "#666" };

  const move = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= setup.order.length) return;
    const order = [...setup.order];
    [order[i], order[j]] = [order[j], order[i]];
    onChange({ ...setup, order });
  };

  const setCount = (pid, key, value) => {
    const n = Math.max(0, Math.min(5, Math.floor(Number(value) || 0)));
    onChange({ ...setup, cards: { ...setup.cards, [pid]: { ...setup.cards[pid], [key]: n } } });
  };

  return (
    <section className={`${MED_PANEL} p-4 space-y-3`}>
      <div className="flex items-center gap-2 flex-wrap">
        <Star className="w-4 h-4 text-[#E8C15A]" />
        <h2 className="font-pixel-display font-bold uppercase tracking-wide text-lg text-[#E8C15A]">Playoff setup</h2>
      </div>
      <p className="text-xs text-[#B9A98C]">
        The draft order below is also the turn order — the first player drafts first and takes the first turn. After the
        draft each player is dealt their starting cards at random and picks which of their heroes takes each one, before
        any hero is placed on the board.
      </p>

      <div className="space-y-2">
        {setup.order.map((pid, i) => {
          const p = byId(pid);
          const cards = setup.cards[pid] || { starred: 0, upgrade: 0, item: 0 };
          return (
            <div key={pid} className="rounded border border-[#5A4630] bg-[#1D1611] p-2 space-y-2">
              <div className="flex items-center gap-2">
                <span className="w-5 text-center font-pixel-display text-xs font-bold text-[#E8C15A]">{i + 1}</span>
                <span className="w-4 h-4 rounded-full border border-black/40" style={{ background: p.color }} />
                <span className="text-sm font-semibold flex-1 truncate">{p.name}</span>
                {isHost && (
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" className={`${MED_BTN} px-2`} disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up">
                      <ArrowUp className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="outline" className={`${MED_BTN} px-2`} disabled={i === setup.order.length - 1} onClick={() => move(i, 1)} aria-label="Move down">
                      <ArrowDown className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {KINDS.map(({ key, label }) => (
                  <label key={key} className="text-[10px] uppercase tracking-wide text-[#B9A98C] block">
                    {label}
                    {isHost ? (
                      <input
                        type="number"
                        min={0}
                        max={5}
                        value={cards[key]}
                        onChange={(e) => setCount(pid, key, e.target.value)}
                        className={`mt-0.5 w-full h-8 rounded-none border-2 px-2 text-sm ${MED_INPUT}`}
                      />
                    ) : (
                      <div className="mt-0.5 h-8 flex items-center px-2 text-sm font-bold text-[#F0E4C8] rounded border border-[#5A4630] bg-[#241B15]">
                        {cards[key]}
                      </div>
                    )}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      {hideSave ? null : isHost ? (
        <Button onClick={onSave} disabled={busy || !dirty} className={`${MED_BTN} ${MED_BTN_ON} w-full`}>
          <Save className="w-3.5 h-3.5" /> {dirty ? "Save playoff setup" : "Playoff setup saved"}
        </Button>
      ) : (
        <p className="text-xs text-[#B9A98C]">Only the host can change the playoff setup.</p>
      )}
    </section>
  );
}