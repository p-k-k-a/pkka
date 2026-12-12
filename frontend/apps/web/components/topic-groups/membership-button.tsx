"use client";

import { toast } from "sonner";
import { useToggleTopicGroupMembership, type TopicGroupResponse } from "@pkka/api";
import { TOPIC_GROUP_ACTION_LABELS, topicGroupMembershipErrorMessage } from "@pkka/domain";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type MembershipButtonProps = {
  group: TopicGroupResponse;
  prominent?: boolean;
  className?: string;
};

/** Callers don't render it for the coordinator, who can't leave the group. */
export function MembershipButton({ group, prominent, className }: MembershipButtonProps) {
  const { toggleMembership, isPending } = useToggleTopicGroupMembership(group, (joining, status) =>
    toast.error(topicGroupMembershipErrorMessage(status, joining)),
  );
  const L = TOPIC_GROUP_ACTION_LABELS;
  const labels = group.member
    ? { idle: L.leave, pending: L.leaving }
    : { idle: L.join, pending: L.joining };

  return (
    <Button
      type="button"
      size={prominent ? "xl" : "sm"}
      variant={group.member ? "outline" : "default"}
      disabled={isPending}
      onClick={toggleMembership}
      className={cn("font-semibold", className)}
    >
      {isPending ? labels.pending : labels.idle}
    </Button>
  );
}
