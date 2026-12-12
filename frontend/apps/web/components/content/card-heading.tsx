import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

type CardHeadingProps = {
  as?: "h2" | "h3";
  chevron?: boolean;
  className?: string;
  children: ReactNode;
};

export function CardHeading({
  as: Heading = "h3",
  chevron = true,
  className,
  children,
}: CardHeadingProps) {
  return (
    <div
      className={cn(
        "font-heading text-foreground flex min-w-0 items-start gap-3 text-lg leading-snug font-semibold",
        className,
      )}
    >
      <Heading
        title={typeof children === "string" ? children : undefined}
        className="card-preview flex-1"
      >
        {children}
      </Heading>
      {chevron ? (
        <span className="flex h-[1lh] shrink-0 items-center" aria-hidden="true">
          <ChevronRight className="text-muted-foreground size-5 transition-transform group-hover:translate-x-1" />
        </span>
      ) : null}
    </div>
  );
}
