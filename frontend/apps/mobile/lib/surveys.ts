import { useAuth } from "@/lib/auth-context";
import { nextPageParam, pageItems } from "@/lib/pagination";
import {
  getListActiveSurveysInfiniteQueryKey,
  getListActiveSurveysQueryKey,
  useListActiveSurveys,
  useListActiveSurveysInfinite,
} from "@pkka/api";
import { SURVEYS_PAGE_SIZE } from "@pkka/domain";
import { useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";

export function useActiveSurveys() {
  const query = useListActiveSurveysInfinite(
    { size: SURVEYS_PAGE_SIZE },
    { query: { initialPageParam: 0, getNextPageParam: nextPageParam } },
  );
  const surveys = useMemo(() => pageItems(query.data?.pages), [query.data]);

  return { surveys, query };
}

export function useWaitingSurveyCount() {
  const { user } = useAuth();
  const { data } = useListActiveSurveys({ page: 0, size: 1 }, { query: { enabled: !!user } });
  return user ? (data?.data.totalElements ?? 0) : 0;
}

export function useInvalidateActiveSurveys() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: getListActiveSurveysQueryKey() }),
      queryClient.invalidateQueries({ queryKey: getListActiveSurveysInfiniteQueryKey() }),
    ]);
}
