"use client";

import { AppGuide } from "@/components/app-guide";
import { useVerificationStatus } from "@/lib/use-verification-status";

export default function DashboardInfoPage() {
  const { admin, isVerified, isLoading } = useVerificationStatus();
  if (isLoading) return null;
  return <AppGuide viewer={admin || isVerified ? "verified" : "unverified"} showAdmin={admin} />;
}
