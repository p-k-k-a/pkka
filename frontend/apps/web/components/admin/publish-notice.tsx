import type { ReactNode } from "react";
import { BellRing } from "lucide-react";
import { cn } from "@/lib/utils";

/** Says what saving the form will send out, next to the button that does it. */
export function PublishNotice({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "bg-accent/10 text-foreground flex items-start gap-2 rounded-lg px-3 py-2.5 text-sm",
        className,
      )}
    >
      <BellRing className="text-accent mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}
