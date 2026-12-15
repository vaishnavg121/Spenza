"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchGroups } from "@/lib/api-groups";
import type { GroupMemberResponse } from "@spenza/contracts";
import { CreateGroupDialog } from "@/components/groups/create-group-dialog";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/ui/empty-state";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { ArrowUpRight, Search, Users } from "lucide-react";
import Link from "next/link";
import { Input } from "@/components/ui/input";

export default function GroupsPage() {
  const [archived, setArchived] = useState(false);
  const [filter, setFilter] = useState("");
  const { data: groups, isLoading, isError, refetch } = useQuery({
    queryKey: ["groups", archived],
    queryFn: () => fetchGroups(archived),
  });
  const visibleGroups = groups?.filter((group) => `${group.name} ${group.description ?? ""} ${group.currency}`.toLocaleLowerCase().includes(filter.trim().toLocaleLowerCase()));

  return (
    <div className="space-y-6 sm:space-y-8">
      <PageHeader
        title="Groups"
        description="Manage your shared expenses and the people you share them with."
        action={<CreateGroupDialog />}
      />
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div className="flex gap-1 rounded-xl border bg-card p-1" role="group" aria-label="Group status">
        <Button variant={archived ? "outline" : "default"} aria-pressed={!archived} onClick={() => setArchived(false)}>Active</Button>
        <Button variant={archived ? "default" : "outline"} aria-pressed={archived} onClick={() => setArchived(true)}>Archived</Button>
      </div>
      <label className="relative sm:w-64"><span className="sr-only">Filter groups</span><Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" /><Input className="min-h-11 bg-card pl-9" placeholder="Find a group" value={filter} onChange={(event) => setFilter(event.target.value)} /></label>
      </div>

      {isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Loading groups" aria-busy="true">
          {[1, 2, 3].map((i) => (
            <Card key={i} className="shadow-sm">
              <CardHeader className="flex flex-row items-center gap-4">
                <Skeleton className="h-12 w-12 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-[150px]" />
                  <Skeleton className="h-4 w-[100px]" />
                </div>
              </CardHeader>
            </Card>
          ))}
        </div>
      ) : isError ? (
        <EmptyState
          icon={Users}
          title="Groups unavailable"
          description="We couldn&apos;t load your groups right now."
          action={<button type="button" onClick={() => refetch()} className="min-h-11 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground">Try again</button>}
        />
      ) : groups?.length === 0 ? (
        <EmptyState
          icon={Users}
          title={archived ? "No archived groups" : "No active groups"}
          description={archived ? "Archived groups will appear here." : "Create a group to start splitting expenses with friends."}
          action={archived ? undefined : <CreateGroupDialog />}
        />
      ) : visibleGroups?.length === 0 ? (
        <EmptyState icon={Search} title="No matching groups" description="Try a different group name or currency." action={<Button variant="outline" onClick={() => setFilter("")}>Clear filter</Button>} />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {visibleGroups?.map((group) => (
            <Link key={group.id} href={`/dashboard/groups/${group.id}`} className="group block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">
              <Card className="group-tile h-full gap-5 overflow-hidden transition-colors group-hover:border-primary/50">
                <CardHeader className="flex min-w-0 flex-row items-start gap-3 space-y-0">
                  <Avatar className="size-12 shrink-0 rounded-xl">
                    {group.imageUrl ? (
                      <AvatarImage src={group.imageUrl} alt={group.name} />
                    ) : (
                      <AvatarFallback className="rounded-xl bg-accent font-extrabold text-accent-foreground">
                        {group.name.substring(0, 2).toUpperCase()}
                      </AvatarFallback>
                    )}
                  </Avatar>
                  <div className="min-w-0 flex-1 space-y-1">
                    <CardTitle className="line-clamp-1 text-lg font-extrabold tracking-tight">{group.name}</CardTitle>
                    <CardDescription className="line-clamp-1">
                      {group.description || `${group.members.length} members`}
                    </CardDescription>
                  </div>
                  <ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-primary" aria-hidden="true" />
                </CardHeader>
                <CardContent>
                  <div className="flex items-center justify-between gap-3 border-t pt-4 text-sm">
                    <div className="flex -space-x-2">
                      {group.members.slice(0, 3).map((m: GroupMemberResponse) => (
                        <Avatar key={m.id} className="h-6 w-6 border-2 border-background">
                          <AvatarImage src={m.user.image || undefined} />
                          <AvatarFallback className="text-[10px]">
                            {m.user.name.substring(0, 2).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                      ))}
                      {group.members.length > 3 && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-background bg-muted text-[10px] font-medium">
                          +{group.members.length - 3}
                        </div>
                      )}
                    </div>
                    <div className="text-right text-xs font-semibold text-muted-foreground"><span className="mr-2 font-extrabold text-foreground">{group.currency}</span>{group._count?.expenses ?? 0} expenses</div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
