import React from "react";
import { Link, NavLink } from "react-router-dom";
import { Swords } from "lucide-react";
import { cn } from "@/lib/utils";
import AudioToggle from "@/components/AudioToggle";
import AccountMenu from "@/components/skleggle/AccountMenu";
import InstructionsLink from "@/components/skleggle/InstructionsLink";

const TABS = [
  { to: "/play", label: "Play" },
  { to: "/characters", label: "Characters" },
  { to: "/editor", label: "Editor" }
];

// Top-level tabs shown on the home page and the roster browser.
export default function TopNav({ className }) {
  return (
    <nav className={cn("flex items-center justify-between gap-3 flex-wrap", className)}>
      <Link to="/" className="flex items-center gap-2 group">
        <Swords className="w-5 h-5 text-[hsl(var(--theme-primary-text-1))]" />
        <span className="font-serif font-black text-[hsl(var(--theme-primary-text-1))] tracking-tight">Skleggle</span>
      </Link>
      <div className="flex items-center gap-2">
        <div className="flex items-center gap-1 rounded-full border border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-2))] p-1 shadow-sm">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                cn(
                  "px-4 py-1.5 rounded-full font-serif font-bold text-sm transition-colors",
                  isActive ? "bg-[#8B4513] text-white shadow" : "text-[#5D4037] hover:bg-[#8B4513]/10"
                )
              }
            >
              {t.label}
            </NavLink>
          ))}
          <InstructionsLink />
        </div>
        <AudioToggle />
        <AccountMenu />
      </div>
    </nav>
  );
}