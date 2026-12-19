import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import RosterCard from "@/components/skleggle/RosterCard";
import { skGetRoster, skSaveRoster, skResetHero } from "@/lib/skleggle";

// game-wide values for one hero assembled from the saved record
function payloadOf(hero) {
  return {
    heroId: hero.id,
    hp: hero.hp,
    movement: hero.movement,
    range: hero.range,
    baType: hero.baDamage.type,
    baValue: hero.baDamage.value != null ? hero.baDamage.value : null,
    baCount: hero.baDamage.count != null ? hero.baDamage.count : null,
    baMult: hero.baDamage.mult != null ? hero.baDamage.mult : null,
    passiveName: hero.passive.name,
    tacticalName: hero.tactical.name,
    ultimateName: hero.ultimate.name
  };
}

function withEdits(hero, edit) {
  if (!edit) return hero;
  const next = { ...hero };
  if (edit.hp !== undefined) next.hp = edit.hp === "" ? hero.hp : edit.hp;
  if (edit.movement !== undefined) next.movement = edit.movement === "" ? hero.movement : edit.movement;
  if (edit.range !== undefined) next.range = edit.range === "" ? hero.range : edit.range;
  if (edit.baType !== undefined) {
    next.baDamage =
      edit.baType === "dice"
        ? { type: "dice", count: hero.baDamage.count || 1, mult: hero.baDamage.mult || 1 }
        : { type: "fixed", value: hero.baDamage.value || 0 };
  }
  if (edit.baValue !== undefined) next.baDamage = { ...next.baDamage, type: "fixed", value: edit.baValue === "" ? 0 : edit.baValue };
  if (edit.baCount !== undefined) next.baDamage = { ...next.baDamage, type: "dice", count: edit.baCount === "" ? 1 : edit.baCount };
  if (edit.baMult !== undefined) next.baDamage = { ...next.baDamage, type: "dice", mult: edit.baMult === "" ? 1 : edit.baMult };
  if (edit.passiveName !== undefined) next.passive = { ...next.passive, name: edit.passiveName };
  if (edit.tacticalName !== undefined) next.tactical = { ...next.tactical, name: edit.tacticalName };
  if (edit.ultimateName !== undefined) next.ultimate = { ...next.ultimate, name: edit.ultimateName };
  return next;
}

// keep the saved card in sync with what the server stored
function payloadPatch(hero, saved) {
  return {
    ...hero,
    hp: saved.hp,
    movement: saved.movement,
    range: saved.range,
    baDamage: saved.baDamage,
    passive: saved.passive,
    tactical: saved.tactical,
    ultimate: saved.ultimate
  };
}

export default function CharacterEditor({ token }) {
  const { toast } = useToast();
  const [heroes, setHeroes] = useState([]);
  const [overrideIds, setOverrideIds] = useState([]);
  const [edits, setEdits] = useState({});
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const apply = (r) => {
    setHeroes(r.heroes || []);
    setOverrideIds(r.overrideIds || []);
  };

  useEffect(() => {
    let live = true;
    skGetRoster()
      .then((r) => {
        if (!live) return;
        if (r.error) toast({ title: "Could not load the roster", description: r.error, variant: "destructive" });
        else apply(r);
      })
      .catch((e) => toast({ title: "Could not load the roster", description: e.message, variant: "destructive" }))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const effective = useMemo(() => heroes.map((h) => withEdits(h, edits[h.id])), [heroes, edits]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? effective.filter((h) => h.name.toLowerCase().includes(q)) : effective;
  }, [effective, query]);

  const save = async (hero) => {
    setBusy(true);
    try {
      const r = await skSaveRoster([payloadOf(hero)], token);
      if (r.error) throw new Error(r.error);
      apply(r);
      setEdits((e) => {
        const next = { ...e };
        delete next[hero.id];
        return next;
      });
      setHeroes((hs) => hs.map((h) => (h.id === hero.id ? payloadPatch(h, hero) : h)));
      toast({ title: `${hero.name} saved`, description: "New games use these values." });
    } catch (e) {
      toast({ title: "Could not save", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const reset = async (hero) => {
    setBusy(true);
    try {
      const r = await skResetHero(hero.id, token);
      if (r.error) throw new Error(r.error);
      apply(r);
      setEdits((e) => {
        const next = { ...e };
        delete next[hero.id];
        return next;
      });
      toast({ title: `${hero.name} restored to the printed card` });
    } catch (e) {
      toast({ title: "Could not restore", description: e.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative max-w-sm flex-1">
          <Search className="w-4 h-4 absolute left-2 top-2.5 text-[#B9A98C]" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search a character…" className="pl-8 border-2 border-[#5A4630] bg-[#1D1611] text-[#F0E4C8] placeholder:text-[#8a7a63]" />
        </div>
        <span className="text-xs text-[#B9A98C]">Saved values apply to every new game.</span>
      </div>

      {loading ? (
        <p className="text-[#B9A98C] text-sm">Loading the roster…</p>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {shown.map((hero) => (
            <RosterCard
              key={hero.id}
              hero={hero}
              dirty={!!edits[hero.id]}
              customised={overrideIds.includes(hero.id)}
              busy={busy}
              onChange={(patch) => setEdits((e) => ({ ...e, [hero.id]: { ...(e[hero.id] || {}), ...patch } }))}
              onSave={() => save(hero)}
              onReset={() => reset(hero)}
            />
          ))}
        </div>
      )}
    </div>
  );
}