import { ScreenHeader } from "@/components/ui/screen-header";
import { useAuth } from "@/lib/auth-context";
import type { HeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { DrawerActions } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { Menu } from "lucide-react-native";
import { Pressable, View } from "react-native";

function MenuButton() {
  const theme = useThemeColors();
  const navigation = useNavigation();

  return (
    <Pressable
      role="button"
      aria-label="Menu"
      onPress={() => navigation.dispatch(DrawerActions.openDrawer())}
      className="active:bg-foreground/10 size-12 items-center justify-center rounded-full"
    >
      <Menu size={24} color={theme.foreground} />
    </Pressable>
  );
}

export function TabHeader({ title, scroll }: { title: string; scroll?: HeaderScroll }) {
  const { user } = useAuth();

  return (
    <ScreenHeader
      title={title}
      scroll={scroll}
      leading={user ? <MenuButton /> : <View className="size-12" />}
    />
  );
}
