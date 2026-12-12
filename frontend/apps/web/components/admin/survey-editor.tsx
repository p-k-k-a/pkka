"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetAdminSurvey } from "@pkka/api";
import { isAdmin, SCREEN_STATE_COPY } from "@pkka/domain";
import { SurveyForm } from "@/components/admin/survey-form";
import { Skeleton } from "@/components/ui/skeleton";
import { ScreenState } from "@/components/content/screen-state";
import { ADMIN_SURVEYS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";

type SurveyEditorProps = {
  id?: string;
};

export function SurveyEditor({ id }: SurveyEditorProps) {
  const router = useRouter();
  const { isLoading, user } = useAuth();
  const admin = isAdmin(user?.roles);

  useEffect(() => {
    if (!isLoading && !admin) {
      router.replace("/dashboard");
    }
  }, [admin, isLoading, router]);

  // The form copies the survey into its own state once, so it must start from a fresh
  // response rather than a cached one, and nothing may refetch under it afterwards.
  const {
    data: response,
    error,
    isFetching,
    refetch,
    isFetchedAfterMount,
  } = useGetAdminSurvey(id ?? "", {
    query: { enabled: admin && id !== undefined, refetchOnMount: "always", staleTime: Infinity },
  });

  if (isLoading || !admin || (id !== undefined && !isFetchedAfterMount)) {
    return (
      <div className="page-start pb-10">
        <div className="page-width space-y-6">
          <Skeleton className="h-10 w-64 rounded-lg" />
          <Skeleton className="h-96 w-full rounded-2xl" />
        </div>
      </div>
    );
  }

  if (id === undefined) {
    return <SurveyForm />;
  }

  const survey = response?.status === 200 ? response.data : undefined;
  if (!survey) {
    return (
      <ScreenState
        error={error}
        entity="survey"
        routeNotFound
        back={{ href: ADMIN_SURVEYS_PATH, label: SCREEN_STATE_COPY.backToList }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  return <SurveyForm survey={survey} />;
}
