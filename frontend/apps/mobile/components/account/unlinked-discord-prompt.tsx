import { DiscordLinkPrompt } from "@/components/account/discord-link-prompt";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";

/** Shown at the top of profile edit until a Discord account is linked. */
export function UnlinkedDiscordPrompt() {
  const { data } = useGetMyDiscordStatus();
  if (data?.data.status !== DiscordStatus.NOT_LINKED) return null;

  return (
    <DiscordLinkPrompt
      title="Połącz konto z Discordem"
      description="Dostaniesz rolę alumna na serwerze klubu i wejdziesz na kanały swoich grup tematycznych."
    />
  );
}
