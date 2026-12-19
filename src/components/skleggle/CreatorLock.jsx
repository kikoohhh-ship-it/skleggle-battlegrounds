import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { skUnlockRoster } from "@/lib/skleggle";
import { MED_PAGE, MED_PANEL, MED_BTN_ON, MED_INPUT } from "@/lib/medieval";

// Password gate in front of both editor tabs.
export default function CreatorLock({ onUnlock }) {
  const { toast } = useToast();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const unlock = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      const r = await skUnlockRoster(password);
      if (!r.ok) throw new Error(r.error || "That password is not correct.");
      window.sessionStorage.setItem("skleggleCreator", r.creatorToken);
      setPassword("");
      onUnlock(r.creatorToken);
      toast({ title: "Editor unlocked", description: "You can now change the characters and the deck." });
    } catch (err) {
      toast({ title: "Could not unlock", description: err.message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${MED_PAGE} p-6`}>
      <div className="mx-auto max-w-md space-y-4">
        <Link to="/" className="inline-flex items-center gap-1 text-sm font-bold text-[#E8C15A] hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to the game
        </Link>
        <form onSubmit={unlock} className={`${MED_PANEL} p-5 space-y-3`}>
          <h1 className="font-pixel-display text-xl font-bold uppercase tracking-wide text-[#E8C15A] flex items-center gap-2">
            <Lock className="w-6 h-6" /> Creator access
          </h1>
          <p className="text-sm text-[#B9A98C]">
            The editor is password protected. Enter the creator password to change character stats or customise the deck.
          </p>
          <Input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Creator password"
            autoFocus
            className={`border-2 ${MED_INPUT}`}
          />
          <Button type="submit" disabled={busy || !password} className={`${MED_BTN_ON} w-full`}>
            {busy ? "Checking…" : "Unlock the editor"}
          </Button>
        </form>
      </div>
    </div>
  );
}