import Link from "next/link";

export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex min-h-11 w-fit items-center gap-2.5 rounded-controls text-base font-semibold tracking-tight">
      <span aria-hidden="true" className="grid size-7 shrink-0 grid-cols-2 grid-rows-2 gap-0.5 rounded-controls bg-primary p-1.5">
        <span className="col-span-2 rounded-[1px] bg-primary-foreground" />
        <span className="rounded-[1px] bg-primary-foreground" />
        <span className="rounded-[1px] bg-primary-foreground/50" />
      </span>
      ArabTesters
    </Link>
  );
}

