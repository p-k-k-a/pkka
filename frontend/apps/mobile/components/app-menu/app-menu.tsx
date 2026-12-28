import { CountBadge } from "@/components/ui/count-badge";
import { MEMBERSHIP_LABELS, StatusPill } from "@/components/profile/status-pill";
import { Text } from "@/components/ui/text";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useAuth } from "@/lib/auth-context";
import { useContacts } from "@/lib/contacts";
import { useMembershipStatus } from "@/lib/membership-status";
import { useWaitingSurveyCount } from "@/lib/surveys";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { useGetMyProfile, useMe } from "@pkka/api";
import { alumnName, isVerifiedAlumn, pluralPl } from "@pkka/domain";
import { router, type Href } from "expo-router";
import {
  ChevronRight,
  ClipboardList,
  Info,
  Library,
  Lock,
  LogOut,
  MessagesSquare,
  ShieldCheck,
  Users,
  X,
  type LucideIcon,
} from "lucide-react-native";
import { Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const PROFILE_HREF = "/login" as const;

type MenuRowProps = {
  icon: LucideIcon;
  label: string;
  iconColor?: string;
  count?: number;
  role?: "link" | "button";
  locked?: boolean;
  onPress: () => void;
};

function MenuRow({
  icon: Icon,
  label,
  iconColor,
  count = 0,
  role = "link",
  locked,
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
      <View className={locked ? "opacity-50" : undefined}>
        <Icon size={20} color={iconColor ?? theme.mutedForeground} />
        <CountBadge
          count={count}
          className="border-background absolute -right-3 -top-2.5 border-2"
        />
      </View>
      <Text
        className={cn(
          "font-heading flex-1 text-lg font-medium",
          locked ? "text-muted-foreground opacity-70" : "text-foreground",
        )}
      >
        {label}
      </Text>
      {locked ? <Lock size={16} color={theme.mutedForeground} /> : null}
    </Pressable>
  );
}

function ContactsLink({ count, onPress }: { count?: number; onPress: () => void }) {
  return (
    <Pressable
      role="link"
      aria-label={count === undefined ? "Moje kontakty" : `Moje kontakty: ${count}`}
      onPress={onPress}
      className="px-5 pb-4 pt-2 active:opacity-70"
    >
      <Text className="text-muted-foreground text-base">
        {count === undefined ? (
          "Kontakty"
        ) : (
          <>
            <Text className="text-foreground text-base font-bold">{count}</Text>{" "}
            {pluralPl(count, "kontakt", "kontakty", "kontaktów")}
          </>
        )}
      </Text>
    </Pressable>
  );
}

type MenuItem = {
  href: Href & string;
  label: string;
  icon: LucideIcon;
  count?: number;
  locked?: boolean;
};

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
  const name = profile ? alumnName(profile, profile.email ?? "") : "";

  const waitingSurveys = useWaitingSurveyCount();
  const { contacts } = useContacts();

  const open = (href: Href) => {
    onClose();
    router.navigate(href);
  };

  const verifyHref: MenuItem["href"] = membership === "underReview" ? PROFILE_HREF : "/application";

  const items: MenuItem[] = [
    ...(verified
      ? [{ href: "/topic-groups", label: "Grupy tematyczne", icon: MessagesSquare } as const]
      : me
        ? ([
            { href: "/alumni", label: "Alumni", icon: Users, locked: true },
            {
              href: "/topic-groups",
              label: "Grupy tematyczne",
              icon: MessagesSquare,
              locked: true,
            },
          ] as const)
        : []),
    { href: "/materials", label: "Materiały", icon: Library },
    { href: "/surveys", label: "Ankiety", icon: ClipboardList, count: waitingSurveys },
    ...(me && !verified ? [{ href: verifyHref, label: "Zweryfikuj się", icon: ShieldCheck }] : []),
    { href: "/info", label: "O aplikacji", icon: Info },
  ];

  return (
    <View className="bg-background flex-1" style={{ paddingTop: insets.top }}>
      {me && profile ? (
        <View className="border-border border-b">
          <Pressable
            role="link"
            aria-label={["Profil", name, membership && MEMBERSHIP_LABELS[membership]]
              .filter(Boolean)
              .join(", ")}
            onPress={() => open(PROFILE_HREF)}
            className={cn("gap-3 px-5 pt-6 active:opacity-70", !verified && "pb-6")}
          >
            <UserAvatar imageUrl={profile.avatarUrl} name={name} />
            <View className="flex-row items-center gap-1">
              <Text className="font-heading text-foreground shrink text-[23px] font-semibold leading-tight">
                {name}
              </Text>
              <ChevronRight size={20} color={theme.mutedForeground} />
            </View>
            {membership ? <StatusPill status={membership} /> : null}
          </Pressable>
          {verified ? (
            <ContactsLink
              count={contacts?.length}
              onPress={() => open({ pathname: "/alumni", params: { scope: "contacts" } })}
            />
          ) : null}
        </View>
      ) : null}

      <ScrollView className="flex-1" contentContainerClassName="gap-1 p-3" bounces={false}>
        {items.map(({ href, label, icon, count, locked }) => (
          <MenuRow
            key={href}
            icon={icon}
            label={label}
            count={count}
            locked={locked}
            onPress={() => open(locked ? verifyHref : href)}
          />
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
