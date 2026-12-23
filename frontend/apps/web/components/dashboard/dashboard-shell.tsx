"use client";

import { useGetMyDiscordStatus } from "@pkka/api";
import { DashboardHeader } from "@/components/dashboard/dashboard-header";
import { DashboardSidebar } from "@/components/dashboard/dashboard-sidebar";

export function DashboardShell({ children }: { children: React.ReactNode }) {
  // Asking for the Discord status makes the backend align the user's Discord roles.
  useGetMyDiscordStatus();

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
