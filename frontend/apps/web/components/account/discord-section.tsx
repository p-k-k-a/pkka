"use client";

import { Check } from "lucide-react";
import { DiscordIcon } from "@pkka/icons/web";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionTitle } from "@/components/content/section-title";
import { UnlinkDiscord } from "@/components/account/linked-accounts";
import { useAuth } from "@/lib/auth-context";

/** Profile edit section that links Discord, or shows it linked with a way to unlink. */
export function DiscordSection() {
  const { linkDiscord } = useAuth();
  const { data, isPending } = useGetMyDiscordStatus();
  const status = data?.data.status;
  const canUnlink = data?.data.canUnlink ?? false;
  const linked = status === DiscordStatus.ON_SERVER || status === DiscordStatus.NOT_ON_SERVER;

  return (
    <section className="space-y-5">
      <SectionTitle>Discord</SectionTitle>
      <p className="text-muted-foreground text-sm">
        Połączenie konta z Discordem, jeśli jesteś na serwerze Klubu Alumnów, weryfikuje Cię
        automatycznie na platformie.
      </p>
      {isPending ? (
        <Skeleton className="h-9 w-48 rounded-lg" />
      ) : linked ? (
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-foreground inline-flex items-center gap-2 font-semibold">
            <DiscordIcon className="size-5" aria-hidden="true" />
            Discord
            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
              <Check className="size-3.5" aria-hidden="true" />
              Połączono
            </span>
          </span>
          {canUnlink ? (
            <UnlinkDiscord />
          ) : (
            <p className="text-muted-foreground text-sm">
              To Twój jedyny sposób logowania, więc nie można go odłączyć.
            </p>
          )}
        </div>
      ) : status === DiscordStatus.NOT_LINKED ? (
        <Button type="button" onClick={linkDiscord}>
          <DiscordIcon data-icon="inline-start" className="size-4" />
          Połącz z Discordem
        </Button>
      ) : (
        <p className="text-muted-foreground text-sm">
          Nie udało się sprawdzić połączenia. Spróbuj odświeżyć stronę.
        </p>
      )}
    </section>
  );
}
