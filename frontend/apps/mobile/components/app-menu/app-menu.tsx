import { CountBadge } from "@/components/ui/count-badge";
import { MEMBERSHIP_LABELS, StatusPill } from "@/components/profile/status-pill";
import { Text } from "@/components/ui/text";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/lib/auth-context";
import { useMembershipStatus } from "@/lib/membership-status";
import { useWaitingSurveyCount } from "@/lib/surveys";
import { useThemeColors } from "@/lib/theme";
import { useGetMyProfile, useMe } from "@pkka/api";
import { isVerifiedAlumn } from "@pkka/domain";
import { router, type Href } from "expo-router";
import {
  ChevronRight,
  ClipboardList,
  Info,
  Library,
  LogOut,
  MessagesSquare,
  ShieldCheck,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PROFILE_HREF = "/login";

type MenuRowProps = {
  icon: LucideIcon;
  label: string;
  iconColor?: string;
  count?: number;
  role?: "link" | "button";
  onPress: () => void;
};

function MenuRow({
  icon: Icon,
  label,
  iconColor,
  count = 0,
  role = "link",
  onPress,
}: MenuRowProps) {
  const theme = useThemeColors();

  return (
    <Pressable
      role={role}
      aria-label={count > 0 ? `${label}, do wypełnienia: ${count}` : label}
      onPress={onPress}
      className="active:bg-muted min-h-12 flex-row items-center gap-4 rounded-lg px-3 py-3"
    >
      <View>
        <Icon size={20} color={iconColor ?? theme.mutedForeground} />
        <CountBadge
          count={count}
          className="border-background absolute -right-3 -top-2.5 border-2"
        />
      </View>
      <Text className="font-heading text-foreground flex-1 text-lg font-medium">{label}</Text>
    </Pressable>
  );
}

type MenuItem = { href: Href & string; label: string; icon: LucideIcon; count?: number };

export function AppMenu({ onClose }: { onClose: () => void }) {
  const theme = useThemeColors();
  const insets = useSafeAreaInsets();
  const { user, logout } = useAuth();
  const { data } = useMe({ query: { enabled: !!user } });
  const me = data?.data;
  const verified = isVerifiedAlumn(me?.roles);
  const membership = useMembershipStatus();
  const { data: profileData } = useGetMyProfile({ query: { enabled: !!user } });
  const profile = profileData?.data;
  const name =
    [profile?.firstName, profile?.lastName].filter(Boolean).join(" ") || profile?.email || "";

  const waitingSurveys = useWaitingSurveyCount();

  const open = (href: Href) => {
    onClose();
    router.navigate(href);
  };

  const items: MenuItem[] = [
    ...(verified
      ? [{ href: "/topic-groups", label: "Grupy tematyczne", icon: MessagesSquare } as const]
      : []),
    { href: "/materials", label: "Materiały", icon: Library },
    { href: "/surveys", label: "Ankiety", icon: ClipboardList, count: waitingSurveys },
    ...(me && !verified
      ? [{ href: "/application", label: "Zweryfikuj się", icon: ShieldCheck } as const]
      : []),
    { href: "/info", label: "O aplikacji", icon: Info },
  ];

  return (
    <View className="bg-background flex-1" style={{ paddingTop: insets.top }}>
      {me && profile ? (
        <Pressable
          role="link"
          aria-label={["Profil", name, membership && MEMBERSHIP_LABELS[membership]]
            .filter(Boolean)
            .join(", ")}
          onPress={() => open(PROFILE_HREF)}
          className="border-border gap-3 border-b px-5 py-6 active:opacity-70"
        >
          <UserAvatar imageUrl={profile.avatarUrl} name={name} className="border-0" />
          <View className="flex-row items-center gap-1">
            <Text className="font-heading text-foreground shrink text-[23px] font-semibold leading-tight">
              {name}
            </Text>
            <ChevronRight size={20} color={theme.mutedForeground} />
          </View>
          {membership ? <StatusPill status={membership} /> : null}
        </Pressable>
      ) : null}

      <ScrollView className="flex-1" contentContainerClassName="gap-1 p-3" bounces={false}>
        {items.map(({ href, label, icon, count }) => (
          <MenuRow key={href} icon={icon} label={label} count={count} onPress={() => open(href)} />
        ))}
      </ScrollView>

      <View className="border-border border-t p-3">
        <MenuRow
          role="button"
          icon={LogOut}
          iconColor={theme.destructive}
          label="Wyloguj się"
          onPress={() => {
            onClose();
            void logout();
          }}
        />
      </View>

      <Pressable
        role="button"
        aria-label="Zamknij menu"
        onPress={onClose}
        hitSlop={8}
        style={{ top: insets.top + 12 }}
        className="active:bg-muted absolute right-3 size-10 items-center justify-center rounded-full"
      >
        <X size={22} color={theme.foreground} />
      </Pressable>
    </View>
  );
}
