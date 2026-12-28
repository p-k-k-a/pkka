import { useAuth } from "@/lib/auth-context";
import { ApiError, ApplicationStatus, useGetMine, useMe } from "@pkka/api";
import { isVerifiedAlumn } from "@pkka/domain";

export type MembershipStatus = "verified" | "underReview" | "rejected" | "unverified" | "unknown";

export const APPLICATION_MEMBERSHIP: Record<ApplicationStatus, MembershipStatus> = {
  UNDER_REVIEW: "underReview",
  APPROVED: "verified",
  REJECTED: "rejected",
};

export const isMissingApplication = (error: unknown) =>
  error instanceof ApiError && error.status === 404;

export function useMembershipStatus(): MembershipStatus | undefined {
  const { user } = useAuth();
  const { data: meData } = useMe({ query: { enabled: !!user } });
  const me = meData?.data;
  const verified = isVerifiedAlumn(me?.roles);
  const { data, error } = useGetMine({ query: { enabled: !!me && !verified } });

  const application = data?.data;

  if (!me) return undefined;
  if (verified) return "verified";
  if (application) return APPLICATION_MEMBERSHIP[application.status];
  if (!error) return undefined;
  return isMissingApplication(error) ? "unverified" : "unknown";
}
