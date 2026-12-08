"use client";

import { DiscordIcon } from "@pkka/icons/web";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/lib/auth-context";

/**
 * Links Discord to this account: the backend approves at that login when the club's server
 * vouches for the user. Hidden once Discord is linked, since linking again would vouch for no one new.
 */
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
