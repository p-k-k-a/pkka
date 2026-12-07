import {
  ApiError,
  NotificationType,
  registerDevice,
  unregisterDevice,
  type NotificationPayload,
} from "@pkka/api";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect } from "react";
import { Platform } from "react-native";

const REGISTERED_TOKEN_KEY = "pushToken";
const PREFERENCE_KEY = "pushNotificationsEnabled";
const ACCESS_TOKEN_KEY = "at";

export type PushRegistration = "registered" | "denied" | "unavailable" | "unsupported" | "off";

const projectId =
  Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId || "";

const NOTIFICATION_TYPES: readonly string[] = Object.values(NotificationType);
const TOPIC_GROUP_TYPES: readonly NotificationType[] = [
  NotificationType.TOPIC_GROUP_CREATED,
  NotificationType.TOPIC_GROUP_REQUEST_REJECTED,
  NotificationType.TOPIC_GROUP_NEW_MEMBERS,
];

const APPLICATION_TYPES: readonly NotificationType[] = [
  NotificationType.APPLICATION_APPROVED,
  NotificationType.APPLICATION_REJECTED,
];

function parseNotificationPayload(data: unknown): NotificationPayload | null {
  if (typeof data !== "object" || data === null) return null;

  const { type, target } = data as Record<string, unknown>;
  if (typeof type !== "string" || typeof target !== "string" || target === "") return null;
  if (!NOTIFICATION_TYPES.includes(type)) return null;

  return { type: type as NotificationType, target };
}

export async function isPushEnabled(): Promise<boolean> {
  return (await SecureStore.getItemAsync(PREFERENCE_KEY)) !== "false";
}

export async function setPushEnabled(enabled: boolean): Promise<void> {
  await SecureStore.setItemAsync(PREFERENCE_KEY, String(enabled));
}

async function ensureChannels(): Promise<void> {
  await Notifications.setNotificationChannelAsync("events", {
    name: "Nowe wydarzenia",
    description: "Gdy klub ogłosi nowe wydarzenie",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync("registrations", {
    name: "Twoje wydarzenia",
    description: "Zmiany, odwołania, wiadomości od organizatora i miejsce z listy rezerwowej",
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync("reminders", {
    name: "Przypomnienia",
    description: "Przed wydarzeniami, na które jesteś zapisany",
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync("surveys", {
    name: "Ankiety",
    description: "Prośba o ocenę wydarzenia po jego zakończeniu",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync("account", {
    name: "Twoje konto",
    description: "Decyzja w sprawie wniosku o weryfikację",
    importance: Notifications.AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync("groups", {
    name: "Grupy tematyczne",
    description: "Decyzje o Twoich wnioskach i nowe osoby w grupach, które koordynujesz",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync("posts", {
    name: "Aktualności",
    description: "Gdy klub opublikuje nowy wpis",
    importance: Notifications.AndroidImportance.DEFAULT,
  });
}

export type PushStatus = "off" | "on" | "blocked";

export async function getNotificationPermissionStatus(): Promise<PushStatus> {
  if (!(await isPushEnabled())) return "off";

  const { granted, canAskAgain } = await Notifications.getPermissionsAsync();
  if (granted) return "on";
  return canAskAgain ? "off" : "blocked";
}

async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;

  return (await Notifications.requestPermissionsAsync()).granted;
}

async function fetchToken(devicePushToken?: Notifications.DevicePushToken): Promise<string | null> {
  if (!projectId) {
    console.warn("No EAS projectId in app.json, push tokens cannot be issued.");
    return null;
  }
  try {
    const { data } = await Notifications.getExpoPushTokenAsync(
      devicePushToken ? { projectId, devicePushToken } : { projectId },
    );
    return data;
  } catch (error) {
    console.warn("Could not obtain an Expo push token:", error);
    return null;
  }
}

async function storeToken(token: string): Promise<void> {
  const previous = await SecureStore.getItemAsync(REGISTERED_TOKEN_KEY);
  if (previous && previous !== token) {
    await unregisterDevice(encodeURIComponent(previous)).catch(() => undefined);
  }
  await registerDevice(encodeURIComponent(token), { platform: "ANDROID" });
  await SecureStore.setItemAsync(REGISTERED_TOKEN_KEY, token);
}

export async function registerForPushNotifications(): Promise<PushRegistration> {
  if (Platform.OS !== "android") return "unsupported";
  if (!(await isPushEnabled())) return "off";

  await ensureChannels();
  if (!(await ensurePermission())) return "denied";

  const token = await fetchToken();
  if (!token) return "unavailable";

  await storeToken(token);
  return "registered";
}

export async function unregisterFromPushNotifications(): Promise<void> {
  const token = await SecureStore.getItemAsync(REGISTERED_TOKEN_KEY);
  if (!token) return;

  try {
    await unregisterDevice(encodeURIComponent(token));
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  await SecureStore.deleteItemAsync(REGISTERED_TOKEN_KEY);
}

export async function switchPushNotifications(enabled: boolean): Promise<PushStatus> {
  if (!enabled) {
    await unregisterFromPushNotifications();
    await setPushEnabled(false);
    return "off";
  }

  await setPushEnabled(true);
  try {
    if ((await registerForPushNotifications()) === "registered") return "on";
  } catch (error) {
    // Left on, the next status check would flip the switch back by itself
    await setPushEnabled(false);
    throw error;
  }

  const blocked = (await getNotificationPermissionStatus()) === "blocked";
  if (!blocked) await setPushEnabled(false);
  return blocked ? "blocked" : "off";
}

export function watchForTokenRotation(): Notifications.EventSubscription {
  return Notifications.addPushTokenListener((devicePushToken) => {
    void (async () => {
      if (!(await isPushEnabled())) return;
      const token = await fetchToken(devicePushToken);
      if (!token) return;

      // A rotation can land after sign-out
      if (!(await SecureStore.getItemAsync(ACCESS_TOKEN_KEY))) return;
      await storeToken(token);
    })().catch((error) => console.warn("Push token refresh failed:", error));
  });
}

export function configureNotificationHandler(): void {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export function useNotificationRouting() {
  const response = Notifications.useLastNotificationResponse();

  useEffect(() => {
    const payload = parseNotificationPayload(response?.notification.request.content.data);
    if (!payload) return;

    if (APPLICATION_TYPES.includes(payload.type)) {
      router.push("/login");
    } else if (payload.type === NotificationType.SURVEY_OPENED) {
      // The app has no survey screen yet; until it does, the push opens the home screen.
      router.navigate("/(tabs)");
    } else if (TOPIC_GROUP_TYPES.includes(payload.type)) {
      router.navigate({ pathname: "/alumni", params: { section: "groups" } });
    } else if (payload.type === NotificationType.POST_PUBLISHED) {
      router.push({ pathname: "/blog/[slug]", params: { slug: payload.target } });
    } else {
      router.push({ pathname: "/events/[slug]", params: { slug: payload.target } });
    }
    Notifications.clearLastNotificationResponse();
  }, [response]);
}
