import React, { useState } from "react";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/lib/AuthContext";

// The name a player wants to be shown as. Optional: clearing it falls back to
// the account name.
export default function DisplayNameEditor({ user }) {
  const { checkUserAuth } = useAuth();
  const { toast } = useToast();
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState("");
  const [saving, setSaving] = useState(false);

  const saved = user.display_name || "";

  const startEdit = () => {
    setValue(saved);
    setEditing(true);
  };

  const save = async () => {
    if (saving) return;
    const next = value.trim().slice(0, 24);
    setSaving(true);
    try {
      await base44.auth.updateMe({ display_name: next });
      await checkUserAuth();
      setEditing(false);
      toast({ title: next ? "Display name saved" : "Display name cleared" });
    } catch (e) {
      toast({
        title: "Could not save your display name",
        description: e.message || "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <p className="text-xs text-muted-foreground">
          Display name:{" "}
          <span className="font-semibold text-foreground">{saved || "using your account name"}</span>
        </p>
        <Button variant="outline" size="sm" onClick={startEdit}>
          <Pencil className="mr-1 h-3.5 w-3.5" /> {saved ? "Change name" : "Set display name"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <label className="block text-xs font-semibold text-muted-foreground" htmlFor="display-name">
        Preferred display name
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          id="display-name"
          autoFocus
          value={value}
          maxLength={24}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setEditing(false);
          }}
          placeholder={user.full_name || "Your name"}
          className="h-9 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        />
        <Button size="sm" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="mr-1 h-3.5 w-3.5 animate-spin" /> : <Check className="mr-1 h-3.5 w-3.5" />}
          Save
        </Button>
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>
          <X className="mr-1 h-3.5 w-3.5" /> Cancel
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Leave it empty to go back to your account name. Up to 24 characters.
      </p>
    </div>
  );
}