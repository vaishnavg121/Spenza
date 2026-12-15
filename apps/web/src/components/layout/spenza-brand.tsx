import Link from "next/link";
import { cn } from "@/lib/utils";

export function SpenzaBrand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("spenza-brand inline-flex min-h-11 w-fit items-center gap-2.5 rounded-lg font-extrabold tracking-[-0.065em] focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <span className="spenza-mark grid size-9 shrink-0 place-items-center rounded-[0.72rem]" aria-hidden="true">
        <svg viewBox="0 0 32 32" fill="none" className="size-6">
          <path d="M23 7H13.6a4.6 4.6 0 0 0 0 9.2h4.8a4.4 4.4 0 1 1 0 8.8H9" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M20 4.7 23.5 7 20 9.3M12 22.7 8.5 25 12 27.3" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span>Spenza</span>
    </Link>
  );
}
