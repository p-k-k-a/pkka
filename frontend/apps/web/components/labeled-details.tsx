import type { ComponentType, ReactNode } from "react";

type LabeledDetail = {
  icon: ComponentType<{ className?: string }>;
  label: string;
  value: ReactNode;
};

export function LabeledDetails({ items }: { items: LabeledDetail[] }) {
  return (
    <dl className="space-y-3 text-sm">
      {items.map(({ icon: Icon, label, value }) => (
        // Wraps the value below its label when the card is too narrow for both, instead of
        // squeezing it into a column a few letters wide.
        <div key={label} className="flex flex-wrap items-start gap-x-3 gap-y-1">
          <dt className="text-muted-foreground flex shrink-0 items-start gap-3">
            <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {label}:
          </dt>
          <dd
            title={typeof value === "string" ? value : undefined}
            className="card-preview text-foreground"
          >
            {value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
