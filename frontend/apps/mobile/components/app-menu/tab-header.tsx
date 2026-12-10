import { AppMenu } from "@/components/app-menu/app-menu";
import { Text } from "@/components/ui/text";
import { useMembershipStatus } from "@/lib/membership-status";
import { useThemeColors } from "@/lib/theme";
import { useGetMyProfile } from "@pkka/api";
import { useFocusEffect } from "expo-router";
import { Menu } from "lucide-react-native";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";

export function TabHeader({ title }: { title: string }) {
  const theme = useThemeColors();
  useGetMyProfile();
  useMembershipStatus();
  const [menuOpen, setMenuOpen] = useState(false);
  useFocusEffect(useCallback(() => () => setMenuOpen(false), []));

  return (
    <View className="border-border bg-background flex-row items-center border-b px-3 py-2">
      <Pressable
        role="button"
        aria-label="Menu"
        aria-expanded={menuOpen}
        onPress={() => setMenuOpen(true)}
        className="active:bg-muted size-12 items-center justify-center rounded-full"
      >
        <Menu size={24} color={theme.foreground} />
      </Pressable>
      <Text
        role="heading"
        className="text-foreground flex-1 text-center text-sm font-bold uppercase tracking-widest"
      >
        {title}
      </Text>
      <View className="size-12" />
      {menuOpen ? <AppMenu onClose={() => setMenuOpen(false)} /> : null}
    </View>
  );
}
