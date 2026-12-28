import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

type PageHeaderProps = {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
  children?: ReactNode;
};

export function PageHeader({ title, description, action, className, children }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-start justify-between gap-6", className)}>
      <div className="min-w-0 space-y-2">
        <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight break-words md:text-[33px]">
          {title}
        </h1>
        {description ? (
          <div className="text-muted-foreground max-w-2xl text-base leading-relaxed break-words whitespace-pre-line">
            {description}
          </div>
        ) : null}
        {children}
      </div>
      {action ? <div className="flex shrink-0 flex-wrap gap-2">{action}</div> : null}
    </div>
  );
}

type PageIntroProps = {
  className?: string;
  contentClassName?: string;
  children: ReactNode;
};

export function PageIntro({ className, contentClassName, children }: PageIntroProps) {
  return (
    <section
      className={cn(
        "bg-background page-start px-4 pt-10 pb-6 md:px-10 md:pt-12 md:pb-8",
        className,
      )}
    >
      <div className={cn("page-width", contentClassName)}>{children}</div>
    </section>
  );
}
