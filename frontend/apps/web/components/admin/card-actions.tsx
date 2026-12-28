import type { ReactNode } from "react";

export function CardActions({ children }: { children: ReactNode }) {
  return (
    <div className="border-foreground/10 mt-auto grid grid-cols-2 gap-2 border-t pt-4 [&>:first-child:nth-last-child(odd)]:col-span-2">
      {children}
    </div>
  );
}
