import React from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useAudio } from "@/components/BackgroundAudio";

// Audio setting — shown on the setup pages and in the game: an on/off switch for
// the music plus a slider for how loud all of the app's sound plays.
export default function AudioToggle({ className, compact }) {
  const { enabled, toggle, volume, setVolume } = useAudio();
  const pct = Math.round(volume * 100);
  return (
    <div className={cn("flex shrink-0 items-center gap-1.5", className)}>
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
          enabled && "border-[#8B4513] bg-[#8B4513] text-white hover:bg-[#7a3c11] hover:text-white"
        )}
      >
        {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        {!compact && <span className="hidden font-serif font-bold sm:inline">{enabled ? "Music On" : "Music Off"}</span>}
      </Button>
      <div
        className={cn(
          "flex shrink-0 items-center gap-1.5 rounded-md border border-[#7D684A]/50 bg-[hsl(var(--theme-card-background-2))] px-2",
          compact ? "h-8" : "h-9"
        )}
        title={`Volume ${pct}%`}
      >
        <Slider
          value={[pct]}
          onValueChange={([v]) => setVolume(v / 100)}
          min={0}
          max={100}
          step={1}
          aria-label="Volume"
          className={cn("cursor-pointer", compact ? "w-14" : "w-20")}
        />
        <span className="w-6 shrink-0 text-right text-[10px] font-bold tabular-nums text-[#5D4037]">{pct}</span>
      </div>
    </div>
  );
}