import { ApplicationStatus, TopicGroupRequestStatus } from "@pkka/api";
import { StatusPill } from "@/components/content/status-pill";
import { statusLabel } from "@pkka/domain";

type ReviewStatus = ApplicationStatus | TopicGroupRequestStatus;

const STATUS_TONE: Record<ReviewStatus, "blue" | "amber" | "rejected"> = {
  [ApplicationStatus.UNDER_REVIEW]: "amber",
  [ApplicationStatus.APPROVED]: "blue",
  [ApplicationStatus.REJECTED]: "rejected",
};

type StatusBadgeProps = {
  status: ReviewStatus;
  label?: string;
};

export function StatusBadge({ status, label = statusLabel(status) }: StatusBadgeProps) {
  return <StatusPill tone={STATUS_TONE[status]}>{label}</StatusPill>;
}
