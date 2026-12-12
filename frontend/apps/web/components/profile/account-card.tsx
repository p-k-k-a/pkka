import { SectionTitle } from "@/components/content/section-title";
import { DeleteAccount } from "@/components/profile/delete-account";
import { ManageAccount } from "@/components/profile/manage-account";
import { Card } from "@/components/ui/card";

export function AccountCard({
  returnPath,
  accountEmail,
  showTitle = true,
}: {
  returnPath: string;
  accountEmail?: string | null;
  showTitle?: boolean;
}) {
  return (
    <Card className="gap-3 rounded-lg p-5 shadow-none">
      {showTitle ? <SectionTitle>Konto</SectionTitle> : null}
      <div className="flex flex-col">
        <ManageAccount returnPath={returnPath} />
        <div className="bg-foreground/10 mx-2 h-px" />
        <DeleteAccount accountEmail={accountEmail} />
      </div>
    </Card>
  );
}
