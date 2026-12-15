"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { GroupResponse } from "@spenza/contracts";
import { useRouter } from "next/navigation";
import { Archive, ArchiveRestore, LogOut, UserMinus } from "lucide-react";
import { toast } from "sonner";
import { leaveGroupApi, removeGroupMemberApi, transferGroupOwnershipApi, updateGroupApi } from "@/lib/api-groups";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type GroupAction =
  | { kind: "remove" | "transfer"; userId: string; name: string }
  | { kind: "leave" | "archive" | "restore" };

export function GroupSettings({ group, currentUserId, isAdmin }: { group: GroupResponse; currentUserId: string; isAdmin: boolean }) {
  const [name, setName] = useState(group.name);
  const [description, setDescription] = useState(group.description ?? "");
  const [imageUrl, setImageUrl] = useState(group.imageUrl ?? "");
  const [pendingAction, setPendingAction] = useState<GroupAction | null>(null);
  const queryClient = useQueryClient();
  const router = useRouter();

  const updateMutation = useMutation({
    mutationFn: () => updateGroupApi(group.id, { name, description: description.trim() || null, imageUrl: imageUrl.trim() || null }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["group-details", group.id] }),
        queryClient.invalidateQueries({ queryKey: ["groups"] }),
      ]);
      toast.success("Group settings updated");
    },
    onError: showMutationError,
  });
  const membershipMutation = useMutation({
    mutationFn: async (action: GroupAction) => {
      switch (action.kind) {
        case "leave": return leaveGroupApi(group.id);
        case "remove": return removeGroupMemberApi(group.id, action.userId);
        case "transfer": return transferGroupOwnershipApi(group.id, action.userId);
        case "archive": return updateGroupApi(group.id, { isArchived: true });
        case "restore": return updateGroupApi(group.id, { isArchived: false });
      }
    },
    onSuccess: async (_, action) => {
      setPendingAction(null);
      await queryClient.invalidateQueries({ queryKey: ["groups"] });
      if (action.kind === "leave") {
        queryClient.removeQueries({ queryKey: ["group-details", group.id] });
        toast.success("You left the group");
        router.push("/dashboard/groups");
        return;
      }
      await queryClient.invalidateQueries({ queryKey: ["group-details", group.id] });
      if (action.kind === "archive" || action.kind === "restore") {
        await queryClient.invalidateQueries({ queryKey: ["dashboard-data"] });
      }
      const messages = { remove: "Member removed", archive: "Group archived", restore: "Group restored", transfer: "Ownership transferred" };
      toast.success(messages[action.kind]);
    },
    onError: showMutationError,
  });

  return <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.8fr)]">
    <Card>
      <CardHeader><CardTitle>Group details</CardTitle><CardDescription>{isAdmin ? "Update the shared group profile. Currency remains fixed for financial consistency." : "Only group administrators can edit these details."}</CardDescription></CardHeader>
      <CardContent>
        <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); updateMutation.mutate(); }}>
          <SettingField label="Name"><Input value={name} onChange={(event) => setName(event.target.value)} disabled={!isAdmin} minLength={2} maxLength={100} /></SettingField>
          <SettingField label="Description"><Input value={description} onChange={(event) => setDescription(event.target.value)} disabled={!isAdmin} maxLength={500} /></SettingField>
          <SettingField label="Image URL"><Input type="url" value={imageUrl} onChange={(event) => setImageUrl(event.target.value)} disabled={!isAdmin} placeholder="https://…" /></SettingField>
          <SettingField label="Currency"><Input value={group.currency} disabled /><p className="text-xs text-muted-foreground">Group currency cannot be changed from this settings screen.</p></SettingField>
          {isAdmin ? <Button type="submit" disabled={updateMutation.isPending}>{updateMutation.isPending ? "Saving…" : "Save settings"}</Button> : null}
        </form>
      </CardContent>
    </Card>
    <div className="space-y-5">
      <Card>
        <CardHeader><CardTitle>Members</CardTitle><CardDescription>Roles are server-controlled. Removal is blocked when financial history makes it unsafe.</CardDescription></CardHeader>
        <CardContent className="space-y-3">
          {group.members.map((member) => <div key={member.id} className="flex min-h-14 flex-wrap items-center gap-3 rounded-xl border p-3">
            <Avatar className="size-9"><AvatarImage src={member.user.image || ""} /><AvatarFallback>{member.user.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{member.user.name}{member.userId === currentUserId ? " (You)" : ""}</p><p className="truncate text-xs text-muted-foreground">{member.user.email}</p></div>
            <Badge variant={member.role === "ADMIN" ? "default" : "outline"}>{member.role}</Badge>
            {isAdmin && member.userId !== currentUserId ? <div className="flex flex-wrap items-center gap-1">
              {!group.isArchived ? <Button variant="ghost" size="sm" onClick={() => setPendingAction({
                kind: "transfer", userId: member.userId, name: member.user.name,
              })}>Transfer ownership<span className="sr-only"> to {member.user.name}</span></Button> : null}
              <Button variant="ghost" size="icon" aria-label={`Remove ${member.user.name}`} onClick={() => setPendingAction({
                kind: "remove", userId: member.userId, name: member.user.name,
              })}><UserMinus className="size-4" /></Button>
            </div> : null}
          </div>)}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Group access</CardTitle><CardDescription>Financial records are never deleted by these actions.</CardDescription></CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="outline" onClick={() => setPendingAction({ kind: "leave" })}><LogOut className="mr-2 size-4" />Leave group</Button>
          {isAdmin && group.isArchived ? <Button variant="outline" onClick={() => setPendingAction({ kind: "restore" })}><ArchiveRestore className="mr-2 size-4" />Restore group</Button> : null}
          {isAdmin && !group.isArchived ? <Button variant="destructive" onClick={() => setPendingAction({ kind: "archive" })}><Archive className="mr-2 size-4" />Archive group</Button> : null}
        </CardContent>
      </Card>
    </div>
    <Dialog open={pendingAction !== null} onOpenChange={(open) => {
      if (!open && !membershipMutation.isPending) setPendingAction(null);
    }}>
      {pendingAction ? <DialogContent>
        <DialogHeader>
          <DialogTitle>{actionLabel(pendingAction.kind)}</DialogTitle>
          <DialogDescription>{confirmationText(pendingAction)}</DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" disabled={membershipMutation.isPending} onClick={() => setPendingAction(null)}>Cancel</Button>
          <Button disabled={membershipMutation.isPending} onClick={() => membershipMutation.mutate(pendingAction)}>
            {membershipMutation.isPending ? "Working…" : actionLabel(pendingAction.kind)}
          </Button>
        </DialogFooter>
      </DialogContent> : null}
    </Dialog>
  </div>;
}

function SettingField({ label, children }: { label: string; children: React.ReactNode }) { return <div className="space-y-2"><Label>{label}</Label>{children}</div>; }
function actionLabel(kind: GroupAction["kind"]) {
  return { remove: "Remove member", leave: "Leave group", archive: "Archive group", restore: "Restore group", transfer: "Transfer ownership" }[kind];
}

function confirmationText(action: GroupAction) {
  switch (action.kind) {
    case "remove": return `Remove ${action.name} from this group? Members with expense or settlement history must retain access.`;
    case "leave": return "You’ll lose access to this group. The group must have an administrator, and members with financial history must retain access.";
    case "archive": return "You can still view the ledger. The group will stop accepting financial changes, and its invite link will expire.";
    case "restore": return "Members can add expenses and record settlements again.";
    case "transfer": return `${action.name} will become an administrator. You’ll stay in the group as a member.`;
  }
}
function showMutationError(error: Error) { toast.error(error.message || "The group action could not be completed"); }
