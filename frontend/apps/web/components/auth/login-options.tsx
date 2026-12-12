"use client";

import { Info } from "lucide-react";
import { DiscordIcon } from "@pkka/icons/web";
import { SCREEN_STATE_COPY } from "@pkka/domain";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

export function LoginOptions({ error, loginRequired }: { error?: string; loginRequired: boolean }) {
  const { loginWithKeycloak, loginWithDiscord, register } = useAuth();

  return (
    <div className="bg-background w-full max-w-md space-y-7 rounded-lg p-8 md:p-10">
      <div className="space-y-2 text-center">
        <h1 className="font-heading text-foreground text-[28px] font-semibold tracking-tight md:text-[33px]">
          Zaloguj się
        </h1>
        <p className="text-muted-foreground text-sm leading-relaxed md:text-base">
          Dołącz do społeczności Klubu Alumnów Wydziału Informatyki AGH.
        </p>
      </div>

      {error ? (
        <Alert>
          <AlertDescription className="text-foreground">{error}</AlertDescription>
        </Alert>
      ) : loginRequired ? (
        <p
          role="status"
          className="text-muted-foreground flex items-start justify-center gap-2 text-sm"
        >
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          {SCREEN_STATE_COPY.loginRequired}
        </p>
      ) : null}

      <div className="space-y-3">
        <Button size="xl" className="w-full font-semibold" onClick={loginWithKeycloak}>
          Zaloguj się
        </Button>

        <Button
          variant="outline"
          size="xl"
          className="w-full font-semibold"
          onClick={loginWithDiscord}
        >
          <DiscordIcon className="size-5" />
          Kontynuuj przez Discord
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <div className="bg-border h-px flex-1" />
        <span className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
          Nie masz konta?
        </span>
        <div className="bg-border h-px flex-1" />
      </div>

      <Button variant="outline" size="xl" className="w-full font-semibold" onClick={register}>
        Zarejestruj się
      </Button>
    </div>
  );
}
