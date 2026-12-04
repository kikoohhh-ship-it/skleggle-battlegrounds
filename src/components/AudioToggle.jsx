import React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { useAudio } from "@/components/BackgroundAudio";

// Background music setting — shown on the setup pages and in the game.
export default function AudioToggle({ className, compact }) {
  const { enabled, toggle } = useAudio();
  return (
    <Button
      type="button"
      size={compact ? "icon" : "sm"}
      variant="outline"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Turn background music off" : "Turn background music on"}
      title={enabled ? "Background music is on" : "Background music is off"}
      className={cn(
        "shrink-0 border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-2))] text-[#5D4037] hover:bg-[#8B4513]/10",
        enabled && "border-[#8B4513] bg-[#8B4513] text-white hover:bg-[#7a3c11] hover:text-white",
        className
      )}
    >
      {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      {!compact && <span className="hidden font-serif font-bold sm:inline">{enabled ? "Music On" : "Music Off"}</span>}
    </Button>
  );
}