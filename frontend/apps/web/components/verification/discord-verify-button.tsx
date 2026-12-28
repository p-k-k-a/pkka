"use client";

import { DiscordIcon } from "@pkka/icons/web";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

// Hidden once Discord is linked: linking again would not verify anyone new.
export function DiscordVerifyButton() {
  const { linkDiscord } = useAuth();
  const { data } = useGetMyDiscordStatus();

  if (data?.data.status !== DiscordStatus.NOT_LINKED) return null;

  return (
    <Button variant="outline" size="xl" className="w-full font-semibold" onClick={linkDiscord}>
      <DiscordIcon className="size-5" />
      Zweryfikuj przez Discord
    </Button>
  );
}
