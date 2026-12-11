import Link from "next/link";
import { Briefcase, GraduationCap, Tags, type LucideIcon } from "lucide-react";
import type { AlumniListItemResponse } from "@pkka/api";
import {
  ALUMN_EMPTY,
  MENTOR_LABEL,
  alumnName,
  alumnRoleLabel,
  graduationYearLabel,
} from "@pkka/domain";
import { Avatar } from "@/components/ui/avatar";
import { Card } from "@/components/ui/card";
import { CardHeading } from "@/components/content/card-heading";
import { cn } from "@/lib/utils";

const VISIBLE_TAGS = 3;

type AlumniCardProps = {
  alumn: AlumniListItemResponse;
  directoryHref: string;
};

export function AlumniCard({ alumn, directoryHref }: AlumniCardProps) {
  const name = alumnName(alumn, "Alumn");
  const year = graduationYearLabel(alumn.graduationYear);
  const role = alumnRoleLabel(alumn);
  const tags = alumn.tags.map((tag) => tag.name);
  const tagsLabel =
    tags.slice(0, VISIBLE_TAGS).join(", ") +
    (tags.length > VISIBLE_TAGS ? ` +${tags.length - VISIBLE_TAGS}` : "");

  return (
    <Link
      href={`${directoryHref}/${alumn.id}`}
      className="group focus-visible:ring-ring block h-full rounded-xl transition-opacity hover:opacity-90 focus-visible:ring-2 focus-visible:outline-none"
    >
      <Card className="bg-muted flex h-full flex-col gap-6 overflow-visible p-6 shadow-none ring-0">
        {alumn.willingToMentor ? (
          <span className="bg-primary text-primary-foreground inline-flex w-fit items-center gap-1 rounded-lg px-3 py-1 text-[11px] font-semibold tracking-widest uppercase">
            <GraduationCap className="size-3.5" aria-hidden="true" />
            {MENTOR_LABEL}
          </span>
        ) : null}

        <div className="flex items-center gap-4">
          <Avatar src={alumn.avatarUrl} fallback={name} alt="" size="lg" />
          <CardHeading className="min-w-0 flex-1">{name}</CardHeading>
        </div>

        <ul className="space-y-3 text-sm">
          <AlumniCardRow icon={GraduationCap} value={year} empty={ALUMN_EMPTY.year} />
          <AlumniCardRow icon={Briefcase} value={role} empty={ALUMN_EMPTY.role} />
          <AlumniCardRow icon={Tags} value={tagsLabel} empty={ALUMN_EMPTY.skills} />
        </ul>
      </Card>
    </Link>
  );
}

function AlumniCardRow({
  icon: Icon,
  value,
  empty,
}: {
  icon: LucideIcon;
  value: string;
  empty: string;
}) {
  return (
    <li
      className={cn("flex items-start gap-3", value ? "text-foreground" : "text-muted-foreground")}
    >
      <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{value || empty}</span>
    </li>
  );
}
