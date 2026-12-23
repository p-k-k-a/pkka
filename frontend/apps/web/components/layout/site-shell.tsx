"use client";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { PublicShell } from "@/components/layout/public-shell";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/lib/auth-context";

/** Guests and signed-in users share addresses such as /events, so the session picks the frame. */
export function SiteShell({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    const placeholder = (
      <div className="bg-background flex h-dvh items-center justify-center p-6">
        <Skeleton className="h-96 w-full max-w-3xl rounded-2xl" />
      </div>
    );

    return (
      <>
        <div className="in-data-signed-in:hidden">
          <PublicShell>{placeholder}</PublicShell>
        </div>
        <div className="hidden in-data-signed-in:block">{placeholder}</div>
      </>
    );
  }

  return isAuthenticated ? (
    <DashboardShell>{children}</DashboardShell>
  ) : (
    <PublicShell>{children}</PublicShell>
  );
}
