import { TabHeader } from "@/components/app-menu/tab-header";
import { AlumniProfileView } from "@/components/alumni/alumni-profile-view";
import { ProfileSectionCard } from "@/components/alumni/profile-section-card";
import { ManageAccount } from "@/components/profile/manage-account";
import { DeleteAccount } from "@/components/profile/delete-account";
import { SettingsSection } from "@/components/profile/settings-section";
import { StatusPill } from "@/components/profile/status-pill";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { DiscordIcon } from "@pkka/icons/native";
import { Text } from "@/components/ui/text";
import { useAuth } from "@/lib/auth-context";
import {
  ApplicationStatus,
  DiscordStatus,
  ProfileResponse,
  useGetMine,
  useMe,
  useGetMyDiscordStatus,
  useGetMyProfile,
} from "@pkka/api";
import { APPLICATION_MEMBERSHIP, isMissingApplication } from "@/lib/membership-status";
import { useThemeColors } from "@/lib/theme";
import { router } from "expo-router";
import { ClipboardList, LogOut, RotateCcw } from "lucide-react-native";
import { useCallback, useState } from "react";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";

type StatusConfig = {
  heading: string;
  description: string;
};

const STATUS_CONFIG: Record<ApplicationStatus, StatusConfig> = {
  UNDER_REVIEW: {
    heading: "Wniosek złożony",
    description:
      "Twój wniosek o członkostwo jest rozpatrywany. Powiadomimy Cię, gdy zostanie rozpatrzony.",
  },
  APPROVED: {
    heading: "Witaj w Klubie!",
    description: "Twoje członkostwo zostało zatwierdzone. Masz pełny dostęp do społeczności.",
  },
  REJECTED: {
    heading: "Wniosek odrzucony",
    description: "Twój wniosek nie został zaakceptowany.",
  },
};

// Hidden once Discord is linked: linking again would not verify anyone new.
function DiscordVerifyButton() {
  const colors = useThemeColors();
  const { linkDiscord } = useAuth();
  const { data } = useGetMyDiscordStatus();

  if (data?.data.status !== DiscordStatus.NOT_LINKED) return null;

  return (
    <Button size="lg" variant="outline" className="w-full" onPress={() => void linkDiscord()}>
      <DiscordIcon size={18} color={colors.foreground} />
      <Text>Zweryfikuj przez Discord</Text>
    </Button>
  );
}

function NoApplicationView() {
  const colors = useThemeColors();
  return (
    <View className="gap-5">
      <StatusPill status="unverified" />

      <View className="gap-2">
        <Text className="font-heading text-foreground text-[28px] font-semibold leading-tight tracking-tight">
          Potwierdź status absolwenta
        </Text>
        <Text className="text-muted-foreground text-sm leading-6">
          Zweryfikuj konto, aby odblokować pełny dostęp do społeczności i wydarzeń.
        </Text>
      </View>

      <View className="gap-3 mt-2">
        <DiscordVerifyButton />

        <Button size="lg" className="w-full" onPress={() => router.push("/application")}>
          <ClipboardList size={18} color={colors.primaryForeground} />
          <Text>Złóż wniosek ręcznie</Text>
        </Button>
      </View>
    </View>
  );
}

function StatusUnavailableView({ onRetry }: { onRetry: () => void }) {
  const colors = useThemeColors();
  return (
    <View className="gap-5">
      <StatusPill status="unknown" />

      <View className="gap-2">
        <Text className="font-heading text-foreground text-[28px] font-semibold leading-tight tracking-tight">
          Nie udało się wczytać statusu
        </Text>
        <Text className="text-muted-foreground text-sm leading-6">
          Sprawdź połączenie z internetem.
        </Text>
      </View>

      <View className="gap-3 mt-2">
        <Button size="lg" className="w-full" onPress={onRetry}>
          <RotateCcw size={18} color={colors.primaryForeground} />
          <Text>Spróbuj ponownie</Text>
        </Button>
      </View>
    </View>
  );
}

