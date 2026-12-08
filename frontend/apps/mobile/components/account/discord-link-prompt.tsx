import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { DiscordIcon } from "@pkka/icons/native";
import { View } from "react-native";

type DiscordLinkPromptProps = {
  title: string;
  description?: string;
};

/** Asks a user with no Discord on their account to link one, without signing them out. */
export function DiscordLinkPrompt({ title, description }: DiscordLinkPromptProps) {
  const theme = useThemeColors();
  const { linkDiscord } = useAuth();

  return (
    <View className="bg-muted dark:bg-input gap-3 rounded-2xl p-5">
      <View className="gap-1">
        <Text className="text-foreground text-base font-semibold">{title}</Text>
        {description ? (
          <Text className="text-muted-foreground text-sm leading-relaxed">{description}</Text>
        ) : null}
      </View>
      <Button onPress={() => void linkDiscord()} className="w-full">
        <DiscordIcon size={18} color={theme.primaryForeground} />
        <Text className="font-semibold">Połącz z Discordem</Text>
      </Button>
    </View>
  );
}
