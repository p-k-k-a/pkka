import { Pressable } from "react-native";
import { Text } from "@/components/ui/text";
import { ACCOUNT_CONSOLE_URL } from "@/lib/auth-config";
import { useThemeColors } from "@/lib/theme";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink } from "lucide-react-native";

export function ManageAccount() {
  const colors = useThemeColors();

  return (
    <Pressable
      role="link"
      className="min-h-12 flex-row items-center gap-3 active:opacity-70"
      onPress={() => WebBrowser.openBrowserAsync(ACCOUNT_CONSOLE_URL)}
    >
      <ExternalLink size={16} color={colors.mutedForeground} />
      <Text className="text-foreground flex-1 text-sm font-semibold">Zarządzaj kontem</Text>
    </Pressable>
  );
}
