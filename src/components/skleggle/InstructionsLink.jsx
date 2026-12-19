import React from "react";
import { BookOpen } from "lucide-react";
import { cn } from "@/lib/utils";

// The written rules, kept in one place so the header and the game agree.
export const INSTRUCTIONS_URL =
  "https://docs.google.com/document/d/1Ty6pTf9vRs-jOgHFnzOMFU4LqPPfy5ifqWmB9DxRXSU/edit?tab=t.0";

// variant "pill" sits in the top navigation tabs; "button" sits in the in-game toolbar.
export default function InstructionsLink({ variant = "pill", className }) {
  return (
    <a
      href={INSTRUCTIONS_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        variant === "pill"
          ? "px-3 py-1.5 rounded-none border-2 border-transparent font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#D8C8A6] hover:bg-[#3A2C20] hover:text-white transition-colors flex items-center gap-1.5"
          : "inline-flex items-center gap-1.5 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] px-2.5 py-1 font-pixel-display text-[10px] font-bold uppercase tracking-wide text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29] hover:text-white transition-colors",
        className
      )}
    >
      <BookOpen className={variant === "pill" ? "w-4 h-4" : "w-3.5 h-3.5"} /> Instructions
    </a>
  );
}