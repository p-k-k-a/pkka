import type { AlumniTagResponse } from "@pkka/api";
import { Badge } from "@/components/ui/badge";

type SkillChipsProps = {
  tags: AlumniTagResponse[];
};

export function SkillChips({ tags }: SkillChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <Badge
          key={tag.id}
          variant="secondary"
          className="bg-muted text-foreground h-auto max-w-full rounded-md px-3 py-1 text-xs font-semibold whitespace-normal uppercase"
        >
          {tag.name}
        </Badge>
      ))}
    </div>
  );
}
