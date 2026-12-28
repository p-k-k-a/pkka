import Link from "next/link";
import { Briefcase, GraduationCap, Tags, type LucideIcon } from "lucide-react";
import { DiscordIcon } from "@pkka/icons/web";
import type { AlumniListItemResponse } from "@pkka/api";
import {
  ALUMN_EMPTY,
  MENTOR_LABEL,
  alumnName,
  alumnRoleLabel,
  graduationYearLabel,
} from "@pkka/domain";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { CardHeading } from "@/components/content/card-heading";
import { cn } from "@/lib/utils";

const VISIBLE_TAGS = 3;

type AlumniCardProps = {
  alumn: AlumniListItemResponse;
  directoryHref: string;
  discordUrl?: string | null;
};

export function AlumniCard({ alumn, directoryHref, discordUrl }: AlumniCardProps) {
  const name = alumnName(alumn, "Alumn");
  const year = graduationYearLabel(alumn.graduationYear);
  const role = alumnRoleLabel(alumn);
  const tags = alumn.tags.map((tag) => tag.name);
  const tagsLabel =
    tags.slice(0, VISIBLE_TAGS).join(", ") +
    (tags.length > VISIBLE_TAGS ? ` +${tags.length - VISIBLE_TAGS}` : "");

  return (
    <Card className="bg-muted has-[[data-card-link]:focus-visible]:ring-ring relative isolate flex h-full min-w-0 flex-col gap-0 p-0 shadow-none ring-0 transition-opacity has-[[data-card-link]:focus-visible]:ring-2 has-[[data-card-link]:hover]:opacity-90">
      {/* The link's overlay sits under the content, so the whole card opens the profile while the
          rows keep their tooltips and the Discord button stays a link of its own. */}
      <Link
        href={`${directoryHref}/${alumn.id}`}
        data-card-link
        className="group flex flex-1 flex-col gap-6 p-6 outline-none after:absolute after:inset-0 after:-z-10"
      >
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
          <AlumniCardRow
            icon={Tags}
            value={tagsLabel}
            skillsTitle={tags.join(", ")}
            empty={ALUMN_EMPTY.skills}
          />
        </ul>
      </Link>
      {discordUrl ? (
        <Button
          asChild
          variant="outline"
          className="mx-6 mb-6 h-auto min-h-[34px] py-1.5 text-center whitespace-normal"
        >
          <a
            href={discordUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Napisz na Discordzie: ${name}`}
          >
            <DiscordIcon className="size-4" />
            Napisz na Discordzie
          </a>
        </Button>
      ) : null}
    </Card>
  );
}

function AlumniCardRow({
  icon: Icon,
  value,
  empty,
  skillsTitle,
}: {
  icon: LucideIcon;
  value: string;
  empty: string;
  skillsTitle?: string;
}) {
  return (
    <li
      className={cn("flex items-start gap-3", value ? "text-foreground" : "text-muted-foreground")}
    >
      <Icon className="text-muted-foreground mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span
        title={skillsTitle || value || empty}
        className={
          skillsTitle !== undefined
            ? "line-clamp-1 min-w-0 [overflow-wrap:anywhere]"
            : "card-preview"
        }
      >
        {value || empty}
      </span>
    </li>
  );
}
