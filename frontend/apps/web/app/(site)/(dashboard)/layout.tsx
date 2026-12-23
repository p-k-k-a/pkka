import { RequireSession } from "@/components/auth/require-session";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <RequireSession>{children}</RequireSession>;
}
