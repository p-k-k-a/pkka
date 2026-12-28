import { Calendar } from "lucide-react";
import { formatEventDateLong } from "@pkka/domain";

export function PublishedMeta({ publishedAt }: { publishedAt?: string }) {
  return (
    <p className="text-muted-foreground flex items-start gap-3 text-sm">
      <Calendar className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{formatEventDateLong(publishedAt ?? "")}</span>
    </p>
  );
}
