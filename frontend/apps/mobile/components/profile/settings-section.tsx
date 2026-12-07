import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import { NotificationToggle } from "@/components/profile/notification-toggle";
import { SettingRow } from "@/components/profile/setting-row";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import {
  setThemePreference,
  useThemeColors,
  useThemePreference,
  type ThemePreference,
} from "@/lib/theme";
import { router } from "expo-router";
import { ChevronRight, Info, Moon, Smartphone, Sun } from "lucide-react-native";
import { Pressable, View } from "react-native";

const THEME_OPTIONS: SegmentedOption<ThemePreference>[] = [
  { value: "light", label: "Jasny", icon: Sun },
  { value: "dark", label: "Ciemny", icon: Moon },
  { value: "system", label: "System", icon: Smartphone },
];

function ThemeSwitch() {
  const preference = useThemePreference();

  return (
    <SegmentedControl
      options={THEME_OPTIONS}
      value={preference}
      onChange={(value) => void setThemePreference(value)}
    />
  );
}

function AboutAppRow() {
  const theme = useThemeColors();
  return (
    <Pressable role="link" onPress={() => router.push("/info")} className="active:opacity-70">
      <SettingRow
        icon={Info}
        title="O aplikacji"
        description="Co możesz robić w aplikacji"
        action={<ChevronRight size={18} color={theme.mutedForeground} />}
      />
    </Pressable>
  );
}

export function SettingsSection() {
  return (
    <ProfileSectionCard title="Ustawienia">
      <View className="gap-4">
        <View className="gap-3">
          <SettingRow icon={Moon} title="Wygląd" />
          <ThemeSwitch />
        </View>
        <Separator />
        <NotificationToggle />
        <Separator />
        <AboutAppRow />
      </View>
    </ProfileSectionCard>
  );
}
