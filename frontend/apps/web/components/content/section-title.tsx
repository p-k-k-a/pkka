import type { ReactNode } from "react";

type SectionTitleProps = {
  as?: "h2" | "h3";
  children: ReactNode;
};

export function SectionTitle({ as: Heading = "h2", children }: SectionTitleProps) {
  return (
    <Heading
      className={
        Heading === "h2"
          ? "font-heading text-foreground text-[23px] font-semibold"
          : "font-heading text-foreground text-lg font-semibold"
      }
    >
      {children}
    </Heading>
  );
}
