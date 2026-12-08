import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, Save, UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { PasswordChangeForm } from "@/components/auth/PasswordChangeForm";

export function AccountSecurityForm() {
  const { user, role } = useAuth();
  const { toast } = useToast();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingEmail, setSavingEmail] = useState(false);

  useEffect(() => {
    if (!user) return;
    supabase.from("profiles").select("username, display_name").eq("user_id", user.id).maybeSingle().then(({ data }) => {
      if (data) {
        setUsername(data.username || "");
        setDisplayName(data.display_name || "");
      }
    });
  }, [user]);

  const saveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!user) return;
    const cleanUsername = username.trim();
    if (!/^[a-zA-Z0-9._-]{3,30}$/.test(cleanUsername)) {
      toast({ title: "Check the username", description: "Use 3–30 letters, numbers, dots, underscores, or hyphens.", variant: "destructive" });
      return;
    }

    setSavingProfile(true);
    const { error } = await supabase.from("profiles").update({ username: cleanUsername, display_name: displayName.trim() }).eq("user_id", user.id);
    setSavingProfile(false);
    if (error) {
      toast({ title: "Profile not saved", description: error.code === "23505" ? "That username is already in use." : "Try again in a moment.", variant: "destructive" });
      return;
    }
    toast({ title: "Profile saved", description: "Your username and display name have been updated." });
  };

  const requestEmailChange = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!newEmail.trim()) return;
    setSavingEmail(true);
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim() });
    setSavingEmail(false);
    if (error) {
      toast({ title: "Email not changed", description: error.message, variant: "destructive" });
      return;
    }
    setNewEmail("");
    toast({ title: "Confirmation sent", description: "Follow the confirmation email to finish changing your sign-in address." });
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><UserRound className="h-5 w-5" />Account and sign-in</CardTitle>
          <CardDescription>Update your staff name and sign-in details.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form onSubmit={saveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="staff-username">Username</Label>
                <Input id="staff-username" autoComplete="username" value={username} onChange={(event) => setUsername(event.target.value)} required minLength={3} maxLength={30} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="staff-display-name">Display name</Label>
                <Input id="staff-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={80} />
              </div>
            </div>
            {role && <p className="text-sm text-muted-foreground">Account role: <span className="capitalize">{role.replace("_", " ")}</span></p>}
            <Button type="submit" disabled={savingProfile} className="min-h-11 gap-2">
              {savingProfile ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save profile
            </Button>
          </form>

          <form onSubmit={requestEmailChange} className="space-y-3 border-t border-border/70 pt-5">
            <div className="space-y-2">
              <Label htmlFor="current-account-email">Current email</Label>
              <Input id="current-account-email" value={user?.email || ""} disabled />
            </div>
            <div className="space-y-2">
              <Label htmlFor="new-account-email">New email</Label>
              <Input id="new-account-email" type="email" autoComplete="email" value={newEmail} onChange={(event) => setNewEmail(event.target.value)} placeholder="name@example.com" required />
            </div>
            <Button type="submit" variant="outline" disabled={savingEmail} className="min-h-11 gap-2">
              {savingEmail ? <Loader2 className="h-4 w-4 animate-spin" /> : <BadgeCheck className="h-4 w-4" />}
              Request email change
            </Button>
          </form>
        </CardContent>
      </Card>

      <PasswordChangeForm />
    </div>
  );
}