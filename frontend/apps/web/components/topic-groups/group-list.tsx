"use client";

import Link from "next/link";
import { Users } from "lucide-react";
import { useListTopicGroups, type TopicGroupResponse } from "@pkka/api";
import { topicGroupMemberCountLabel } from "@pkka/domain";
import { CardHeading } from "@/components/content/card-heading";
import { SectionHeading } from "@/components/content/section-heading";
import { cn } from "@/lib/utils";
import { ScreenState } from "@/components/content/screen-state";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { MembershipButton } from "@/components/topic-groups/membership-button";
import { CoordinatorBadge } from "@/components/topic-groups/coordinator-badge";

function GroupCard({ group }: { group: TopicGroupResponse }) {
  return (
    <Card className="bg-muted relative flex h-full flex-col gap-4 p-6 shadow-none ring-0 transition-opacity has-[a:hover]:opacity-90">
      <div className="space-y-2">
        <Link
          href={`/dashboard/groups/${group.slug}`}
          className="focus-visible:ring-ring block after:absolute after:inset-0 focus-visible:ring-2 focus-visible:outline-none"
        >
          <CardHeading>{group.name}</CardHeading>
        </Link>
        {group.description ? (
          <p
            title={group.description}
            className="card-preview text-muted-foreground text-sm leading-relaxed"
          >
            {group.description}
          </p>
        ) : null}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-2">
        <span className="text-muted-foreground inline-flex items-center gap-1.5 text-sm font-medium">
          <Users className="size-4" aria-hidden="true" />
          {topicGroupMemberCountLabel(group.memberCount)}
        </span>
        {group.coordinator ? <CoordinatorBadge label="Koordynujesz" /> : null}
        {group.member ? null : <MembershipButton group={group} className="relative z-10" />}
      </div>
    </Card>
  );
}

export function GroupList() {
  const {
    data: groupsResponse,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListTopicGroups({ size: 100 });
  const groups = groupsResponse?.data.content;

  if (isLoading) {
    return (
      <div className="grid gap-6 md:grid-cols-2">
        <Skeleton className="h-48 rounded-xl" />
        <Skeleton className="h-48 rounded-xl" />
      </div>
    );
  }

  if (isError && !groups) {
    return <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />;
  }

  if (!groups?.length) {
    return <p className="text-muted-foreground">Brak grup. Zaproponuj pierwszą.</p>;
  }

  return (
    <div className="space-y-12">
      <Section title="Twoje grupy" groups={groups.filter((group) => group.member)} />
      <Section title="Pozostałe grupy" groups={groups.filter((group) => !group.member)} />
    </div>
  );
}

function Section({ title, groups }: { title: string; groups: TopicGroupResponse[] }) {
  if (!groups.length) return null;
  return (
    <section className="space-y-6">
      <SectionHeading title={title} count={groups.length} />
      <div
        className={cn(
          "grid grid-cols-1 gap-6",
          groups.length >= 2 && "md:grid-cols-2",
          groups.length >= 3 && "xl:grid-cols-3",
        )}
      >
        {groups.map((group) => (
          <GroupCard key={group.id} group={group} />
        ))}
      </div>
    </section>
  );
}
