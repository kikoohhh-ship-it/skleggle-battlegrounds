import React, { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/ui/use-toast";
import { skUnlockRoster } from "@/lib/skleggle";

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
    <div className="max-w-md mx-auto p-6 space-y-4">
      <Link to="/" className="inline-flex items-center gap-1 text-sm font-semibold text-[hsl(var(--theme-secondary-text-1))] hover:underline">
        <ArrowLeft className="w-4 h-4" /> Back to the game
      </Link>
      <form onSubmit={unlock} className="rounded-xl border-2 border-[hsl(var(--theme-primary-border-1))] bg-card p-5 space-y-3">
        <h1 className="font-serif font-black text-2xl text-[hsl(var(--theme-primary-text-1))] flex items-center gap-2">
          <Lock className="w-6 h-6" /> Creator access
        </h1>
        <p className="text-sm text-muted-foreground">
          The editor is password protected. Enter the creator password to change character stats or customise the deck.
        </p>
        <Input
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Creator password"
          autoFocus
        />
        <Button type="submit" disabled={busy || !password} className="w-full bg-[hsl(var(--theme-primary-background-1))] hover:bg-[hsl(var(--theme-secondary-foreground-background-1))] font-bold">
          {busy ? "Checking…" : "Unlock the editor"}
        </Button>
      </form>
    </div>
  );
}