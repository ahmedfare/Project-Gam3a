import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-0.5 text-xs leading-5 font-semibold", {
  variants: {
    variant: {
      neutral: "bg-muted text-muted-foreground",
      demo: "bg-accent text-accent-foreground",
      success: "bg-success/10 text-success-foreground",
      attention: "bg-warning/15 text-warning-foreground",
      danger: "bg-destructive/10 text-destructive-foreground",
    },
  },
  defaultVariants: { variant: "neutral" },
});

export type BadgeVariant = NonNullable<VariantProps<typeof badgeVariants>["variant"]>;

export function Badge({ className, variant, ...props }: ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export function StatusBadge({ tone, children }: { tone: BadgeVariant; children: string }) {
  return (
    <Badge variant={tone} className="whitespace-nowrap">
      <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current" />
      {children}
    </Badge>
  );
}

