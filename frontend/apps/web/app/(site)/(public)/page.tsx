"use client";

import { DashboardHome } from "@/components/dashboard/dashboard-home";
import { PublicHome } from "@/components/public-home";
import { useAuth } from "@/lib/auth-context";

export default function HomePage() {
  const { isAuthenticated } = useAuth();
  return isAuthenticated ? <DashboardHome /> : <PublicHome />;
}
