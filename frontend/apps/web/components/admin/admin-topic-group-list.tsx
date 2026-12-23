"use client";

import { CardHeading } from "@/components/content/card-heading";
import { LabeledDetails } from "@/components/labeled-details";
import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  Crown,
  MessageCircleOff,
  Users,
} from "lucide-react";
import {
  TopicGroupDiscordStatus,
  useListAdminTopicGroupMembers,
  useListAdminTopicGroups,
  type AdminTopicGroupResponse,
} from "@pkka/api";
import { DiscordIcon } from "@pkka/icons/web";
import {
  formatEventDateLong,
  topicGroupMemberCountLabel,
  topicGroupMemberName,
} from "@pkka/domain";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { ScreenState } from "@/components/content/screen-state";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { ADMIN_ALUMNI_PATH } from "@/lib/admin-paths";
import { CoordinatorBadge } from "@/components/topic-groups/coordinator-badge";

const PAGE_SIZE = 20;

const MISSING_CHANNEL_LABELS: Record<TopicGroupDiscordStatus, string> = {
  [TopicGroupDiscordStatus.LINKED]: "brak linku do kanału",
  [TopicGroupDiscordStatus.MISSING]: "kanał nie powstał",
  [TopicGroupDiscordStatus.NOT_CONFIGURED]: "nieskonfigurowany",
};

function AdminTopicGroupMembers({ groupId }: { groupId: string }) {
  const {
    data: membersResponse,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListAdminTopicGroupMembers(groupId);

  if (isLoading) return <Skeleton className="h-24 w-full" />;
  if (isError || membersResponse?.status !== 200) {
    return <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />;
  }

  return (
    <ul className="-mx-1.5 space-y-1">
      {membersResponse.data.map((member) => {
        const name = topicGroupMemberName(member);
        return (
          <li key={member.id}>
            <Link
              href={`${ADMIN_ALUMNI_PATH}/${member.id}`}
              className="hover:bg-foreground/10 focus-visible:ring-ring flex items-center gap-2 rounded-md px-1.5 py-1 transition-colors focus-visible:ring-2 focus-visible:outline-none"
            >
              <Avatar src={member.avatarUrl ?? undefined} fallback={name} alt="" size="sm" />
              <span title={name} className="card-preview text-foreground text-sm font-medium">
                {name}
              </span>
              {member.coordinator ? <CoordinatorBadge label="Koordynator" /> : null}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function AdminTopicGroupItem({ group }: { group: AdminTopicGroupResponse }) {
  const [open, setOpen] = useState(false);
  const coordinatorName = group.coordinator
    ? `${group.coordinator.firstName} ${group.coordinator.lastName}`
    : "Brak koordynatora";
  const details = [
    { icon: Crown, label: "Koordynator", value: coordinatorName },
    { icon: CalendarDays, label: "Utworzona", value: formatEventDateLong(group.createdAt) },
    { icon: Users, label: "Członkowie", value: String(group.memberCount) },
    group.discordChannelUrl
      ? {
          icon: DiscordIcon,
          label: "Discord",
          value: (
            <a
              href={group.discordChannelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-accent relative z-10 inline-flex items-center gap-1 font-semibold underline-offset-4 hover:underline"
            >
              Kanał Discord
              <ArrowUpRight className="size-3.5" aria-hidden="true" />
            </a>
          ),
        }
      : {
          icon: MessageCircleOff,
          label: "Discord",
          value: MISSING_CHANNEL_LABELS[group.discord],
        },
  ];

  return (
    <>
      <div className="group relative h-full rounded-xl transition-opacity hover:opacity-90">
        <Card className="bg-muted h-full gap-5 rounded-xl p-6 shadow-none ring-0">
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="focus-visible:ring-ring rounded-xl text-left after:absolute after:inset-0 after:rounded-xl focus-visible:ring-2 focus-visible:outline-none"
          >
            <CardHeading>{group.name}</CardHeading>
          </button>
          {group.description ? (
            <p className="card-preview text-muted-foreground text-sm leading-relaxed">
              {group.description}
            </p>
          ) : null}
          <LabeledDetails items={details} />
        </Card>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="font-heading pr-8 text-xl [overflow-wrap:anywhere]">
              {group.name}
            </DialogTitle>
            <DialogDescription>Grupa tematyczna</DialogDescription>
          </DialogHeader>
          <LabeledDetails items={details} />
          {group.description ? (
            <p className="text-foreground text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
              {group.description}
            </p>
          ) : null}
          {group.discordChannelUrl ? (
            <Button asChild variant="outline" size="sm" className="w-full">
              <a href={group.discordChannelUrl} target="_blank" rel="noopener noreferrer">
                <DiscordIcon data-icon="inline-start" className="size-4" />
                Kanał Discord
                <ArrowUpRight data-icon="inline-end" />
              </a>
            </Button>
          ) : null}
          {group.memberCount > 0 ? (
            <div className="border-foreground/10 space-y-2 border-t pt-4">
              <h3 className="text-foreground text-sm font-semibold">
                {topicGroupMemberCountLabel(group.memberCount)}
              </h3>
              {open ? <AdminTopicGroupMembers groupId={group.id} /> : null}
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AdminTopicGroupList() {
  const [page, setPage] = useState(0);
  const {
    data: response,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListAdminTopicGroups({ page, size: PAGE_SIZE });

  const pageData = response?.data;
  const groups = pageData?.content ?? [];
  const totalPages = pageData?.totalPages ?? 0;
  const currentPage = pageData?.number ?? page;

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (isError && !pageData) {
    return <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />;
  }
  if (groups.length === 0) {
    return <p className="text-muted-foreground">Brak grup.</p>;
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {groups.map((group) => (
          <AdminTopicGroupItem key={group.id} group={group} />
        ))}
      </div>

      {totalPages > 1 ? (
        <div className="flex items-center justify-between gap-4 pt-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage <= 0}
            onClick={() => setPage((prev) => Math.max(0, prev - 1))}
          >
            <ArrowLeft data-icon="inline-start" />
            Poprzednia
          </Button>
          <p className="text-muted-foreground text-sm">
            Strona {currentPage + 1} z {totalPages}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setPage((prev) => prev + 1)}
          >
            Następna
            <ArrowRight data-icon="inline-end" />
          </Button>
        </div>
      ) : null}
    </>
  );
}
