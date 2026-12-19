import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Unlock, Users, Layers } from "lucide-react";
import { Button } from "@/components/ui/button";
import CreatorLock from "@/components/skleggle/CreatorLock";
import CharacterEditor from "@/components/skleggle/CharacterEditor";
import DeckEditor from "@/components/skleggle/DeckEditor";
import { MED_PAGE, MED_BTN, MED_TITLE } from "@/lib/medieval";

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
    <div className={`${MED_PAGE} p-4 lg:p-6`}>
      <div className="mx-auto max-w-[1500px] space-y-4">
        <div className="flex items-center gap-3 flex-wrap">
          <Link to="/" className="inline-flex items-center gap-1 text-sm font-bold text-[#E8C15A] hover:underline">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <h1 className={`${MED_TITLE} text-base sm:text-lg`}>EDITOR</h1>
          <Button size="sm" variant="outline" className={`ml-auto h-7 gap-1 ${MED_BTN}`} onClick={lock}>
            <Unlock className="w-3 h-3" /> Lock
          </Button>
        </div>

        <nav className="flex gap-1 border-b-2 border-[#5A4630]">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                onClick={() => setTab(t.key)}
                className={
                  "inline-flex items-center gap-1.5 px-4 py-2 -mb-0.5 border-b-2 font-pixel-display text-xs font-bold uppercase tracking-wide transition-colors " +
                  (active ? "border-[#E8C15A] text-[#E8C15A]" : "border-transparent text-[#B9A98C] hover:text-[#F0E4C8]")
                }
              >
                <Icon className="w-4 h-4" /> {t.label}
              </button>
            );
          })}
        </nav>

        {tab === "characters" ? <CharacterEditor token={token} /> : <DeckEditor token={token} />}
      </div>
    </div>
  );
}