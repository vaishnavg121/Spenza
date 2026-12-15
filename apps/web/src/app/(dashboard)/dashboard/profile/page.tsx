"use client";

import { useClerk } from "@clerk/nextjs";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTheme } from "next-themes";
import { PROFILE_AVATARS, UpdateProfileSchema, type Profile, type UpdateProfileInput } from "@spenza/contracts/profile";
import { useState, type FormEvent } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { PageHeader } from "@/components/layout/page-header";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchProfileApi, updateProfileApi } from "@/lib/api-profile";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { spenzaAuthAppearance } from "@/components/auth/clerk-appearance";

const avatarLabels = ["Initials", "Coral", "Teal", "Indigo"] as const;

function ProfileForm({ profile }: { profile: Profile }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(profile.name);
  const [avatar, setAvatar] = useState<UpdateProfileInput["avatar"]>();
  const [validationError, setValidationError] = useState<string>();
  const currentAvatar = avatar === undefined ? profile.avatar : avatar;
  const save = useMutation({
    mutationFn: updateProfileApi,
    onSuccess(updated) {
      queryClient.setQueryData(["profile"], updated);
      setName(updated.name);
      setAvatar(undefined);
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(undefined);
    const result = UpdateProfileSchema.safeParse({ name, avatar });
    if (!result.success) {
      setValidationError(result.error.issues[0]?.message);
      return;
    }
    save.mutate(result.data);
  }

  return (
    <Card className="shadow-none">
      <CardHeader><CardTitle className="text-lg font-extrabold tracking-tight">Spenza profile</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-5">
          <div className="grid gap-2">
            <label htmlFor="profile-name" className="text-sm font-medium">Display name</label>
            <Input id="profile-name" autoComplete="nickname" required minLength={2} maxLength={100} value={name} disabled={save.isPending} onChange={(event) => { setName(event.target.value); save.reset(); }} />
          </div>
          <fieldset disabled={save.isPending}>
            <legend className="mb-2 text-sm font-medium">Avatar</legend>
            <div className="flex flex-wrap gap-2">
              {[null, ...PROFILE_AVATARS].map((choice, index) => (
                <label key={avatarLabels[index]} className="cursor-pointer">
                  <input type="radio" className="peer sr-only" name="avatar" checked={choice === currentAvatar} onChange={() => { setAvatar(choice); save.reset(); }} />
                  <span className="flex min-w-16 flex-col items-center gap-1 rounded-lg border px-2 py-2 text-xs peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-ring">
                    <Avatar size="lg" aria-hidden="true">
                      {choice ? <AvatarImage src={choice} alt="" /> : null}
                      <AvatarFallback>{name.trim().slice(0, 2).toUpperCase() || "SP"}</AvatarFallback>
                    </Avatar>
                    {avatarLabels[index]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {validationError || save.error ? <p role="alert" className="text-sm text-destructive">{validationError || save.error?.message}</p> : null}
          {save.isSuccess ? <p role="status" className="text-sm text-muted-foreground">Profile saved.</p> : null}
          <Button type="submit" disabled={save.isPending || (name.trim() === profile.name && currentAvatar === profile.avatar)}>
            {save.isPending ? "Saving…" : "Save profile"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function ProfilePage() {
  const profile = useQuery({ queryKey: ["profile"], queryFn: fetchProfileApi });
  const { theme, setTheme } = useTheme();
  const { openUserProfile } = useClerk();

  return (
    <div className="space-y-6">
      <PageHeader title="Profile" description="Manage how you appear in Spenza and secure your account." />
      <div className="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          {profile.isPending ? <Skeleton className="h-56 w-full" aria-label="Loading profile" /> : null}
          {profile.isError ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-destructive">{profile.error.message}</p>
              <Button variant="outline" onClick={() => void profile.refetch()}>Try again</Button>
            </div>
          ) : null}
          {profile.data ? <ProfileForm key={profile.data.id} profile={profile.data} /> : null}
        </div>
        <div className="grid gap-4">
          <div className="workspace-panel grid gap-2.5">
            <label htmlFor="appearance-theme" className="font-extrabold tracking-tight">Appearance</label>
            <select id="appearance-theme" value={theme ?? "system"} onChange={(event) => setTheme(event.target.value)} className="min-h-11 rounded-lg border bg-card px-3 text-sm text-foreground focus-visible:ring-2 focus-visible:ring-ring">
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
              <option value="oled">OLED dark</option>
            </select>
          </div>
          <section aria-labelledby="profile-security" className="workspace-panel">
            <div className="workspace-panel-heading"><h2 id="profile-security" className="flex items-center gap-2"><ShieldCheck className="size-5 text-primary" aria-hidden="true" />Sign-in and security</h2></div>
            <p className="mb-3 text-sm text-muted-foreground">Manage email, connected accounts, passwords, and active devices.</p>
            <Button type="button" variant="outline" onClick={() => openUserProfile({ appearance: { variables: spenzaAuthAppearance.variables } })}>Manage account<ArrowUpRight className="size-4" aria-hidden="true" /></Button>
          </section>
        </div>
      </div>
    </div>
  );
}