function ApplicationStatusView({
  status,
  rejectionReason,
}: {
  status: ApplicationStatus;
  rejectionReason?: string | null;
}) {
  const colors = useThemeColors();
  const cfg = STATUS_CONFIG[status];

  return (
    <View className="gap-5">
      <StatusPill status={APPLICATION_MEMBERSHIP[status]} />

      <View className="gap-2">
        <Text className="font-heading text-foreground text-[28px] font-semibold leading-tight tracking-tight">
          {cfg.heading}
        </Text>
        <Text className="text-muted-foreground text-sm leading-6">{cfg.description}</Text>
        {status === ApplicationStatus.REJECTED && rejectionReason ? (
          <Text className="text-muted-foreground text-sm leading-6 italic">
            Powód: {rejectionReason}
          </Text>
        ) : null}
      </View>

      {status === ApplicationStatus.REJECTED ? (
        <View className="gap-3 mt-2">
          <Button size="lg" className="w-full" onPress={() => router.push("/application")}>
            <ClipboardList size={18} color={colors.primaryForeground} />
            <Text>Złóż wniosek ponownie</Text>
          </Button>
          <DiscordVerifyButton />
        </View>
      ) : null}
    </View>
  );
}

function AlumniProfileSection({
  profile,
  isPending,
  isError,
}: {
  profile: ProfileResponse | undefined;
  isPending: boolean;
  isError: boolean;
}) {
  if (isPending) return <ActivityIndicator />;
  if (isError || !profile) {
    return (
      <Text className="text-muted-foreground text-sm leading-6">
        Nie udało się wczytać profilu. Pociągnij w dół, aby odświeżyć.
      </Text>
    );
  }
  return <AlumniProfileView profile={profile} onEdit={() => router.push("/alumni/profile-edit")} />;
}

export function UserPanel() {
  const { logout } = useAuth();
  const { data: me } = useMe();
  const colors = useThemeColors();
  const { data, isLoading, isError, error, refetch } = useGetMine();
  const [refreshing, setRefreshing] = useState(false);

  // GET /api/applications/me answers 404 when the user simply hasn't applied yet; every
  // other failure is a load error and must not be dressed up as "not verified".
  const loadFailed = isError && !isMissingApplication(error);

  const application = data?.data;
  const isApproved = application?.status === ApplicationStatus.APPROVED;

  const {
    data: profileData,
    // isLoading, not isPending: a disabled query stays "pending" forever.
    isLoading: profilePending,
    isError: profileError,
    refetch: refetchProfile,
  } = useGetMyProfile({ query: { enabled: isApproved } });

  const { refetch: refetchDiscord } = useGetMyDiscordStatus();

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.all([refetch(), refetchProfile(), refetchDiscord()]);
    setRefreshing(false);
  }, [refetch, refetchProfile, refetchDiscord]);

  return (
    <View className="bg-background flex-1">
      <TabHeader title="Profil" />
      <ScrollView
        style={{ flex: 1 }}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View className="gap-8 px-5 pt-6">
          {isLoading && !refreshing ? (
            <ActivityIndicator />
          ) : loadFailed ? (
            <StatusUnavailableView onRetry={() => void refetch()} />
          ) : !application ? (
            <NoApplicationView />
          ) : isApproved ? (
            <AlumniProfileSection
              profile={profileData?.data}
              isPending={profilePending && !refreshing}
              isError={profileError}
            />
          ) : (
            <ApplicationStatusView
              status={application.status}
              rejectionReason={application.rejectionReason}
            />
          )}

          <SettingsSection />

          <ProfileSectionCard title="Konto">
            <ManageAccount />
            <Separator />
            <DeleteAccount accountEmail={me?.data.email ?? profileData?.data.email} />
          </ProfileSectionCard>

          <Separator />

          <Button size="lg" variant="outline" className="w-full" onPress={logout}>
            <LogOut size={18} color={colors.destructive} />
            <Text>Wyloguj się</Text>
          </Button>
        </View>
      </ScrollView>
    </View>
  );
}
