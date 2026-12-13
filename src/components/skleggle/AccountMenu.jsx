import React from "react";
import { Link } from "react-router-dom";
import { LogIn } from "lucide-react";
import { useAuth } from "@/lib/AuthContext";

// Header account control: opens the profile when signed in, offers sign-in otherwise.
export default function AccountMenu() {
  const { user, isAuthenticated } = useAuth();

  if (isAuthenticated && user) {
    const label = user.full_name || user.email || "Profile";
    return (
      <Link
        to="/profile"
        className="flex items-center gap-1.5 rounded-full border border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-2))] px-2.5 py-1.5 text-sm font-serif font-bold text-[#5D4037] shadow-sm hover:bg-[#8B4513]/10"
        title="Your profile"
      >
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#8B4513] text-[10px] font-black text-white">
          {label.slice(0, 1).toUpperCase()}
        </span>
        <span className="max-w-[7rem] truncate">{label}</span>
      </Link>
    );
  }

  return (
    <Link
      to="/login?returnTo=%2Fprofile"
      className="flex items-center gap-1.5 rounded-full border border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-2))] px-3 py-1.5 text-sm font-serif font-bold text-[#5D4037] shadow-sm hover:bg-[#8B4513]/10"
    >
      <LogIn className="w-4 h-4" /> Sign in
    </Link>
  );
}