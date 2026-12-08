"use client";

import { Check } from "lucide-react";
import { DiscordIcon } from "@pkka/icons/web";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionTitle } from "@/components/content/section-title";
import { useAuth } from "@/lib/auth-context";

/** Profile edit section that links Discord, or shows that it is linked. */
export function DiscordSection() {
  const { linkDiscord } = useAuth();
  const { data, isPending } = useGetMyDiscordStatus();
  const status = data?.data.status;
  const linked = status === DiscordStatus.ON_SERVER || status === DiscordStatus.NOT_ON_SERVER;

  return (
    <section className="space-y-5">
      <SectionTitle>Discord</SectionTitle>
      {isPending ? (
        <Skeleton className="h-6 w-40 rounded-lg" />
      ) : linked ? (
        <p className="text-foreground flex items-center gap-2 text-sm font-medium">
          <DiscordIcon className="size-5" aria-hidden="true" />
          Połączono
          <Check className="text-muted-foreground size-4" aria-hidden="true" />
        </p>
      ) : status === DiscordStatus.NOT_LINKED ? (
        <>
          <p className="text-muted-foreground text-sm">
            Połączenie konta z Discordem, jeśli jesteś na serwerze Klubu Alumnów, weryfikuje Cię
            automatycznie na platformie.
          </p>
          <Button type="button" onClick={linkDiscord}>
            <DiscordIcon data-icon="inline-start" className="size-4" />
            Połącz z Discordem
          </Button>
        </>
      ) : (
        <p className="text-muted-foreground text-sm">
          Nie udało się sprawdzić połączenia. Spróbuj odświeżyć stronę.
        </p>
      )}
    </section>
  );
}
