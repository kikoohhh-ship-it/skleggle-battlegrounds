import React from "react";
import { MED_PAGE } from "@/lib/medieval";

// Shared shell for every sign-in, sign-up, reset and consent screen.
export default function AuthLayout({ icon: Icon, title, subtitle, footer, children }) {
  return (
    <div className={`${MED_PAGE} flex items-center justify-center px-4 py-10`}>
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="font-pixel text-[10px] tracking-widest text-[#C89B3C] [text-shadow:2px_2px_0_#15120F] mb-5">
            SKLEGGLE BATTLEGROUNDS
          </div>
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-none border-2 border-[#C89B3C] bg-[#3A2C20] shadow-[inset_0_-3px_0_rgba(0,0,0,.45),0_3px_0_#0a0806] mb-4">
            <Icon className="w-7 h-7 text-[#E8C15A]" aria-hidden="true" />
          </div>
          <h1 className="font-pixel text-base sm:text-lg leading-relaxed text-[#E8C15A] [text-shadow:2px_2px_0_#15120F]">
            {title}
          </h1>
          {subtitle && <p className="text-sm text-[#B9A98C] mt-3">{subtitle}</p>}
        </div>
        <div className="rounded-lg border-2 border-[#C89B3C] bg-[#241B15] p-6 sm:p-8 shadow-[inset_0_0_0_2px_#332820,0_5px_0_#0a0806,0_24px_50px_rgba(0,0,0,.55)]">
          {children}
        </div>
        {footer && (
          <p className="text-center text-sm text-[#B9A98C] mt-6">{footer}</p>
        )}
      </div>
    </div>
  );
}