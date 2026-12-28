"use client";

import { AppGuide } from "@/components/app-guide";
import { InfoPageContent } from "@/components/info-page-content";
import { useAuth } from "@/lib/auth-context";
import { useVerificationStatus } from "@/lib/use-verification-status";

export default function InfoPage() {
  const { isAuthenticated } = useAuth();
  const { admin, isVerified, isLoading } = useVerificationStatus();

  if (!isAuthenticated) return <InfoPageContent />;
  if (isLoading) return null;
  return <AppGuide viewer={admin || isVerified ? "verified" : "unverified"} showAdmin={admin} />;
}
