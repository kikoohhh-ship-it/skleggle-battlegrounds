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
          ? "px-4 py-1.5 rounded-full font-serif font-bold text-sm text-[#5D4037] hover:bg-[#8B4513]/10 transition-colors flex items-center gap-1.5"
          : "inline-flex items-center gap-1.5 rounded-md border border-[hsl(var(--theme-primary-border-1))] bg-white px-2.5 py-1.5 text-xs font-bold text-[#5D4037] hover:bg-[#8B4513]/10 transition-colors",
        className
      )}
    >
      <BookOpen className={variant === "pill" ? "w-4 h-4" : "w-3.5 h-3.5"} /> Instructions
    </a>
  );
}