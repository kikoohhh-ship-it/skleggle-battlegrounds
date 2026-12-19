import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import DeckCard from "@/components/skleggle/DeckCard";
import { skGetDeck, skSaveDeck } from "@/lib/skleggle";

const FILTERS = [
  { key: "all", label: "All" },
  { key: "event", label: "Events" },
  { key: "upgrade", label: "Upgrades" },
  { key: "item", label: "Items" }
];

// Deck editor: take cards out of the deck and change the numbers they use.
export default function DeckEditor({ token }) {
  const { toast } = useToast();
  const [cards, setCards] = useState([]);
  const [edits, setEdits] = useState({});
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [busyId, setBusyId] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    skGetDeck()
      .then((r) => {
        if (!live) return;
        if (r.error) toast({ title: "Could not load the deck", description: r.error, variant: "destructive" });
        else setCards(r.cards || []);
      })
      .catch((e) => toast({ title: "Could not load the deck", description: e.message, variant: "destructive" }))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const editOf = (card) => {
    const e = edits[card.id];
    if (!e) return card;
    const values = { ...card.values };
    let starred = card.starred;
    Object.entries(e.values || {}).forEach(([k, v]) => {
      if (k === "starred") {
        starred = !!v;
        return;
      }
      if (values[k]) values[k] = { ...values[k], value: v === "" ? values[k].default : v };
    });
    return { ...card, starred, included: e.excluded === undefined ? card.included : !e.excluded, values };
  };

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return cards.map(editOf).filter((c) => {
      if (filter !== "all" && c.type !== filter) return false;
      return q ? c.name.toLowerCase().includes(q) || c.text.toLowerCase().includes(q) : true;
    });
  }, [cards, edits, query, filter]);

  const included = cards.map(editOf).filter((c) => c.included).length;

  // the Zone of Extinction count, edited right at the top of the editor
  const zoeCard = cards.find((c) => c.id === "zoe");
  const zoeSaved = zoeCard ? Number(zoeCard.values.count.value) : 12;
  const [zoeCount, setZoeCount] = useState("");
  useEffect(() => {
    setZoeCount(String(zoeSaved));
  }, [zoeSaved]);

  const saveZoeCount = () => {
    if (!zoeCard) return;
    const n = Math.max(0, Math.min(12, Number(zoeCount) || 0));
    setZoeCount(String(n));
    save(zoeCard, { excluded: !zoeCard.included, values: { count: n } });
  };

  const patch = (cardId, p) =>
    setEdits((e) => {
      const cur = e[cardId] || {};
      return { ...e, [cardId]: { ...cur, ...p, values: { ...(cur.values || {}), ...(p.values || {}) } } };
    });

  const save = async (card, payload) => {
    setBusyId(card.id);
    try {
      const r = await skSaveDeck(card.id, payload, token);
      if (r.error) throw new Error(r.error);
      setCards(r.cards || []);
      setEdits((e) => {
        const next = { ...e };
        delete next[card.id];
        return next;
      });
      toast({ title: `${card.name} saved`, description: "New games use this deck." });
    } catch (e) {
      toast({ title: "Could not save the card", description: e.message, variant: "destructive" });
    } finally {
      setBusyId(null);
    }
  };

  const saveCard = (card) => {
    const values = {};
    Object.entries(card.values || {}).forEach(([k, v]) => {
      values[k] = v.value;
    });
    // upgrades carry their star: 1 = starred, 0 = not starred
    if (card.type === "upgrade") values.starred = card.starred ? 1 : 0;
    save(card, { excluded: !card.included, values });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 flex-wrap">
        <div className="relative max-w-sm flex-1">
          <Search className="w-4 h-4 absolute left-2 top-2.5 text-[#B9A98C]" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a card…" className="pl-8 border-2 border-[#5A4630] bg-[#1D1611] text-[#F0E4C8] placeholder:text-[#8a7a63]" />
        </div>
        <div className="flex gap-1">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={
                "px-2.5 py-1.5 font-pixel-display text-[10px] font-bold uppercase tracking-wide rounded-none border-2 transition-colors " +
                (filter === f.key
                  ? "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611]"
                  : "border-[#C89B3C] bg-[#3A2C20] text-[#F0E4C8] hover:bg-[#4E3A29] hover:text-white")
              }
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-xs text-[#B9A98C] ml-auto">
          {included} of {cards.length} cards in the deck
        </span>
      </div>

      {!loading && zoeCard && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border-2 border-[hsl(var(--theme-muted-border-1))] bg-[hsl(var(--theme-card-background-2))] px-3 py-2">
          <span className="text-xs font-bold text-black/80">Zone of Extinction cards in the deck</span>
          <Input
            type="number"
            min={0}
            max={12}
            value={zoeCount}
            onChange={(e) => setZoeCount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") saveZoeCount();
            }}
            className="h-7 w-16 px-1 text-xs bg-white"
          />
          <span className="text-[10px] text-black/60">0–12</span>
          <Button
            size="sm"
            className="h-7 text-xs ml-auto bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-accent-foreground-background-1))]"
            disabled={busyId === "zoe" || String(zoeSaved) === String(zoeCount)}
            onClick={saveZoeCount}
          >
            Save
          </Button>
          {!zoeCard.included && (
            <span className="text-[10px] font-bold text-[hsl(var(--theme-destructive-text-1))]">Card is removed from the deck below, so no ZOEs will be used.</span>
          )}
        </div>
      )}

      {loading ? (
        <p className="text-[#B9A98C] text-sm">Loading the deck…</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {shown.map((card) => (
            <DeckCard
              key={card.id}
              card={card}
              dirty={!!edits[card.id]}
              busy={busyId === card.id}
              onToggle={(included) => patch(card.id, { excluded: !included })}
              onValue={(key, v) => patch(card.id, { values: { [key]: v } })}
              onStar={(v) => patch(card.id, { values: { starred: v ? 1 : 0 } })}
              onSave={() => saveCard(card)}
              onReset={() => save(card, { excluded: false, values: {} })}
            />
          ))}
        </div>
      )}
    </div>
  );
}