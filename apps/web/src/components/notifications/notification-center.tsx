"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { fetchNotificationsApi, markNotificationReadApi } from "@/lib/api-notifications";
import { Bell } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { formatDistanceToNow } from "date-fns";
import { PushSubscribeButton } from "./push-subscribe-button";

export function NotificationCenter() {
  const queryClient = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["notifications"],
    queryFn: () => fetchNotificationsApi(),
    refetchInterval: 60000,
  });

  const markReadMutation = useMutation({
    mutationFn: markNotificationReadApi,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const unreadCount = data?.unreadCount || 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label={unreadCount ? `Notifications (${unreadCount} unread)` : "Notifications"} className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "relative outline-none")}>
        <Bell aria-hidden="true" className="h-5 w-5" />
        {unreadCount > 0 && (
          <span aria-hidden="true" className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-bold text-destructive-foreground">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[min(22rem,calc(100vw-1.25rem))] rounded-2xl p-1.5">
        <div className="flex min-h-11 items-center justify-between gap-2 px-2 py-1.5">
          <span className="px-1.5 py-1 text-sm font-extrabold text-foreground">Notifications</span>
          {unreadCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              className="min-h-11 text-xs px-2"
              onClick={() => markReadMutation.mutate(undefined)}
              disabled={markReadMutation.isPending}
            >
              Mark all as read
            </Button>
          )}
        </div>
        <div className="px-2 pb-2">
          <PushSubscribeButton />
        </div>
        <DropdownMenuSeparator />
        
        {isLoading ? (
          <div className="p-4 text-center text-sm text-muted-foreground">Loading...</div>
        ) : isError && !data ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            <p>Could not load notifications</p>
            <Button type="button" variant="ghost" size="sm" onClick={() => void refetch()}>Retry</Button>
          </div>
        ) : !data || data.data.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">No notifications</div>
        ) : (
          <div className="max-h-96 overflow-y-auto">
            {data.data.map((notification) => (
              <DropdownMenuItem
                key={notification.id}
                render={notification.link?.startsWith("/dashboard/") ? <Link href={notification.link} /> : undefined}
                className={`flex flex-col items-start gap-1 p-3 cursor-pointer ${
                  !notification.isRead ? "bg-accent/60 font-medium border-l-4 border-primary" : ""
                }`}
                onClick={() => {
                  if (!notification.isRead) {
                    markReadMutation.mutate(notification.id);
                  }
                }}
              >
                <span className="text-sm">{notification.title}</span>
                <span className="text-xs text-muted-foreground line-clamp-2">{notification.body}</span>
                <span className="text-xs text-muted-foreground mt-1">
                  {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                </span>
              </DropdownMenuItem>
            ))}
          </div>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
