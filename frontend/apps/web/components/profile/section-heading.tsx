/** A section label on the profile ("O mnie", "Umiejętności"): blue caps over a short amber rule, like the CTA. */
export function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <div className="inline-flex flex-col gap-1.5">
      <h2 className="text-accent text-xs font-semibold tracking-widest uppercase">{children}</h2>
      <span className="bg-primary h-0.5 w-8 rounded-full" aria-hidden="true" />
    </div>
  );
}
