import React from "react";
import { Link } from "react-router-dom";
import { UserRound, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

// Home-page entry point to the player's own record.
export default function ProfileBanner() {
  const { user, isAuthenticated } = useAuth();
  const signedIn = isAuthenticated && user;

  return (
    <Link
      to={signedIn ? "/profile" : "/login?returnTo=%2Fprofile"}
      className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border border-dashed border-[hsl(var(--theme-primary-border-1))] bg-[hsl(var(--theme-card-background-2))] px-5 py-4 text-left transition-colors hover:bg-[#8B4513]/10"
    >
      <UserRound className="h-6 w-6 text-[hsl(var(--theme-primary-text-1))]" />
      <div className="min-w-0">
        <div className="font-serif text-lg font-black text-[hsl(var(--theme-primary-text-1))]">
          {signedIn ? "Your profile" : "Track your record"}
        </div>
        <div className="text-sm text-muted-foreground">
          {signedIn
            ? `Wins, average placement and how each character does for you, ${user.full_name || user.email}.`
            : "Sign in to keep your games, wins and placements — or keep playing as a guest."}
        </div>
      </div>
      <span className="flex items-center gap-1 text-sm font-bold text-[hsl(var(--theme-primary-text-1))]">
        {signedIn ? "Open profile" : "Sign in"} <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}