import { useEffect } from "react";
import { BottomSheetProvider } from "@/components/ui/bottom-sheet-provider";
import "@/global.css";
import { AuthProvider } from "@/lib/auth-context";
import { configureNotificationHandler, useNotificationRouting } from "@/lib/notifications";
import { refreshRolesOnApproval } from "@/lib/refresh-roles-on-approval";
import { NAV_THEME, restoreThemePreference, useAppColorScheme } from "@/lib/theme";
import { createQueryClient } from "@pkka/api";
import { ThemeProvider } from "@react-navigation/native";
import { PortalHost } from "@rn-primitives/portal";
import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AppState } from "react-native";
import { KeyboardProvider } from "react-native-keyboard-controller";
import "react-native-reanimated";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";

export const unstable_settings = { anchor: "(drawer)" };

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
                  <Stack>
                    <Stack.Screen name="(drawer)" options={{ headerShown: false }} />
                    <Stack.Screen name="index" options={{ headerShown: false }} />
                    <Stack.Screen name="events/[slug]" options={{ headerShown: false }} />
                    <Stack.Screen name="application" options={{ headerShown: false }} />
                    <Stack.Screen name="info" options={{ headerShown: false }} />
                    <Stack.Screen name="alumni/profile-edit" options={{ headerShown: false }} />
                    <Stack.Screen name="alumni/[id]" options={{ headerShown: false }} />
                    <Stack.Screen name="topic-groups/index" options={{ headerShown: false }} />
                    <Stack.Screen name="topic-groups/request" options={{ headerShown: false }} />
                    <Stack.Screen name="materials" options={{ headerShown: false }} />
                  </Stack>
                </SafeAreaView>
                <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
                <PortalHost />
              </BottomSheetProvider>
            </AuthProvider>
          </ThemeProvider>
        </QueryClientProvider>
      </SafeAreaProvider>
    </KeyboardProvider>
  );
}
