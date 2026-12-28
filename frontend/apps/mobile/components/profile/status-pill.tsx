import { ApplicationStatus } from "@pkka/api";
import { statusLabel } from "@pkka/domain";
import { Text } from "@/components/ui/text";
import type { MembershipStatus } from "@/lib/membership-status";
import { useAppColorScheme, useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import { BadgeCheck } from "lucide-react-native";
import { View } from "react-native";

export const MEMBERSHIP_LABELS: Record<MembershipStatus, string> = {
  verified: "Zweryfikowany alumn",
  underReview: statusLabel(ApplicationStatus.UNDER_REVIEW),
  rejected: statusLabel(ApplicationStatus.REJECTED),
  unverified: "Status: Niezweryfikowany",
  unknown: "Status: Nieznany",
};

const UNDER_REVIEW_DARK = {
  pill: "border-primary/30 bg-primary/15",
  dot: "bg-primary",
  text: "text-primary",
};

const STYLES: Record<MembershipStatus, { pill: string; dot: string; text: string }> = {
  verified: { pill: "border-accent bg-accent/10", dot: "bg-accent", text: "text-foreground" },
  underReview: {
    pill: "border-secondary-foreground/30 bg-secondary",
    dot: "bg-secondary-foreground",
    text: "text-secondary-foreground",
  },
  rejected: {
    pill: "border-destructive bg-destructive/10",
    dot: "bg-destructive",
    text: "text-foreground",
  },
  unverified: {
    pill: "border-destructive bg-destructive/10",
    dot: "bg-destructive",
    text: "text-foreground",
  },
  unknown: {
    pill: "border-muted-foreground bg-muted",
    dot: "bg-muted-foreground",
    text: "text-muted-foreground",
  },
};

export function StatusPill({
  status,
  label = MEMBERSHIP_LABELS[status],
}: {
  status: MembershipStatus;
  label?: string;
}) {
  const theme = useThemeColors();
  const dark = useAppColorScheme() === "dark";
  const styles = status === "underReview" && dark ? UNDER_REVIEW_DARK : STYLES[status];

  return (
    <View
      className={cn(
        "flex-row items-center gap-2 self-start rounded-full border px-3 py-1.5",
        styles.pill,
      )}
    >
      {status === "verified" ? (
        <BadgeCheck size={14} color={theme.accent} />
      ) : (
        <View className={cn("size-2 rounded-full", styles.dot)} />
      )}
      <Text className={cn("shrink text-xs font-semibold", styles.text)}>{label}</Text>
    </View>
  );
}

export function AmberPill({ children }: { children: string }) {
  const dark = useAppColorScheme() === "dark";
  const styles = dark ? UNDER_REVIEW_DARK : STYLES.underReview;

  return (
    <View
      className={cn(
        "flex-row items-center gap-2 self-start rounded-full border px-3 py-1.5",
        styles.pill,
      )}
    >
      <View className={cn("size-2 rounded-full", styles.dot)} />
      <Text className={cn("shrink text-xs font-semibold", styles.text)}>{children}</Text>
    </View>
  );
}
