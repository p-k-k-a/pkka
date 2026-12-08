"use client";

import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { DiscordLinkPrompt } from "@/components/account/discord-link-prompt";

/** Shown on the user's own profile until a Discord account is linked. */
export function UnlinkedDiscordPrompt({ className }: { className?: string }) {
  const { data } = useGetMyDiscordStatus();
  if (data?.data.status !== DiscordStatus.NOT_LINKED) return null;

  return (
    <div className={className}>
      <DiscordLinkPrompt
        title="Połącz konto z Discordem"
        description="Dostaniesz rolę alumna na serwerze klubu i wejdziesz na kanały swoich grup tematycznych."
      />
    </div>
  );
}
