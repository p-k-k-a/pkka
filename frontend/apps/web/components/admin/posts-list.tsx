"use client";

import { CardActions } from "@/components/admin/card-actions";
import { AlumniOnlyBadge } from "@/components/content/alumni-only-badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { LabeledDetails } from "@/components/labeled-details";
import { ScreenState } from "@/components/content/screen-state";
import { PageHeader, PageIntro } from "@/components/content/page-header";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ADMIN_POSTS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import { CardCover } from "@/components/content/card-cover";
import { formatPublishedAt, isAdmin } from "@pkka/domain";
import {
  getListAdminPostsQueryKey,
  useDeleteAdminPost,
  useListAdminPosts,
  PostAudience,
  type AdminPostListItemResponse,
} from "@pkka/api";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Calendar, Pencil, Plus, Trash2, UserRound } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

const PAGE_SIZE = 20;

function formatPostCount(count: number) {
  const lastDigit = count % 10;
  const lastTwo = count % 100;
  if (count === 1) return "1 wpis";
  if (lastDigit >= 2 && lastDigit <= 4 && (lastTwo < 12 || lastTwo > 14)) return `${count} wpisy`;
  return `${count} wpisów`;
}

export function PostsList() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isLoading, user } = useAuth();
  const admin = isAdmin(user?.roles);
  const [page, setPage] = useState(0);
  const [postToDelete, setPostToDelete] = useState<AdminPostListItemResponse | null>(null);

  useEffect(() => {
    if (!isLoading && !admin) {
      router.replace("/dashboard");
    }
  }, [admin, isLoading, router]);

  const {
    data: response,
    isLoading: isListLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListAdminPosts({ page, size: PAGE_SIZE }, { query: { enabled: admin } });

  const deletePost = useDeleteAdminPost({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getListAdminPostsQueryKey() });
        setPostToDelete(null);
      },
    },
  });

  if (isLoading || !admin) {
    return (
      <div className="page-start pb-10 md:pb-20">
        <Skeleton className="h-40 w-full max-w-3xl rounded-lg" />
      </div>
    );
  }

  const pageData = response?.data;
  const posts = pageData?.content ?? [];
  const totalElements = pageData?.totalElements ?? 0;
  const totalPages = pageData?.totalPages ?? 0;
  const currentPage = pageData?.number ?? page;
  const firstShown = currentPage * (pageData?.size ?? PAGE_SIZE) + 1;
  const lastShown = firstShown + posts.length - 1;

  return (
    <div>
      <PageIntro>
        <PageHeader
          title="Aktualności"
          description="Twórz wpisy klubu. Wpis jest widoczny od razu po publikacji."
          action={
            <Button asChild>
              <Link href={`${ADMIN_POSTS_PATH}/new`}>
                <Plus data-icon="inline-start" />
                Nowy wpis
              </Link>
            </Button>
          }
        />
      </PageIntro>

      <section className="bg-background px-4 pb-10 md:px-10 md:pb-16">
        <div className="page-width">
          {isListLoading ? (
            <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="bg-muted h-64 w-full rounded-xl" />
              ))}
            </div>
          ) : isError ? (
            <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />
          ) : posts.length === 0 ? (
            <div className="flex flex-col items-start gap-3">
              <p className="text-muted-foreground">Brak wpisów.</p>
              <Button asChild>
                <Link href={`${ADMIN_POSTS_PATH}/new`}>Dodaj wpis</Link>
              </Button>
            </div>
          ) : (
            <div className="space-y-8">
              <p className="text-muted-foreground text-sm">
                {totalPages > 1
                  ? `Wyświetlono ${firstShown}–${lastShown} z ${totalElements} wpisów, strona ${currentPage + 1} z ${totalPages}.`
                  : `Wyświetlono ${formatPostCount(totalElements)}.`}
              </p>

              <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
                {posts.map((post) => {
                  const { dateLabel } = formatPublishedAt(post.publishedAt);

                  return (
                    <Card
                      key={post.id}
                      className="bg-muted flex h-full min-w-0 flex-col gap-0 overflow-hidden rounded-xl p-0 shadow-none ring-0"
                    >
                      <CardCover imageUrl={post.coverImageUrl} />
                      <div className="flex flex-1 flex-col gap-6 p-6">
                        {post.audience === PostAudience.ALUMNI ? <AlumniOnlyBadge /> : null}
                        <h2
                          title={post.title}
                          className="card-preview font-heading text-foreground text-lg leading-snug font-semibold"
                        >
                          {post.title}
                        </h2>
                        <LabeledDetails
                          items={[
                            {
                              icon: Calendar,
                              label: "Opublikowano",
                              value: dateLabel,
                            },
                            {
                              icon: UserRound,
                              label: "Autor",
                              value: post.authorDisplayName ?? "nieznany",
                            },
                          ]}
                        />
                        <CardActions>
                          <Button asChild variant="outline" size="sm">
                            <Link href={`${ADMIN_POSTS_PATH}/${post.id}`}>
                              <Pencil data-icon="inline-start" />
                              Edytuj
                            </Link>
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setPostToDelete(post)}
                          >
                            <Trash2 data-icon="inline-start" className="text-destructive" />
                            Usuń
                          </Button>
                        </CardActions>
                      </div>
                    </Card>
                  );
                })}
              </div>

              {totalPages > 1 ? (
                <div className="flex items-center justify-between gap-4 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage <= 0}
                    onClick={() => setPage((prev) => Math.max(0, prev - 1))}
                  >
                    <ArrowLeft data-icon="inline-start" />
                    Poprzednia
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={currentPage >= totalPages - 1}
                    onClick={() => setPage((prev) => prev + 1)}
                  >
                    Następna
                    <ArrowRight data-icon="inline-end" />
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </section>

      <AlertDialog
        open={postToDelete !== null}
        onOpenChange={(open) => {
          if (!open) {
            setPostToDelete(null);
            deletePost.reset();
          }
        }}
      >
        <AlertDialogContent onOverlayClick={() => !deletePost.isPending && setPostToDelete(null)}>
          <AlertDialogHeader>
            <AlertDialogTitle>Usunąć wpis?</AlertDialogTitle>
            <AlertDialogDescription>
              „{postToDelete?.title}” zostanie trwale usunięty. Tej operacji nie można cofnąć.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {deletePost.isError ? (
            <p className="text-destructive text-sm font-medium">Nie udało się usunąć wpisu.</p>
          ) : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletePost.isPending}>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={deletePost.isPending}
              onClick={(event) => {
                event.preventDefault();
                if (postToDelete) {
                  deletePost.mutate({ id: postToDelete.id });
                }
              }}
            >
              {deletePost.isPending ? "Usuwanie…" : "Usuń wpis"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
