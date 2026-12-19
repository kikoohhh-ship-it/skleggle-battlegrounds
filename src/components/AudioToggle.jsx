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
          compact
            ? "shrink-0 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] text-[#E8C15A] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29]"
            : "shrink-0 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] text-[#F0E4C8] shadow-[inset_0_-2px_0_rgba(0,0,0,.45)] hover:bg-[#4E3A29] hover:text-white",
          enabled &&
            (compact
              ? "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611] hover:bg-[#E0B654] hover:text-[#1D1611]"
              : "border-[#E8C15A] bg-[#C89B3C] text-[#1D1611] hover:bg-[#E0B654] hover:text-[#1D1611]")
        )}
      >
        {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
        {!compact && <span className="hidden font-pixel-display text-[10px] font-bold uppercase tracking-wide sm:inline">{enabled ? "Music On" : "Music Off"}</span>}
      </Button>
      <div
        className={cn(
          "flex shrink-0 items-center gap-1.5 px-2",
          compact
            ? "h-8 rounded-none border-2 border-[#C89B3C] bg-[#2E241C]"
            : "h-9 rounded-none border-2 border-[#C89B3C] bg-[#2E241C]"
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
          className={cn(
            "cursor-pointer",
            compact ? "w-14 [&_span]:border-[#E8C15A] [&_span]:bg-[#E8C15A]" : "w-20"
          )}
        />
        <span className={cn("w-6 shrink-0 text-right text-[10px] font-bold tabular-nums", compact ? "text-[#E8C15A]" : "text-[#E8C15A]")}>{pct}</span>
      </div>
    </div>
  );
}