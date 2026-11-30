import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Unlock, Users, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreatorLock from "@/components/skleggle/CreatorLock";
import CharacterEditor from "@/components/skleggle/CharacterEditor";
import DeckEditor from "@/components/skleggle/DeckEditor";

const TABS = [
  { key: "characters", label: "Characters", icon: Users },
  { key: "deck", label: "Deck", icon: Layers }
];

export default function EditorPage() {
  const [token, setToken] = useState(() => window.sessionStorage.getItem("skleggleCreator") || "");
  const [tab, setTab] = useState("characters");

  if (!token) return <CreatorLock onUnlock={setToken} />;

  const lock = () => {
    window.sessionStorage.removeItem("skleggleCreator");
    setToken("");
  };

  return (
    <div className="max-w-[1500px] mx-auto p-4 lg:p-6 space-y-4">
      <div className="flex items-center gap-3 flex-wrap">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-[hsl(var(--theme-secondary-text-1))] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back
        </Link>
        <h1 className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">Editor</h1>
        <Button size="sm" variant="outline" className="ml-auto h-7 text-xs gap-1" onClick={lock}>
          <Unlock className="w-3 h-3" /> Lock
        </Button>
      </div>

      <nav className="flex gap-1 border-b border-border">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={
                "inline-flex items-center gap-1.5 text-sm font-bold px-4 py-2 -mb-px border-b-2 transition-colors " +
                (active ? "border-[#8B4513] text-[#8B4513]" : "border-transparent text-muted-foreground hover:text-foreground")
              }
            >
              <Icon className="w-4 h-4" /> {t.label}
            </button>
          );
        })}
      </nav>

      {tab === "characters" ? <CharacterEditor token={token} /> : <DeckEditor token={token} />}
    </div>
  );
}