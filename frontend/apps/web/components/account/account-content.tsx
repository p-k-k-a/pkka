"use client";

import { SectionShell } from "@/components/content/section-shell";
import { AccountCard } from "@/components/profile/account-card";
import { useAuth } from "@/lib/auth-context";

export function AccountContent() {
  const { user } = useAuth();

  return (
    <SectionShell title="Konto" description="Dane logowania i usunięcie konta.">
      <div className="max-w-[720px]">
        <AccountCard returnPath="/dashboard/account" accountEmail={user?.email} showTitle={false} />
      </div>
    </SectionShell>
  );
}
