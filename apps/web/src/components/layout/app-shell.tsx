"use client";

import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Activity, BarChart3, ChevronRight, Sun, Moon, Eclipse, LayoutDashboard, Search, Settings2, Users, WalletCards } from "lucide-react";
import { cn } from "@/lib/utils";
import { UserButton, useAuth } from "@clerk/nextjs";
import { useQuery } from "@tanstack/react-query";
import { NotificationCenter } from "@/components/notifications/notification-center";
import { fetchProfileApi } from "@/lib/api-profile";
import { SpenzaBrand } from "@/components/layout/spenza-brand";

type AppShellProps = {
  children: React.ReactNode;
};

const navigation = [
  { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { href: "/dashboard/groups", label: "Groups", icon: WalletCards },
  { href: "/dashboard/search", label: "Search", icon: Search },
  { href: "/dashboard/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/dashboard/activity", label: "Activity", icon: Activity },
  { href: "/dashboard/friends", label: "Friends", icon: Users },
];

function isCurrentRoute(pathname: string, href: string) {
  return href === "/dashboard"
    ? pathname === href
    : pathname === href || pathname.startsWith(`${href}/`);
}

export function AppShell({ children }: AppShellProps) {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const { isLoaded, isSignedIn } = useAuth();
  const { data: profile } = useQuery({ queryKey: ["profile"], queryFn: fetchProfileApi, enabled: isSignedIn === true });
  const activeIndex = navigation.findIndex(({ href }) => isCurrentRoute(pathname, href));
  const section = navigation.find(({ href }) => isCurrentRoute(pathname, href))?.label ?? "Profile";

  if (!isLoaded) {
    return <main className="mx-auto max-w-7xl px-5 py-10" aria-busy="true">Loading your workspace…</main>;
  }

  if (!isSignedIn) {
    return <main className="mx-auto max-w-7xl px-5 py-10"><Link href="/login" className="underline underline-offset-4">Sign in to open your workspace</Link></main>;
  }

  return (
    <div className="min-h-dvh bg-background">
      <a href="#workspace-content" className="sr-only z-50 rounded-lg bg-card p-3 focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Skip to content</a>
      <aside className="workspace-rail fixed inset-y-0 left-0 z-40 hidden w-[14rem] flex-col border-r border-sidebar-border bg-sidebar p-4 lg:flex xl:w-[15rem] xl:p-5">
        <SpenzaBrand href="/dashboard" className="mx-2 mb-9 mt-1 text-[1.6rem]" />
        <nav aria-label="Primary" className="rail-links relative flex flex-col gap-1.5">
          {activeIndex >= 0 && <span className="nav-slide" style={{ transform: `translateY(calc(${activeIndex} * 3.125rem))` }} />}
          {navigation.map(({ href, label, icon: Icon }) => {
            const current = isCurrentRoute(pathname, href);

            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  current
                    ? "text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {label}
                {current ? <ChevronRight className="ml-auto size-4" aria-hidden="true" /> : null}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto flex items-center gap-1 rounded-2xl bg-muted p-1" role="group" aria-label="Theme">
          {[{ name: "light", Icon: Sun }, { name: "dark", Icon: Moon }, { name: "oled", Icon: Eclipse }].map(({ name, Icon }) =>
            <button key={name} title={name === "oled" ? "OLED" : name} aria-label={name + " theme"} aria-pressed={theme === name}
              className="grid min-h-11 flex-1 place-items-center rounded-xl aria-pressed:bg-card aria-pressed:text-primary aria-pressed:shadow-sm" onClick={() => setTheme(name)}>
              <Icon size={18} aria-hidden="true" />
            </button>
          )}
        </div>
        <Link href="/dashboard/profile" className="mt-3 flex min-h-12 items-center gap-3 rounded-xl border border-sidebar-border px-3 text-sm font-bold hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring"><Settings2 className="size-[1.1rem]" aria-hidden="true" />Profile &amp; appearance</Link>
      </aside>

      <div className="lg:pl-[14rem] xl:pl-[15rem]">
        <header className="workspace-header sticky top-0 z-30 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
          <div className="mx-auto flex h-[3.8rem] max-w-[88rem] items-center justify-between gap-2 px-4 sm:px-6 lg:px-9">
            <SpenzaBrand href="/dashboard" className="text-[1.35rem] lg:hidden" />
            <div className="hidden min-w-0 lg:block">
              <p className="flex items-center gap-2 text-sm font-bold text-muted-foreground">Workspace <ChevronRight className="size-4" aria-hidden="true" /><span className="text-foreground">{section}</span></p>
            </div>
            <div className="flex min-w-0 items-center gap-3">
              <NotificationCenter />
              <Link href="/dashboard/profile" className="flex min-h-11 min-w-11 items-center justify-center rounded-lg px-2 text-sm font-medium outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring" aria-label="Spenza profile">
                <span className="hidden max-w-40 truncate sm:inline">{profile?.name ?? "Profile"}</span>
                <span className="sm:hidden">Profile</span>
              </Link>
              <UserButton appearance={{ elements: { userButtonTrigger: "min-h-11 min-w-11 justify-center" } }} />
            </div>
          </div>
        </header>

        <main id="workspace-content" className="mx-auto w-full max-w-[88rem] px-4 py-6 pb-[calc(6rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-8 lg:px-9 lg:pb-10">
          {children}
        </main>
      </div>

      <nav
        aria-label="Mobile primary"
        className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-1.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur lg:hidden"
      >
        <div className="mobile-dock relative mx-auto grid max-w-lg grid-cols-6">
          {activeIndex >= 0 && <span className="nav-slide" style={{ transform: `translateX(${activeIndex * 100}%)` }} />}
          {navigation.map(({ href, label, icon: Icon }) => {
            const current = isCurrentRoute(pathname, href);

            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-0.5 text-[clamp(0.56rem,2.55vw,0.7rem)] font-extrabold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
                  current
                    ? "text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                <span className="truncate">{label === "Dashboard" ? "Home" : label}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
