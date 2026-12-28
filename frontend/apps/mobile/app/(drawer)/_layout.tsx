import { AppMenu } from "@/components/app-menu/app-menu";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { Drawer } from "expo-router/drawer";

export default function DrawerLayout() {
  const { user } = useAuth();
  const theme = useThemeColors();

  return (
    <Drawer
      drawerContent={({ navigation }) =>
        user ? <AppMenu onClose={navigation.closeDrawer} /> : null
      }
      screenOptions={{
        headerShown: false,
        drawerType: "front",
        drawerStyle: { width: "80%", maxWidth: 320, backgroundColor: theme.background },
        overlayAccessibilityLabel: "Zamknij menu",
        swipeEnabled: !!user,
        // Wider than the system's back gesture area, so a swipe can still open the menu.
        swipeEdgeWidth: 80,
      }}
    />
  );
}
