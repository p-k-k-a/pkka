"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetMyDiscordStatus } from "@pkka/api";
import { LOGIN_REQUIRED_PARAM } from "@/lib/auth-navigation";
import { useAuth } from "@/lib/auth-context";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";
import { Skeleton } from "@/components/ui/skeleton";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuth();
  // Asking for the Discord status makes the backend align the user's Discord roles.
  useGetMyDiscordStatus({ query: { enabled: isAuthenticated } });

  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      router.replace(`/login?${LOGIN_REQUIRED_PARAM}`);
    }
  }, [isAuthenticated, isLoading, router]);

  if (isLoading || !isAuthenticated) {
    return (
      <div className="bg-background flex h-dvh items-center justify-center p-6">
        <Skeleton className="h-96 w-full max-w-3xl rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="bg-background flex h-dvh flex-col overflow-hidden">
      <DashboardHeader />
      <div className="flex min-h-0 flex-1 flex-col md:flex-row">
        <DashboardSidebar />
        <main className="dashboard-main relative min-w-0 flex-1 overflow-y-auto [overflow-wrap:anywhere]">
          {children}
        </main>
      </div>
    </div>
  );
}
