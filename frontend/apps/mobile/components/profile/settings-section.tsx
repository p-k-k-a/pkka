import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import { NotificationToggle } from "@/components/profile/notification-toggle";
import { SettingRow } from "@/components/profile/setting-row";
import { SegmentedControl, type SegmentedOption } from "@/components/ui/segmented-control";
import { Separator } from "@/components/ui/separator";
import { setThemePreference, useThemePreference, type ThemePreference } from "@/lib/theme";
import { Moon, Smartphone, Sun } from "lucide-react-native";
import { View } from "react-native";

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
      </View>
    </ProfileSectionCard>
  );
}
