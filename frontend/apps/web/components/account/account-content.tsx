"use client";

import { SectionShell } from "@/components/content/section-shell";
import { LinkedAccounts } from "@/components/account/linked-accounts";
import { DeleteAccount } from "@/components/profile/delete-account";
import { ManageAccount } from "@/components/profile/manage-account";
import { useAuth } from "@/lib/auth-context";

export function AccountContent() {
  const { user } = useAuth();

  return (
    <SectionShell title="Konto" description="Połączone konta, dane logowania i usunięcie konta.">
      <div className="flex max-w-[720px] flex-col gap-6">
        <LinkedAccounts />
        <div className="flex flex-col gap-3">
          <ManageAccount returnPath="/dashboard/account" />
          <DeleteAccount accountEmail={user?.email} />
        </div>
      </div>
    </SectionShell>
  );
}
