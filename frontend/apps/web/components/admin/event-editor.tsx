"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetAdminEventBySlug } from "@pkka/api";
import { Skeleton } from "@/components/ui/skeleton";
import { EventForm } from "@/components/admin/event-form";
import { ScreenState } from "@/components/content/screen-state";
import { ADMIN_EVENTS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import { isAdmin, SCREEN_STATE_COPY } from "@pkka/domain";

type EventEditorProps = {
  slug?: string;
};

export function EventEditor({ slug }: EventEditorProps) {
  const router = useRouter();
  const { isLoading, user } = useAuth();
  const admin = isAdmin(user?.roles);

  useEffect(() => {
    if (!isLoading && !admin) {
      router.replace("/dashboard");
    }
  }, [admin, isLoading, router]);

  const {
    data: response,
    isLoading: isEventLoading,
    error,
    isFetching,
    refetch,
  } = useGetAdminEventBySlug(slug ?? "", { query: { enabled: admin && slug !== undefined } });

  if (isLoading || !admin || (slug !== undefined && isEventLoading)) {
    return (
      <div className="page-start pb-10">
        <div className="page-width space-y-6">
          <Skeleton className="h-10 w-64 rounded-lg" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (slug === undefined) {
    return <EventForm />;
  }

  const event = response?.data;
  if (!event) {
    return (
      <ScreenState
        error={error}
        entity="event"
        routeNotFound
        back={{ href: ADMIN_EVENTS_PATH, label: SCREEN_STATE_COPY.backToList }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  return <EventForm event={event} />;
}
