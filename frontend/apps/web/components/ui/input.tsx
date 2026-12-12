import * as React from "react";

import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "border-field-border bg-background text-foreground placeholder:text-muted-foreground flex h-11 w-full min-w-0 rounded-lg border px-3 py-2 text-sm transition-all outline-none",
        "focus-visible:border-primary",
        "dark:scheme-dark [&::-webkit-calendar-picker-indicator]:cursor-pointer [&[type=date]]:block [&[type=datetime-local]]:block [&[type=time]]:block",
        "disabled:pointer-events-none disabled:opacity-50",
        "aria-invalid:border-destructive aria-invalid:ring-destructive/20 aria-invalid:ring-3",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
