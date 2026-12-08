import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { DiscordIcon } from "@pkka/icons/native";

/** Shown in profile edit until a Discord account is linked. */
export function UnlinkedDiscordButton() {
  const theme = useThemeColors();
  const { linkDiscord } = useAuth();
  const { data } = useGetMyDiscordStatus();
  if (data?.data.status !== DiscordStatus.NOT_LINKED) return null;

  return (
    <Button onPress={() => void linkDiscord()} className="w-full">
      <DiscordIcon size={18} color={theme.primaryForeground} />
      <Text className="font-semibold">Połącz z Discordem</Text>
    </Button>
  );
}
