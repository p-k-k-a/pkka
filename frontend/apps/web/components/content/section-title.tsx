import type { ReactNode } from "react";

/**
 * Small uppercase accent heading with a short amber rule under it, e.g. "O wydarzeniu". The rule is the colour of
 * the main action; a muted band behind the text read as selected text in the dark theme.
 */
export function SectionTitle({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex flex-col gap-1.5">
      <h2 className="text-accent text-xs font-semibold tracking-widest uppercase">{children}</h2>
      <span className="bg-primary h-0.5 w-8 rounded-full" aria-hidden="true" />
    </div>
  );
}
