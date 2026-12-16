import Link from "next/link";
import { cn } from "@/lib/utils";

export function SpenzaBrand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("spenza-brand inline-flex min-h-11 w-fit items-center gap-2.5 rounded-lg font-extrabold tracking-[-0.065em] focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <span className="spenza-mark grid size-9 shrink-0 place-items-center rounded-[0.72rem]" aria-hidden="true">
        <svg viewBox="0 0 36 36" fill="none" className="size-8">
          <path d="M7 21C3 16 9 7 16 6h13l-5 7H16c-2 0-3 2-2 3zM29 15c4 5-2 14-9 15H7l5-7h8c2 0 3-2 2-3z" fill="currentColor" />
          <path d="m14 16 8 4" stroke="currentColor" strokeWidth="7" />
        </svg>
      </span>
      <span>Spenza</span>
    </Link>
  );
}
