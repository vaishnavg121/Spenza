import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export function SpenzaBrand({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("spenza-brand inline-flex min-h-11 w-fit items-center gap-2.5 rounded-lg font-extrabold tracking-[-0.065em] focus-visible:ring-2 focus-visible:ring-ring", className)}>
      <span className="spenza-mark grid size-9 shrink-0 place-items-center rounded-[0.72rem]" aria-hidden="true">
        <Image src="/icons/icon.svg?v=4" alt="" width={36} height={36} unoptimized />
      </span>
      <span>Spenza</span>
    </Link>
  );
}
