import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

const tones = {
  blue: "bg-accent/10 text-foreground",
  amber:
    "border border-secondary-foreground/30 bg-secondary text-secondary-foreground dark:border-primary/30 dark:bg-primary/15 dark:text-primary",
  rejected: "border border-destructive bg-destructive/10 text-foreground",
  neutral: "bg-foreground/10 text-foreground dark:bg-foreground/20",
};

export function StatusPill({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold",
        tones[tone],
      )}
    >
      {children}
    </span>
  );
}
