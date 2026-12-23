"use client";

import { type AlumniProfileResponse, useGetAlumniProfile } from "@pkka/api";
import { ScreenState } from "@/components/content/screen-state";
import { ProfileView } from "@/components/profile/profile-view";
import { Skeleton } from "@/components/ui/skeleton";

const ALUMNI_PATH = "/dashboard/alumni";

export function AlumniProfileContent({ id }: { id: string }) {
  const { data, isPending, error, isFetching, refetch } = useGetAlumniProfile(id);
  return (
    <AlumniProfileState
      profile={data?.status === 200 ? data.data : undefined}
      isPending={isPending}
      isFetching={isFetching}
      error={error}
      refetch={refetch}
    />
  );
}

type AlumniProfileStateProps = {
  profile: AlumniProfileResponse | undefined;
  isPending: boolean;
  isFetching: boolean;
  error: unknown;
  refetch: () => unknown;
  backHref?: string;
};

export function AlumniProfileState({
  profile,
  isPending,
  isFetching,
  error,
  refetch,
  backHref = ALUMNI_PATH,
}: AlumniProfileStateProps) {
  if (isPending) return <AlumniProfileSkeleton />;

  if (!profile) {
    return (
      <ScreenState
        error={error}
        entity="alumn"
        routeNotFound
        back={{ href: backHref, label: "Wróć do alumnów" }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  return <ProfileView variant="alumn" profile={profile} backHref={backHref} />;
}

function AlumniProfileSkeleton() {
  return (
    <div className="page-start pb-10 md:pb-20">
      <div className="page-width grid grid-cols-1 gap-16 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Skeleton className="h-6 w-32 rounded-lg" />
          <div className="flex items-center gap-6">
            <Skeleton className="size-24 rounded-full" />
            <Skeleton className="h-12 w-full max-w-md rounded-lg" />
          </div>
          <Skeleton className="h-12 w-40 rounded-lg" />
          <Skeleton className="h-24 w-full rounded-lg" />
        </div>
        <Skeleton className="h-64 w-full rounded-lg" />
      </div>
    </div>
  );
}
