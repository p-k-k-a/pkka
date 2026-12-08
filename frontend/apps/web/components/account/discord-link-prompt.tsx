"use client";

import { DiscordIcon } from "@pkka/icons/web";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

type DiscordLinkPromptProps = {
  title: string;
  description?: string;
};

/** Asks a user with no Discord on their account to link one, without signing them out. */
export function DiscordLinkPrompt({ title, description }: DiscordLinkPromptProps) {
  const { linkDiscord } = useAuth();

  return (
    <div className="border-border flex flex-col gap-4 rounded-xl border p-5 sm:flex-row sm:items-center">
      <div className="flex-1 space-y-1">
        <p className="text-foreground font-semibold">{title}</p>
        {description ? <p className="text-muted-foreground text-sm">{description}</p> : null}
      </div>
      <Button type="button" className="shrink-0" onClick={linkDiscord}>
        <DiscordIcon data-icon="inline-start" className="size-4" />
        Połącz z Discordem
      </Button>
    </div>
  );
}
