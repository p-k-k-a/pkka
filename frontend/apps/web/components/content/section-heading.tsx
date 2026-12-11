type SectionHeadingProps = {
  title: string;
  count: number;
};

export function SectionHeading({ title, count }: SectionHeadingProps) {
  return (
    <h2 className="font-heading text-foreground flex items-center gap-2.5 text-[23px] font-semibold">
      {title}
      <span className="bg-muted text-muted-foreground rounded-full px-2.5 font-sans text-sm leading-6 font-medium tabular-nums">
        {count}
      </span>
    </h2>
  );
}
