import { useAuth } from "@/lib/auth-context";
import { useMe } from "@pkka/api";
import { isVerifiedAlumn } from "@pkka/domain";
import { Redirect } from "expo-router";
import { type ReactNode } from "react";

export function useIsAlumni() {
  const { user } = useAuth();
  const { data } = useMe({ query: { enabled: !!user } });
  return !!user && isVerifiedAlumn(data?.data.roles);
}

export function RequireSignedIn({ children }: { children: ReactNode }) {
  const { user, restoring } = useAuth();
  if (restoring) return null;
  if (!user) return <Redirect href="/login" />;
  return <>{children}</>;
}

export function RequireAlumni({ children }: { children: ReactNode }) {
  const { user, restoring } = useAuth();
  const { isPending } = useMe({ query: { enabled: !!user } });
  const isAlumni = useIsAlumni();
  if (restoring || (user && isPending)) return null;
  if (!isAlumni) return <Redirect href="/(drawer)/(tabs)" />;
  return <>{children}</>;
}
