"use client";

import { DiscordIcon } from "@pkka/icons/web";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

/** `notice` explains why the user is back here, e.g. a sign-in finished in another tab. */
export function LoginOptions({ notice }: { notice?: string }) {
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

      {notice ? (
        <Alert>
          <AlertDescription className="text-foreground">{notice}</AlertDescription>
        </Alert>
      ) : null}

      <div className="space-y-3">
        <Button size="xl" className="w-full font-semibold" onClick={loginWithKeycloak}>
          Zaloguj się przez SSO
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

      <Button variant="secondary" size="xl" className="w-full font-semibold" onClick={register}>
        Zarejestruj się
      </Button>
    </div>
  );
}
