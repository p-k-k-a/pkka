import type { ReactNode } from "react";

type SectionTitleProps = {
  as?: "h2" | "h3";
  children: ReactNode;
};

export function SectionTitle({ as: Heading = "h2", children }: SectionTitleProps) {
  return (
    <Heading className="text-accent text-xs font-semibold tracking-widest uppercase">
      {children}
    </Heading>
  );
}
