import React from "react";
import { cn } from "@/lib/utils";

const TYPE_LABEL = { event: "Event", upgrade: "Upgrade", item: "Item" };

// The shared card frame: an ornate gilt edge around a deep blue body with a
// dark description panel — the way every drawn card is presented at the table.
export default function CardFace({ title, type, subtitle, text, children, className }) {
  return (
    <div
      className={cn("w-full max-w-[380px] rounded-[22px] p-[3px] shadow-[0_18px_50px_-12px_rgba(0,0,0,.85)]", className)}
      style={{ background: "linear-gradient(150deg,#F7E3A1 0%,#DAA520 32%,#8A6410 58%,#F3D98B 82%,#9C7318 100%)" }}
    >
      <div className="relative overflow-hidden rounded-[19px] border border-[#5C3F08]/60 bg-gradient-to-b from-[color-mix(in_srgb,hsl(var(--theme-background-background-3))_100%,transparent)] via-[color-mix(in_srgb,hsl(var(--theme-background-background-4))_100%,transparent)] to-[color-mix(in_srgb,hsl(var(--theme-background-background-5))_100%,transparent)] px-3 pb-3 pt-3">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: "radial-gradient(120% 80% at 50% -10%, rgba(120,170,255,.5), transparent 68%)" }}
        />
        <div className="pointer-events-none absolute inset-x-2 top-2 bottom-2 rounded-[14px] border border-[#DAA520]/25" />
        <div className="relative flex items-center justify-between text-[9px] font-black uppercase tracking-[.22em] text-[#F7E7B5]/75">
          <span>{type ? TYPE_LABEL[type] || type : "Skleggle"}</span>
          {subtitle && <span className="max-w-[55%] truncate text-right text-[9px] normal-case tracking-normal text-[#F7E7B5]/55">{subtitle}</span>}
        </div>
        <h3 className="relative mt-1 text-center font-serif text-[22px] font-black leading-tight text-[hsl(var(--theme-foreground-text-1))] drop-shadow-[0_2px_3px_rgba(0,0,0,.6)]">
          {title}
        </h3>
        <div className="relative mx-auto my-2 h-px w-24 bg-gradient-to-r from-transparent via-[color-mix(in_srgb,hsl(var(--theme-accent-background-1))_100%,transparent)] to-transparent" />
        <div className="relative rounded-lg border border-[#7A6A52]/60 bg-[#2C2B33]/85 px-3 py-2 text-[12px] leading-relaxed text-[hsl(var(--theme-foreground-text-4))]">
          {text}
        </div>
        {children && <div className="relative mt-2.5">{children}</div>}
        <span className="pointer-events-none absolute left-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F7E3A1]/70" />
        <span className="pointer-events-none absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F7E3A1]/70" />
        <span className="pointer-events-none absolute bottom-1.5 left-1.5 h-2 w-2 rounded-full bg-[#F7E3A1]/70" />
        <span className="pointer-events-none absolute bottom-1.5 right-1.5 h-2 w-2 rounded-full bg-[#F7E3A1]/70" />
      </div>
    </div>
  );
}