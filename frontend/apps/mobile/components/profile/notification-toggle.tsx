import { SettingRow } from "@/components/profile/setting-row";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Switch } from "@/components/ui/switch";
import { Text } from "@/components/ui/text";
import {
  getNotificationPermissionStatus,
  registerForPushNotifications,
  switchPushNotifications,
  type PushStatus,
} from "@/lib/notifications";
import { useThemeColors } from "@/lib/theme";
import { NOTIFICATION_KINDS, NOTIFICATION_FOOTER } from "@pkka/domain";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Bell, Info } from "lucide-react-native";
import { AppState, Linking, Pressable, ScrollView, useWindowDimensions, View } from "react-native";

const SWITCH_KEY = ["push-switch"];

export function NotificationToggle() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<PushStatus>("off");

  useEffect(() => {
    const sync = async () => {
      if (queryClient.isMutating({ mutationKey: SWITCH_KEY }) > 0) return;

      const current = await getNotificationPermissionStatus();
      setStatus(current);
      if (current === "on") await registerForPushNotifications();
    };

    void sync();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void sync();
    });
    return () => subscription.remove();
  }, [queryClient]);

  const toggle = useMutation({
    mutationKey: SWITCH_KEY,
    mutationFn: switchPushNotifications,
    onSuccess: (next) => setStatus(next),
    onError: (error) => console.warn("Push toggle failed:", error),
  });

  const checked = toggle.isPending ? toggle.variables : status !== "off";

  return (
    <SettingRow
      icon={Bell}
      title="Powiadomienia"
      info={<NotificationInfo />}
      action={
        <Switch
          checked={checked}
          accessibilityLabel="Powiadomienia push"
          onCheckedChange={(next) => {
            if (!toggle.isPending) toggle.mutate(next);
          }}
        />
      }
    >
      {toggle.isError ? (
        <Text className="text-destructive dark:text-foreground text-xs font-semibold">
          {toggle.variables
            ? "Nie udało się włączyć powiadomień. Spróbuj ponownie."
            : "Nie udało się wyłączyć powiadomień. Spróbuj ponownie."}
        </Text>
      ) : null}

      {status === "blocked" ? (
        <Pressable
          className="border-border rounded-md border px-3 py-3"
          onPress={() => void Linking.openSettings()}
        >
          <Text className="text-muted-foreground text-sm leading-5">
            Powiadomienia są wyłączone w ustawieniach systemu. Dotknij, aby je włączyć.
          </Text>
        </Pressable>
      ) : null}
    </SettingRow>
  );
}

function NotificationInfo() {
  const theme = useThemeColors();
  const [visible, setVisible] = useState(false);
  const { height } = useWindowDimensions();

  return (
    <>
      <Pressable
        role="button"
        accessibilityLabel="Co wysyłamy"
        hitSlop={12}
        onPress={() => setVisible(true)}
      >
        <Info size={18} color={theme.mutedForeground} />
      </Pressable>
      <BottomSheet visible={visible} onClose={() => setVisible(false)}>
        <ScrollView style={{ maxHeight: height * 0.7 }}>
          <View className="gap-3">
            <Text variant="h3" className="text-2xl font-bold">
              Co wysyłamy
            </Text>
            {NOTIFICATION_KINDS.map(({ title, description }) => (
              <View key={title}>
                <Text className="text-sm font-bold">{title}</Text>
                <Text className="text-muted-foreground text-sm">{description}</Text>
              </View>
            ))}
            <Text className="text-muted-foreground text-xs">{NOTIFICATION_FOOTER}</Text>
          </View>
        </ScrollView>
      </BottomSheet>
    </>
  );
}
