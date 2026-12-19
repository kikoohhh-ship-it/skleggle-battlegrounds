import React, { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import TopNav from "@/components/skleggle/TopNav";
import CharacterCard from "@/components/skleggle/CharacterCard";
import { Input } from "@/components/ui/input";
import { skGetRoster } from "@/lib/skleggle";

// The full character roster: every playable character with its sprite, stats,
// abilities and summons.
export default function CharactersPage() {
  const [heroes, setHeroes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");

  useEffect(() => {
    let live = true;
    skGetRoster()
      .then((r) => {
        if (live && r && r.heroes) setHeroes(r.heroes);
      })
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, []);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return heroes;
    return heroes.filter(
      (h) =>
        h.name.toLowerCase().includes(q) ||
        [h.passive, h.tactical, h.ultimate].some((a) => a && (a.name.toLowerCase().includes(q) || a.text.toLowerCase().includes(q)))
    );
  }, [heroes, query]);

  return (
    <div className="min-h-screen p-4 text-[#F0E4C8]">
      <div className="mx-auto max-w-6xl space-y-5">
        <TopNav />

        <header className="space-y-3">
          <h1 className="font-pixel text-base sm:text-xl text-[#E8C15A] [text-shadow:2px_2px_0_#15120F]">CHARACTERS</h1>
          <p className="max-w-2xl text-sm text-[#B9A98C]">
            Every character in the game with their stats, passive, tactical and ultimate. Characters who
            summon have their summons listed with what those summons do.
          </p>
        </header>

        <div className="relative max-w-sm">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#B9A98C]" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search a character or ability"
            className="pl-8 border-2 border-[#5A4630] bg-[#1D1611] text-[#F0E4C8] placeholder:text-[#8a7a63]"
          />
        </div>

        {loading ? (
          <p className="py-10 text-center text-sm text-[#B9A98C]">Loading the roster…</p>
        ) : shown.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#B9A98C]">No characters match that search.</p>
        ) : (
          <>
            <p className="font-pixel-display text-xs font-bold uppercase tracking-wide text-[#C89B3C]">
              {shown.length} character{shown.length === 1 ? "" : "s"}
            </p>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((def) => (
                <CharacterCard key={def.id} def={def} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}