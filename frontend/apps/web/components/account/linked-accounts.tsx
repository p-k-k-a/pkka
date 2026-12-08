"use client";

import { useState } from "react";
import { Check, Unlink } from "lucide-react";
import { DiscordIcon } from "@pkka/icons/web";
import {
  ApiError,
  DiscordStatus,
  getGetMyDiscordStatusQueryKey,
  getGetMyProfileQueryKey,
  useGetMyDiscordStatus,
  useUnlinkMyDiscord,
} from "@pkka/api";
import { useQueryClient } from "@tanstack/react-query";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { SectionTitle } from "@/components/content/section-title";
import { useAuth } from "@/lib/auth-context";

function unlinkErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 409) {
    return "Discord to Twój jedyny sposób logowania. Ustaw hasło w koncie Keycloak, zanim go odłączysz.";
  }
  return "Nie udało się odłączyć Discorda. Spróbuj ponownie za chwilę.";
}

export function UnlinkDiscord() {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const unlink = useUnlinkMyDiscord({
    mutation: {
      onSuccess: async () => {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetMyDiscordStatusQueryKey() }),
          queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() }),
        ]);
        setOpen(false);
      },
    },
  });

  const close = () => {
    if (unlink.isPending) return;
    setOpen(false);
    unlink.reset();
  };

  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={() => setOpen(true)}>
        <Unlink data-icon="inline-start" />
        Odłącz
      </Button>

      <AlertDialog open={open} onOpenChange={(next) => !next && close()}>
        <AlertDialogContent onOverlayClick={close}>
          <AlertDialogHeader>
            <AlertDialogTitle>Odłączyć Discorda?</AlertDialogTitle>
            <AlertDialogDescription>
              Stracisz role klubu na serwerze Discord i dostęp do kanałów grup tematycznych. Możesz
              połączyć konto ponownie w każdej chwili.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {unlink.isError ? (
            <p className="text-destructive text-sm font-medium">
              {unlinkErrorMessage(unlink.error)}
            </p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={unlink.isPending}>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={unlink.isPending}
              onClick={(event) => {
                event.preventDefault();
                unlink.mutate();
              }}
            >
              {unlink.isPending ? "Odłączanie…" : "Odłącz"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}

function DiscordRowAction({ status, canUnlink }: { status?: DiscordStatus; canUnlink: boolean }) {
  const { linkDiscord } = useAuth();

  if (status === DiscordStatus.NOT_LINKED) {
    return (
      <Button type="button" size="sm" onClick={linkDiscord}>
        Połącz
      </Button>
    );
  }
  return canUnlink ? <UnlinkDiscord /> : null;
}

function discordDescription(status: DiscordStatus | undefined, canUnlink: boolean) {
  switch (status) {
    case DiscordStatus.NOT_LINKED:
      return "Połącz, żeby dostać rolę alumna na serwerze klubu i wejść na kanały grup.";
    case DiscordStatus.NOT_ON_SERVER:
    case DiscordStatus.ON_SERVER:
      return canUnlink
        ? "Konto połączone."
        : "Konto połączone. To Twój jedyny sposób logowania, więc nie można go odłączyć.";
    default:
      return "Nie udało się sprawdzić połączenia. Spróbuj odświeżyć stronę.";
  }
}

export function LinkedAccounts() {
  const { data, isPending } = useGetMyDiscordStatus();
  const status = data?.data.status;
  const canUnlink = data?.data.canUnlink ?? false;
  const linked = status === DiscordStatus.ON_SERVER || status === DiscordStatus.NOT_ON_SERVER;

  return (
    <Card className="gap-5 rounded-lg p-5 shadow-none">
      <SectionTitle>Połączone konta</SectionTitle>
      {isPending ? (
        <Skeleton className="h-12 w-full rounded-lg" />
      ) : (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-start gap-3">
            <span className="bg-muted dark:bg-background flex size-10 shrink-0 items-center justify-center rounded-lg">
              <DiscordIcon className="text-foreground size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 space-y-1">
              <p className="text-foreground flex items-center gap-2 font-semibold">
                Discord
                {linked ? (
                  <span className="text-muted-foreground inline-flex items-center gap-1 text-xs font-medium">
                    <Check className="size-3.5" aria-hidden="true" />
                    Połączono
                  </span>
                ) : null}
              </p>
              <p className="text-muted-foreground text-sm">
                {discordDescription(status, canUnlink)}
              </p>
            </div>
          </div>
          <div className="shrink-0">
            <DiscordRowAction status={status} canUnlink={canUnlink} />
          </div>
        </div>
      )}
    </Card>
  );
}
