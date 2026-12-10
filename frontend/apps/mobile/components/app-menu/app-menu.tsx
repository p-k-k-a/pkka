import { Text } from "@/components/ui/text";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/lib/auth-context";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useGetMyProfile, useMe } from "@pkka/api";
import { isVerifiedAlumn } from "@pkka/domain";
import { router, usePathname, type Href } from "expo-router";
import {
  BadgeCheck,
  ChevronRight,
  Info,
  Library,
  LogOut,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { useEffect } from "react";
import { Modal, Platform, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

const MAX_WIDTH = 320;
const WIDTH_RATIO = 0.8;
const OPEN_DURATION = 260;
const CLOSE_DURATION = 180;

const BUTTON_NAVIGATION_MIN_INSET = 40;

const PROFILE_HREF = "/login";

const statusLabel = (verified: boolean) =>
  verified ? "Zweryfikowany alumn" : "Konto niezweryfikowane";

function StatusPill({ verified }: { verified: boolean }) {
  const theme = useThemeColors();

  return (
    <View
      className={cn(
        "flex-row items-center gap-2 self-start rounded-full border px-3 py-1",
        verified ? "border-accent bg-accent/10" : "border-destructive bg-destructive/10",
      )}
    >
      {verified ? (
        <BadgeCheck size={14} color={theme.accent} />
      ) : (
        <View className="bg-destructive size-2 rounded-full" />
      )}
      <Text className="text-foreground text-xs font-semibold">{statusLabel(verified)}</Text>
    </View>
  );
}

type MenuRowProps = {
  icon: LucideIcon;
  label: string;
  iconColor?: string;
  active?: boolean;
  role?: "link" | "button";
  onPress: () => void;
};

function MenuRow({
  icon: Icon,
  label,
  iconColor,
  active = false,
  role = "link",
  onPress,
}: MenuRowProps) {
  const theme = useThemeColors();

  return (
    <Pressable
      role={role}
      aria-selected={active}
      onPress={onPress}
      className={cn(
        "active:bg-primary/15 min-h-12 flex-row items-center gap-4 rounded-lg px-3 py-3",
        active && "bg-primary/15",
      )}
    >
      <Icon size={20} color={iconColor ?? (active ? theme.foreground : theme.mutedForeground)} />
      <Text className="font-heading text-foreground flex-1 text-lg font-medium">{label}</Text>
    </Pressable>
  );
}

type MenuItem = { href: Href & string; label: string; icon: LucideIcon };

export function AppMenu({ onClose }: { onClose: () => void }) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const { width: windowWidth } = useWindowDimensions();
  const width = Math.min(windowWidth * WIDTH_RATIO, MAX_WIDTH);
  const hasNavigationButtons =
    Platform.OS === "android" && insets.bottom >= BUTTON_NAVIGATION_MIN_INSET;
  const { user, logout } = useAuth();
  const { data } = useMe({ query: { enabled: !!user } });
  const me = data?.data;
  const verified = isVerifiedAlumn(me?.roles);
  const { data: profileData } = useGetMyProfile({ query: { enabled: !!user } });
  const profile = profileData?.data;
  const name =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || profile?.email || "";

  const progress = useSharedValue(0);
  const backdropStyle = useAnimatedStyle(() => ({ opacity: progress.value }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(progress.value, [0, 1], [-width, 0]) }],
  }));

  useEffect(() => {
    progress.value = withTiming(1, {
      duration: OPEN_DURATION,
      easing: Easing.out(Easing.cubic),
    });
  }, [progress]);

  const close = (afterClose?: () => void) => {
    const finish = () => {
      onClose();
      afterClose?.();
    };
    progress.value = withTiming(
      0,
      { duration: CLOSE_DURATION, easing: Easing.out(Easing.cubic) },
      (finished) => {
        if (finished) scheduleOnRN(finish);
      },
    );
  };

  const items: MenuItem[] = [
    { href: "/materials", label: "Materiały", icon: Library },
    ...(me && !verified
      ? [{ href: "/application", label: "Zweryfikuj się", icon: ShieldCheck } as const]
      : []),
    { href: "/info", label: "O aplikacji", icon: Info },
  ];

  return (
    <Modal
      visible
      transparent
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => close()}
    >
      <Animated.View style={[{ position: "absolute", inset: 0 }, backdropStyle]}>
        <Pressable
          role="button"
          aria-label="Zamknij menu"
          onPress={() => close()}
          className="flex-1 bg-black/50"
        />
      </Animated.View>
      <Animated.View
        style={[{ width, paddingTop: insets.top, paddingBottom: insets.bottom }, panelStyle]}
        className="bg-background h-full"
      >
        {me && profile ? (
          <Pressable
            role="link"
            aria-label={`Profil, ${name}, ${statusLabel(verified)}`}
            onPress={() => close(() => router.navigate(PROFILE_HREF))}
            className="border-border gap-3 border-b px-5 py-6 active:opacity-70"
          >
            <UserAvatar imageUrl={profile.avatarUrl} name={name} className="border-0" />
            <View className="flex-row items-center gap-1">
              <Text className="font-heading text-foreground shrink text-[23px] font-semibold leading-tight">
                {name}
              </Text>
              <ChevronRight size={20} color={theme.mutedForeground} />
            </View>
            <StatusPill verified={verified} />
          </Pressable>
        ) : null}

        <ScrollView className="flex-1" contentContainerClassName="gap-1 p-3" bounces={false}>
          {items.map(({ href, label, icon }) => (
            <MenuRow
              key={href}
              icon={icon}
              label={label}
              active={pathname === href}
              onPress={() => close(() => router.push(href))}
            />
          ))}
        </ScrollView>

        <View className="border-border border-t p-3">
          <MenuRow
            role="button"
            icon={LogOut}
            iconColor={theme.destructive}
            label="Wyloguj się"
            onPress={() => close(() => void logout())}
          />
        </View>

        <Pressable
          role="button"
          aria-label="Zamknij menu"
          onPress={() => close()}
          hitSlop={8}
          style={{ top: insets.top + 12 }}
          className="active:bg-muted absolute right-3 size-10 items-center justify-center rounded-full"
        >
          <X size={22} color={theme.foreground} />
        </Pressable>
      </Animated.View>
      {hasNavigationButtons ? (
        <View
          style={{ height: insets.bottom }}
          className="bg-background absolute inset-x-0 bottom-0"
        />
      ) : null}
    </Modal>
  );
}
