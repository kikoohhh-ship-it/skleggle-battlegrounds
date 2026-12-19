import React from "react";
import { Link } from "react-router-dom";
import { UserRound, ArrowRight } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";
import { MED_PARCHMENT } from "@/lib/medieval";

// Home-page entry point to the player's own record.
export default function ProfileBanner() {
  const { user, isAuthenticated } = useAuth();
  const signedIn = isAuthenticated && user;

  return (
    <Link
      to={signedIn ? "/profile" : "/login?returnTo=%2Fprofile"}
      className={`${MED_PARCHMENT} flex flex-wrap items-center justify-center gap-3 px-5 py-4 text-left transition-colors hover:bg-[#E8D8B4]`}
    >
      <UserRound className="h-6 w-6 text-[#8B4513]" />
      <div className="min-w-0">
        <div className="font-pixel-display text-lg font-bold uppercase tracking-wide text-[#6B3F17]">
          {signedIn ? "Your profile" : "Track your record"}
        </div>
        <div className="text-sm text-[#6B5A44]">
          {signedIn
            ? `Wins, average placement and how each character does for you, ${user.full_name || user.email}.`
            : "Sign in to keep your games, wins and placements — or keep playing as a guest."}
        </div>
      </div>
      <span className="flex items-center gap-1 text-sm font-bold text-[#6B3F17]">
        {signedIn ? "Open profile" : "Sign in"} <ArrowRight className="h-4 w-4" />
      </span>
    </Link>
  );
}