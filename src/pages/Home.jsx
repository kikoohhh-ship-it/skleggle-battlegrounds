import React from "react";
import { Link } from "react-router-dom";
import { Swords, Hammer, Play, Users } from "lucide-react";
import TopNav from "@/components/skleggle/TopNav";
import ProfileBanner from "@/components/skleggle/ProfileBanner";
import { MED_PAGE } from "@/lib/medieval";

export default function Home() {
  return (
    <div className={`${MED_PAGE} p-4`}>
      <TopNav className="mx-auto max-w-4xl" />
      <div className="flex items-center justify-center py-10">
        <div className="w-full max-w-3xl space-y-10 text-center">
          <header className="space-y-4">
            <div className="flex flex-col items-center justify-center gap-4">
              <span className="flex h-16 w-16 items-center justify-center rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] shadow-[inset_0_-3px_0_rgba(0,0,0,.45),0_4px_0_#0a0806]">
                <Swords className="w-9 h-9 text-[#E8C15A]" />
              </span>
              <h1 className="font-pixel text-lg sm:text-2xl lg:text-3xl leading-relaxed text-[#E8C15A] [text-shadow:3px_3px_0_#0a0806]">
                SKLEGGLE BATTLEGROUNDS
              </h1>
            </div>
            <p className="text-[#B9A98C] max-w-xl mx-auto text-sm sm:text-base">
              A hero-based battle royale board game. Draft your team, master their abilities, and be the last one standing.
            </p>
          </header>

          <div className="grid sm:grid-cols-3 gap-4">
            <Link
              to="/play"
              className="group rounded-lg border-2 border-[#E8C15A] bg-[#C89B3C] text-[#1D1611] p-7 flex flex-col items-center gap-3 shadow-[inset_0_-4px_0_rgba(0,0,0,.2),0_4px_0_#0a0806] hover:bg-[#E0B654] transition-colors"
            >
              <Play className="w-10 h-10" />
              <span className="font-pixel-display font-bold uppercase tracking-wide text-xl">Play a game</span>
              <span className="text-sm text-[#1D1611]/80">Host a lobby or join with a code</span>
            </Link>

            <Link
              to="/characters"
              className="group rounded-lg border-2 border-[#C89B3C] bg-[#241B15] p-7 flex flex-col items-center gap-3 shadow-[inset_0_0_0_2px_#332820,0_4px_0_#0a0806] hover:bg-[#2E241C] transition-colors"
            >
              <Users className="w-10 h-10 text-[#E8C15A]" />
              <span className="font-pixel-display font-bold uppercase tracking-wide text-xl text-[#E8C15A]">Characters</span>
              <span className="text-sm text-[#B9A98C]">Sprites, stats and every ability</span>
            </Link>

            <Link
              to="/editor"
              className="group rounded-lg border-2 border-[#C89B3C] bg-[#241B15] p-7 flex flex-col items-center gap-3 shadow-[inset_0_0_0_2px_#332820,0_4px_0_#0a0806] hover:bg-[#2E241C] transition-colors"
            >
              <Hammer className="w-10 h-10 text-[#E8C15A]" />
              <span className="font-pixel-display font-bold uppercase tracking-wide text-xl text-[#E8C15A]">Editor</span>
              <span className="text-sm text-[#B9A98C]">Characters, stats and the card deck</span>
            </Link>
          </div>

          <ProfileBanner />
        </div>
      </div>
    </div>
  );
}