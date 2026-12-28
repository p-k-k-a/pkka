import { SessionShell } from "@/components/layout/session-shell";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <SessionShell>{children}</SessionShell>;
}
