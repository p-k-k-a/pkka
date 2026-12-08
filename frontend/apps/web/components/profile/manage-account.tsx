"use client";

import { ExternalLink, UserCog } from "lucide-react";
import { Button } from "@/components/ui/button";
import { accountConsoleUrl } from "@/lib/api-config";

export function ManageAccount({ returnPath }: { returnPath: string }) {
  return (
    <Button asChild variant="outline" className="w-full">
      <a
        href={accountConsoleUrl(`${window.location.origin}${returnPath}`)}
        target="_blank"
        rel="noopener noreferrer"
      >
        <UserCog data-icon="inline-start" />
        Zarządzaj kontem Keycloak
        <ExternalLink data-icon="inline-end" className="text-muted-foreground" />
      </a>
    </Button>
  );
}
