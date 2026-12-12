import { useEffect } from "react";
import { BottomSheetProvider } from "@/components/ui/bottom-sheet-provider";
import { ScreenState } from "@/components/ui/screen-state";
import "@/global.css";
import { AuthProvider } from "@/lib/auth-context";
import { configureNotificationHandler, useNotificationRouting } from "@/lib/notifications";
import { refreshRolesOnApproval } from "@/lib/refresh-roles-on-approval";
import { NAV_THEME, restoreThemePreference, useAppColorScheme } from "@/lib/theme";
import { ToastHost } from "@/lib/toast";
import { createQueryClient } from "@pkka/api";
import { ThemeProvider } from "@react-navigation/native";
import { PortalHost } from "@rn-primitives/portal";
import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { Stack, type ErrorBoundaryProps } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState, View } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import "react-native-reanimated";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export const unstable_settings = { anchor: "(drawer)" };

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return (
    <View className="bg-background flex-1">
      <ScreenState kind="crash" onRetry={() => void retry()} />
    </View>
  );
}

const queryClient = createQueryClient();
refreshRolesOnApproval(queryClient);
configureNotificationHandler();

focusManager.setEventListener((handleFocus) => {
  const subscription = AppState.addEventListener("change", (state) =>
    handleFocus(state === "active"),
  );
  return () => subscription.remove();
});

export default function RootLayout() {
  const colorScheme = useAppColorScheme();
  useNotificationRouting();
  useEffect(() => {
    void restoreThemePreference();
  }, []);

  return (
    <KeyboardProvider>
      <SafeAreaProvider>
        <QueryClientProvider client={queryClient}>
          <ThemeProvider value={NAV_THEME[colorScheme]}>
            <AuthProvider>
              <BottomSheetProvider>
                <SafeAreaView edges={["bottom", "left", "right"]} className="flex-1 bg-background">
                  <Stack screenOptions={{ headerShown: false }}>
                    <Stack.Screen name="surveys/[id]" dangerouslySingular />
                  </Stack>
                </SafeAreaView>
                <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
                <PortalHost />
                <ToastHost />
              </BottomSheetProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </KeyboardProvider>
  );
}
