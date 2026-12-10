import { HeaderButton, ScreenHeader } from "@/components/ui/screen-header";
import { useAuth } from "@/lib/auth-context";
import type { HeaderScroll } from "@/lib/header-scroll";
import { useThemeColors } from "@/lib/theme";
import { DrawerActions } from "@react-navigation/native";
import { useNavigation } from "expo-router";
import { Menu } from "lucide-react-native";
import { View } from "react-native";

function MenuButton() {
  const theme = useThemeColors();
  const navigation = useNavigation();

  return (
    <HeaderButton aria-label="Menu" onPress={() => navigation.dispatch(DrawerActions.openDrawer())}>
      <Menu size={24} color={theme.foreground} />
    </HeaderButton>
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
