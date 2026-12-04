"use client";

import { ApplicationStatus, useGetMine, type ApplicationResponse } from "@pkka/api";
import { useAuth } from "@/lib/auth-context";
import { isAdmin, isVerifiedAlumn } from "@pkka/domain";

export function useVerificationStatus() {
  const { user, isAuthenticated, isLoading: isAuthLoading } = useAuth();
  const admin = isAdmin(user?.roles);
  const isVerified = isVerifiedAlumn(user?.roles);

  const query = useGetMine({
    query: {
      enabled: isAuthenticated && !admin && !isVerified,
      retry: false,
    },
  });

  const application = query.data?.data as ApplicationResponse | undefined;

  return {
    ...query,
    isAuthLoading,
    isAuthenticated,
    user,
    admin,
    application,
    isVerified,
    isRejected: application?.status === ApplicationStatus.REJECTED,
  };
}
