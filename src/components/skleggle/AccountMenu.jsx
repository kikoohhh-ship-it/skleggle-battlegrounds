import React from "react";
import { Link } from "react-router-dom";
import { LogIn } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

// Header account control: opens the profile when signed in, offers sign-in otherwise.
export default function AccountMenu() {
  const { user, isAuthenticated } = useAuth();
  const cls =
    "flex items-center gap-1.5 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] px-2.5 py-1.5 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29] hover:text-white transition-colors";

  if (isAuthenticated && user) {
    const label = user.full_name || user.email || "Profile";
    return (
      <Link to="/profile" className={cls} title="Your profile">
        <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-[#C89B3C] text-[10px] font-black text-[#1D1611]">
          {label.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-[7rem] truncate">{label}</span>
      </Link>
    );
  }

  return (
    <Link to="/login?returnTo=%2Fprofile" className={cls}>
      <LogIn className="w-4 h-4" /> Sign in
    </Link>
  );
}