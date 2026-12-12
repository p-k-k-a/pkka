import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  blue: { pill: "border border-accent bg-accent/10 text-foreground", dot: "bg-accent" },
  amber: {
    pill: "border border-secondary-foreground/30 bg-secondary text-secondary-foreground dark:border-primary/30 dark:bg-primary/15 dark:text-primary",
    dot: "bg-secondary-foreground dark:bg-primary",
  },
  rejected: {
    pill: "border border-destructive bg-destructive/10 text-foreground",
    dot: "bg-destructive",
  },
  neutral: {
    pill: "border border-foreground/20 bg-foreground/10 text-foreground dark:bg-foreground/20",
    dot: "bg-muted-foreground",
  },
};

export function StatusPill({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold",
        tones[tone].pill,
      )}
    >
      <span className={cn("size-2 shrink-0 rounded-full", tones[tone].dot)} aria-hidden="true" />
      {children}
    </span>
  );
}
