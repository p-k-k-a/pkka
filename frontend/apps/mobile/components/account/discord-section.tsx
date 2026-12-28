import { FormSection } from "@/components/application/form-section";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { DiscordIcon } from "@pkka/icons/native";
import { DiscordStatus, useGetMyDiscordStatus } from "@pkka/api";
import { DISCORD_LINK_DESCRIPTION } from "@pkka/domain";
import { Check } from "lucide-react-native";
import { ActivityIndicator, View } from "react-native";

export function DiscordSection() {
  const theme = useThemeColors();
  const { linkDiscord } = useAuth();
  const { data, isPending } = useGetMyDiscordStatus();
  const status = data?.data.status;
  const linked = status === DiscordStatus.ON_SERVER || status === DiscordStatus.NOT_ON_SERVER;

  return (
    <FormSection
      title="Discord"
      description={status === DiscordStatus.NOT_LINKED ? DISCORD_LINK_DESCRIPTION : undefined}
    >
      {isPending ? (
        <ActivityIndicator />
      ) : linked ? (
        <View className="flex-row items-center gap-2">
          <DiscordIcon size={20} color={theme.foreground} />
          <Text className="text-foreground text-base font-medium">Połączono</Text>
          <Check size={16} color={theme.mutedForeground} />
        </View>
      ) : status === DiscordStatus.NOT_LINKED ? (
        <Button onPress={() => void linkDiscord()} className="w-full">
          <DiscordIcon size={18} color={theme.primaryForeground} />
          <Text>Połącz z Discordem</Text>
        </Button>
      ) : (
        <Text className="text-muted-foreground text-sm leading-5">
          Nie udało się sprawdzić połączenia.
        </Text>
      )}
    </FormSection>
  );
}
