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

// Top-level tabs shown on the home page, roster browser and profile.
export default function TopNav({ className }) {
  return (
    <nav
      className={cn(
        "flex items-center justify-between gap-3 flex-wrap rounded-lg border-2 border-[#C89B3C] bg-gradient-to-b from-[#2E241C] to-[#1D1611] px-3 py-2 shadow-[0_4px_0_#0a0806]",
        className
      )}
    >
      <Link to="/" className="flex items-center gap-2 group">
        <span className="flex h-8 w-8 items-center justify-center rounded border-2 border-[#C89B3C] bg-[#3A2C20] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)]">
          <Swords className="w-4 h-4 text-[#E8C15A]" />
        </span>
        <span className="font-pixel text-[11px] leading-none text-[#E8C15A] [text-shadow:2px_2px_0_#15120F]">
          SKLEGGLE
        </span>
      </Link>
      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex items-center gap-1 rounded border border-[#C89B3C]/70 bg-[#241B15] p-1 shadow-[inset_0_2px_0_rgba(0,0,0,.4)]">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              className={({ isActive }) =>
                cn(
                  "px-3 py-1.5 rounded-none border-2 font-pixel-display text-[10px] font-bold uppercase tracking-wide transition-colors",
                  isActive
                    ? "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611]"
                    : "border-transparent text-[#D8C8A6] hover:bg-[#3A2C20] hover:text-white"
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