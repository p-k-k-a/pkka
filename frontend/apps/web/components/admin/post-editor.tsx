"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useGetAdminPost } from "@pkka/api";
import { Skeleton } from "@/components/ui/skeleton";
import { PostForm } from "@/components/admin/post-form";
import { ScreenState } from "@/components/content/screen-state";
import { ADMIN_POSTS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import { isAdmin, SCREEN_STATE_COPY } from "@pkka/domain";

type PostEditorProps = {
  id?: string;
};

export function PostEditor({ id }: PostEditorProps) {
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
    isLoading: isPostLoading,
    error,
    isFetching,
    refetch,
  } = useGetAdminPost(id ?? "", { query: { enabled: admin && id !== undefined } });

  if (isLoading || !admin || (id !== undefined && isPostLoading)) {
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
    return <PostForm />;
  }

  const post = response?.data;
  if (!post) {
    return (
      <ScreenState
        error={error}
        entity="post"
        routeNotFound
        back={{ href: ADMIN_POSTS_PATH, label: SCREEN_STATE_COPY.backToList }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  return <PostForm post={post} />;
}
