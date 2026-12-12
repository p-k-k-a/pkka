"use client";

import { ExternalLink, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accountConsoleUrl } from "@/lib/api-config";

export const ACCOUNT_ROW_CLASS =
  "h-11 w-full justify-start rounded-md px-2 text-sm font-semibold hover:bg-foreground/5";

export function ManageAccount({ returnPath }: { returnPath: string }) {
  return (
    <Button asChild variant="ghost" className={ACCOUNT_ROW_CLASS}>
      <a
        href={accountConsoleUrl(`${window.location.origin}${returnPath}`)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <UserCog data-icon="inline-start" className="text-muted-foreground" />
        <span className="flex-1">Zarządzaj kontem</span>
        <ExternalLink data-icon="inline-end" className="text-muted-foreground" />
      </a>
    </Button>
  );
}
