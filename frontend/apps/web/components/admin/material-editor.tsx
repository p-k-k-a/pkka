"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetAdminMaterial } from "@pkka/api";
import { Skeleton } from "@/components/ui/skeleton";
import { MaterialForm } from "@/components/admin/material-form";
import { ScreenState } from "@/components/content/screen-state";
import { ADMIN_MATERIALS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import { isAdmin, SCREEN_STATE_COPY } from "@pkka/domain";

type MaterialEditorProps = {
  id?: string;
};

export function MaterialEditor({ id }: MaterialEditorProps) {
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
    isLoading: isMaterialLoading,
    error,
    isFetching,
    refetch,
  } = useGetAdminMaterial(id ?? "", { query: { enabled: admin && id !== undefined } });

  if (isLoading || !admin || (id !== undefined && isMaterialLoading)) {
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
    return <MaterialForm />;
  }

  const material = response?.data;
  if (!material) {
    return (
      <ScreenState
        error={error}
        entity="material"
        routeNotFound
        back={{ href: ADMIN_MATERIALS_PATH, label: SCREEN_STATE_COPY.backToList }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  return <MaterialForm material={material} />;
}
