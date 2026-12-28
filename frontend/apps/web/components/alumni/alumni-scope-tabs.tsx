import type { AlumniScope } from "@pkka/domain";
import { cn } from "@/lib/utils";

const SCOPES: { value: AlumniScope; label: string }[] = [
  { value: "all", label: "Wszyscy" },
  { value: "contacts", label: "Kontakty" },
];

type AlumniScopeTabsProps = {
  value: AlumniScope;
  /** Undefined until the count is known. */
  counts: Record<AlumniScope, number | undefined>;
  onChange: (scope: AlumniScope) => void;
};

export function AlumniScopeTabs({ value, counts, onChange }: AlumniScopeTabsProps) {
  return (
    <div aria-live="polite" aria-atomic="true" className="flex flex-wrap gap-x-8 gap-y-2">
      {SCOPES.map(({ value: scope, label }) => {
        const selected = scope === value;
        return (
          <h2 key={scope} className="font-heading text-[23px] font-semibold">
            <button
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(scope)}
              className={cn(
                "hover:text-foreground focus-visible:ring-ring flex cursor-pointer items-center gap-2.5 rounded-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
                selected ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {label}
              <span
                className={cn(
                  "rounded-full px-2.5 font-sans text-sm leading-6 font-medium tabular-nums",
                  selected
                    ? "bg-accent/15 text-accent dark:bg-primary/25 dark:text-primary"
                    : "bg-muted text-muted-foreground",
                )}
              >
                {counts[scope] ?? "–"}
              </span>
            </button>
          </h2>
        );
      })}
    </div>
  );
}
