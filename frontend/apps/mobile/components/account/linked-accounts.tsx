import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { DiscordIcon } from "@pkka/icons/native";
import {
  ApiError,
  DiscordStatus,
  getGetMyDiscordStatusQueryKey,
  getGetMyProfileQueryKey,
  useGetMyDiscordStatus,
  useUnlinkMyDiscord,
} from "@pkka/api";
import { useQueryClient } from "@tanstack/react-query";
import { Check } from "lucide-react-native";
import { ActivityIndicator, Alert, View } from "react-native";

function unlinkErrorMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 409) {
    return "Discord to Twój jedyny sposób logowania. Ustaw hasło w koncie Keycloak, zanim go odłączysz.";
  }
  return "Nie udało się odłączyć Discorda. Spróbuj ponownie za chwilę.";
}

function discordDescription(status: DiscordStatus | undefined, canUnlink: boolean) {
  switch (status) {
    case DiscordStatus.NOT_LINKED:
      return "Połącz, żeby dostać rolę alumna na serwerze klubu i wejść na kanały grup.";
    case DiscordStatus.NOT_ON_SERVER:
    case DiscordStatus.ON_SERVER:
      return canUnlink
        ? "Konto połączone."
        : "Konto połączone. To Twój jedyny sposób logowania, więc nie można go odłączyć.";
    default:
      return "Nie udało się sprawdzić połączenia. Pociągnij w dół, aby odświeżyć.";
  }
}

function useUnlinkDiscord() {
  const queryClient = useQueryClient();
  const unlink = useUnlinkMyDiscord({
    mutation: {
      onSuccess: () =>
        Promise.all([
          queryClient.invalidateQueries({ queryKey: getGetMyDiscordStatusQueryKey() }),
          queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() }),
        ]),
      onError: (error) => Alert.alert("Nie odłączono Discorda", unlinkErrorMessage(error)),
    },
  });

  const confirm = () =>
    Alert.alert(
      "Odłączyć Discorda?",
      "Stracisz role klubu na serwerze Discord i dostęp do kanałów grup tematycznych. Możesz połączyć konto ponownie w każdej chwili.",
      [
        { text: "Anuluj", style: "cancel" },
        { text: "Odłącz", style: "destructive", onPress: () => unlink.mutate() },
      ],
    );

  return { confirm, isPending: unlink.isPending };
}

export function LinkedAccounts() {
  const theme = useThemeColors();
  const { linkDiscord } = useAuth();
  const { data, isPending } = useGetMyDiscordStatus();
  const unlink = useUnlinkDiscord();
  const status = data?.data.status;
  const canUnlink = data?.data.canUnlink ?? false;
  const linked = status === DiscordStatus.ON_SERVER || status === DiscordStatus.NOT_ON_SERVER;

  return (
    <View className="gap-3">
      <View className="flex-row items-center gap-3">
        <View className="bg-muted dark:bg-background size-9 items-center justify-center rounded-lg">
          <DiscordIcon size={18} color={theme.mutedForeground} />
        </View>
        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-2">
            <Text className="text-foreground text-base font-semibold">Discord</Text>
            {linked ? (
              <View className="flex-row items-center gap-1">
                <Check size={14} color={theme.mutedForeground} />
                <Text className="text-muted-foreground text-xs font-medium">Połączono</Text>
              </View>
            ) : null}
          </View>
          {isPending ? null : (
            <Text className="text-muted-foreground text-sm leading-5">
              {discordDescription(status, canUnlink)}
            </Text>
          )}
        </View>
        {isPending ? <ActivityIndicator /> : null}
      </View>

      {status === DiscordStatus.NOT_LINKED ? (
        <Button onPress={() => void linkDiscord()} className="w-full">
          <DiscordIcon size={18} color={theme.primaryForeground} />
          <Text className="font-semibold">Połącz z Discordem</Text>
        </Button>
      ) : linked && canUnlink ? (
        <Button
          variant="outline"
          className="w-full"
          disabled={unlink.isPending}
          onPress={unlink.confirm}
        >
          <Text className="font-semibold">{unlink.isPending ? "Odłączanie..." : "Odłącz"}</Text>
        </Button>
      ) : null}
    </View>
  );
}
