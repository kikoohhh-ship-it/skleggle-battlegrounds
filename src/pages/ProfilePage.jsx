import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Loader2, LogIn, LogOut, UserRound } from "lucide-react";
import TopNav from "@/components/skleggle/TopNav";
import ProfileSummary from "@/components/skleggle/ProfileSummary";
import CharacterStats from "@/components/skleggle/CharacterStats";
import DisplayNameEditor from "@/components/skleggle/DisplayNameEditor";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/AuthContext";
import { loadPlayerResults, summarize } from "@/lib/playerStats";
import { skGetRoster, SPRITE_ART } from "@/lib/skleggle";
import { MED_PAGE, MED_PANEL, MED_BTN, MED_BTN_ON, MED_TITLE } from "@/lib/medieval";

// A player's own record: every finished game their seat was linked to.
export default function ProfilePage() {
  const { user, isAuthenticated, isLoadingAuth, logout } = useAuth();
  const [stats, setStats] = useState(null);
  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    skGetRoster()
      .then((r) => {
        if (!live || !r || !r.heroes) return;
        setRoster(r.heroes.map((h) => ({ ...h, art: SPRITE_ART[h.id] || h.art })));
      })
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    if (isLoadingAuth) return;
    if (!user) {
      setLoading(false);
      return;
    }
    let live = true;
    setLoading(true);
    loadPlayerResults(user.id)
      .then((rows) => live && setStats(summarize(rows)))
      .finally(() => live && setLoading(false));
    return () => {
      live = false;
    };
  }, [user, isLoadingAuth]);

  return (
    <div className={`${MED_PAGE} p-4 lg:p-8`}>
      <div className="mx-auto max-w-4xl space-y-5">
        <TopNav />

        <div className="flex items-center gap-3">
          <Link to="/" className="text-[#B9A98C] hover:text-[#E8C15A]">
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <h1 className={`${MED_TITLE} text-base sm:text-lg`}>YOUR PROFILE</h1>
        </div>

        {isLoadingAuth ? (
          <p className="flex items-center justify-center gap-2 py-16 text-sm text-[#B9A98C]">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your account…
          </p>
        ) : !isAuthenticated || !user ? (
          <section className={`${MED_PANEL} p-8 text-center space-y-4`}>
            <UserRound className="mx-auto h-10 w-10 text-[#E8C15A]" />
            <div className="space-y-2">
              <h2 className="font-pixel-display text-xl font-bold uppercase tracking-wide text-[#E8C15A]">Sign in to keep your record</h2>
              <p className="mx-auto max-w-md text-sm text-[#B9A98C]">
                Games played with your account are saved, so you can see your average placement, your wins and how each
                character does for you. Guests can still play without signing in.
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button asChild className={`${MED_BTN} ${MED_BTN_ON}`}>
                <Link to="/login?returnTo=%2Fprofile">
                  <LogIn className="mr-1 h-4 w-4" /> Sign in
                </Link>
              </Button>
              <Button asChild variant="outline" className={MED_BTN}>
                <Link to="/register?returnTo=%2Fprofile">Create an account</Link>
              </Button>
            </div>
          </section>
        ) : (
          <>
            <section className={`${MED_PANEL} space-y-3 p-4`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-12 w-12 items-center justify-center rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] font-pixel text-lg text-[#E8C15A]">
                    {(user.display_name || user.full_name || user.email || "?").slice(0, 1).toUpperCase()}
                  </span>
                  <div>
                    <div className="font-pixel-display text-lg font-bold uppercase tracking-wide text-[#E8C15A]">
                      {user.display_name || user.full_name || "Player"}
                    </div>
                    <div className="text-xs text-[#B9A98C]">{user.email}</div>
                  </div>
                </div>
                <Button variant="outline" size="sm" className={MED_BTN} onClick={() => logout()}>
                  <LogOut className="mr-1 h-4 w-4" /> Sign out
                </Button>
              </div>
              <DisplayNameEditor user={user} />
            </section>

            {loading || !stats ? (
              <p className="flex items-center justify-center gap-2 py-16 text-sm text-[#B9A98C]">
                <Loader2 className="h-4 w-4 animate-spin" /> Loading your record…
              </p>
            ) : stats.games === 0 ? (
              <section className={`${MED_PANEL} p-8 text-center space-y-3`}>
                <h2 className="font-pixel-display text-xl font-bold uppercase tracking-wide text-[#E8C15A]">No finished games yet</h2>
                <p className="mx-auto max-w-md text-sm text-[#B9A98C]">
                  Your stats appear here after you finish a game that is linked to your account — host or join a lobby
                  while signed in, or mark your team in a hotseat game.
                </p>
                <Button asChild className={`${MED_BTN} ${MED_BTN_ON}`}>
                  <Link to="/play">Play a game</Link>
                </Button>
              </section>
            ) : (
              <>
                <ProfileSummary stats={stats} />
                <CharacterStats stats={stats} roster={roster} />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}