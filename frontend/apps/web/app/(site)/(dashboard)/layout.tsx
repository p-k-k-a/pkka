import { RequireSignIn } from "@/components/auth/require-sign-in";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return <RequireSignIn>{children}</RequireSignIn>;
}
