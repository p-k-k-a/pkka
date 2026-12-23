"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight } from "lucide-react";
import {
  getListAdminTopicGroupRequestsQueryKey,
  TopicGroupRequestStatus,
  useListAdminTopicGroupRequests,
} from "@pkka/api";
import { ScreenState } from "@/components/content/screen-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TopicGroupRequestItem } from "@/components/admin/topic-group-request-item";

const PAGE_SIZE = 20;

export function TopicGroupRequestsList() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(0);

  const {
    data: response,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useListAdminTopicGroupRequests({
    status: TopicGroupRequestStatus.UNDER_REVIEW,
    page,
    size: PAGE_SIZE,
  });

  const pageData = response?.data;
  const requests = pageData?.content ?? [];
  const totalPages = pageData?.totalPages ?? 0;
  const currentPage = pageData?.number ?? page;

  const onReviewed = () => {
    if (requests.length === 1 && page > 0) setPage(page - 1);
    void queryClient.invalidateQueries({ queryKey: getListAdminTopicGroupRequestsQueryKey() });
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 items-start gap-8 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-56 w-full rounded-xl" />
        ))}
      </div>
    );
  }
  if (isError && !pageData) {
    return <ScreenState compact error={error} onRetry={refetch} isRetrying={isFetching} />;
  }
  if (requests.length === 0) {
    return <p className="text-muted-foreground">Brak wniosków do rozpatrzenia.</p>;
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
        {requests.map((request) => (
          <TopicGroupRequestItem key={request.id} request={request} onReviewed={onReviewed} />
        ))}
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
          <p className="text-muted-foreground text-sm">
            Strona {currentPage + 1} z {totalPages}
          </p>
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
    </>
  );
}
