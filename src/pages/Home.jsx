import React from "react";
import { Link } from "react-router-dom";
import { Swords, Hammer, Play, Users } from "lucide-react";
import TopNav from "@/components/skleggle/TopNav";
import ProfileBanner from "@/components/skleggle/ProfileBanner";

export default function Home() {
  return (
    <div className="min-h-[calc(100vh-2rem)] p-4">
      <TopNav className="mx-auto max-w-3xl" />
      <div className="flex items-center justify-center py-10">
        <div className="w-full max-w-3xl space-y-10 text-center">
          <header className="space-y-3">
            <div className="flex items-center justify-center gap-3">
              <Swords className="w-10 h-10 text-[hsl(var(--theme-primary-text-1))]" />
              <h1 className="font-serif font-black text-4xl lg:text-5xl text-[hsl(var(--theme-primary-text-1))]">Skleggle Battlegrounds</h1>
            </div>
            <p className="text-muted-foreground max-w-xl mx-auto">A hero-based battle royale board game. Draft your team, master their abilities, and be the last one standing.

            </p>
          </header>

          <div className="grid sm:grid-cols-3 gap-4">
            <Link
              to="/play"
              className="group rounded-2xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-[hsl(var(--theme-primary-background-1))] text-white p-8 flex flex-col items-center gap-3 shadow-lg hover:bg-[hsl(var(--theme-secondary-foreground-background-1))] transition-colors">
              
              <Play className="w-10 h-10" />
              <span className="font-serif font-black text-2xl">Play a game</span>
              <span className="text-sm text-white/80">Host a lobby or join with a code</span>
            </Link>

            <Link
              to="/characters"
              className="group rounded-2xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-card p-8 flex flex-col items-center gap-3 shadow-sm hover:bg-[#8B4513]/5 transition-colors">
              
              <Users className="w-10 h-10 text-[hsl(var(--theme-primary-text-1))]" />
              <span className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">Characters</span>
              <span className="text-sm text-muted-foreground">Sprites, stats and every ability</span>
            </Link>

            <Link
              to="/editor"
              className="group rounded-2xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-card p-8 flex flex-col items-center gap-3 shadow-sm hover:bg-[#8B4513]/5 transition-colors">
              
              <Hammer className="w-10 h-10 text-[hsl(var(--theme-primary-text-1))]" />
              <span className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))]">Editor</span>
              <span className="text-sm text-muted-foreground">Characters, stats and the card deck</span>
            </Link>
          </div>

          <ProfileBanner />
        </div>
      </div>
    </div>);

}