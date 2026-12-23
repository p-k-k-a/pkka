"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  ApiError,
  getGetAdminApplicationQueryKey,
  getListAdminApplicationsQueryKey,
  useApprove,
  useGetAdminApplication,
  useReject,
} from "@pkka/api";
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
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { ScreenState } from "@/components/content/screen-state";
import { DetailHeader } from "@/components/content/detail-header";
import { ApplicationSummary } from "@/components/applications/application-summary";
import { StatusBadge } from "@/components/applications/status-badge";
import { ADMIN_APPLICATIONS_PATH } from "@/lib/admin-paths";
import { useAuth } from "@/lib/auth-context";
import {
  DECISION_ALREADY_MADE,
  SAVE_FAILED,
  SCREEN_STATE_COPY,
  alumnName,
  isAdmin,
} from "@pkka/domain";

export function ApplicationDetail({ id }: { id: string }) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { isLoading, user } = useAuth();
  const admin = isAdmin(user?.roles);

  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);
  const [decisionMade, setDecisionMade] = useState(false);
  const [confirmingApprove, setConfirmingApprove] = useState(false);

  useEffect(() => {
    if (!isLoading && !admin) {
      router.replace("/dashboard");
    }
  }, [admin, isLoading, router]);

  const {
    data: response,
    isLoading: isDetailLoading,
    error,
    isFetching,
    refetch,
  } = useGetAdminApplication(id, { query: { enabled: admin } });

  const invalidateAndReturn = (message: string) => {
    queryClient.invalidateQueries({ queryKey: getListAdminApplicationsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetAdminApplicationQueryKey(id) });
    toast.success(message);
    router.push(ADMIN_APPLICATIONS_PATH);
  };

  const handleActionError = (error: ApiError) => {
    setConfirmingApprove(false);
    if (error.status === 409 || error.status === 404) {
      queryClient.invalidateQueries({ queryKey: getListAdminApplicationsQueryKey() });
      setDecisionMade(true);
      setActionError(DECISION_ALREADY_MADE);
    } else {
      setActionError(SAVE_FAILED);
    }
  };

  const approveMutation = useApprove<ApiError>({
    mutation: {
      onSuccess: () => invalidateAndReturn("Wniosek został zaakceptowany."),
      onError: handleActionError,
    },
  });
  const rejectMutation = useReject<ApiError>({
    mutation: {
      onSuccess: () => invalidateAndReturn("Wniosek został odrzucony."),
      onError: handleActionError,
    },
  });

  const isMutating = approveMutation.isPending || rejectMutation.isPending;

  const item = response?.data;

  if (isLoading || !admin || isDetailLoading) {
    return (
      <div className="page-start max-w-3xl pb-8">
        <Skeleton className="mb-6 h-10 w-48" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }

  if (!item) {
    return (
      <ScreenState
        error={error}
        entity="application"
        routeNotFound
        back={{ href: ADMIN_APPLICATIONS_PATH, label: SCREEN_STATE_COPY.backToList }}
        onRetry={refetch}
        isRetrying={isFetching}
      />
    );
  }

  const { application, applicant } = item;
  const applicantName = alumnName(applicant, applicant.email || "Bez imienia i nazwiska");

  return (
    <div className="page-start max-w-3xl pb-8">
      <DetailHeader backHref={ADMIN_APPLICATIONS_PATH} title="Szczegóły wniosku" />

      <div className="mb-6 flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-foreground text-2xl font-extrabold tracking-tight">
            Wniosek weryfikacyjny
          </h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Wnioskodawca:{" "}
            <span className="text-foreground font-semibold [overflow-wrap:anywhere]">
              {applicantName}
            </span>
          </p>
        </div>
        <StatusBadge status={application.status} />
      </div>

      <div className="mb-6">
        <ApplicationSummary application={application} applicant={applicant} />
      </div>

      {actionError ? (
        <p className="text-destructive mb-4 text-sm font-medium">
          {actionError}
          {decisionMade ? (
            <>
              {" "}
              <Link href={ADMIN_APPLICATIONS_PATH} className="underline underline-offset-2">
                Wróć do wniosków
              </Link>
            </>
          ) : null}
        </p>
      ) : null}

      {showRejectForm ? (
        <div className="border-border bg-card space-y-4 rounded-xl border p-6">
          <div className="space-y-2">
            <Label htmlFor="rejectionReason">Powód odrzucenia (opcjonalnie)</Label>
            <Textarea
              id="rejectionReason"
              maxLength={1000}
              value={rejectionReason}
              onChange={(event) => setRejectionReason(event.target.value)}
            />
            <p className="text-muted-foreground text-sm">Powód zobaczy wnioskodawca.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button
              variant="destructive"
              size="xl"
              className="flex-1 rounded-xl font-semibold"
              disabled={isMutating}
              onClick={() => {
                setActionError(null);
                rejectMutation.mutate({
                  id,
                  data: rejectionReason.trim() ? { reason: rejectionReason.trim() } : undefined,
                });
              }}
            >
              {rejectMutation.isPending ? "Odrzucanie…" : "Potwierdź odrzucenie"}
            </Button>
            <Button
              variant="outline"
              size="xl"
              className="flex-1 rounded-xl font-semibold"
              disabled={isMutating}
              onClick={() => {
                setShowRejectForm(false);
                setRejectionReason("");
              }}
            >
              Anuluj
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            size="xl"
            className="flex-1 rounded-xl font-semibold"
            disabled={isMutating}
            onClick={() => {
              setActionError(null);
              setConfirmingApprove(true);
            }}
          >
            {approveMutation.isPending ? "Akceptowanie…" : "Akceptuj"}
          </Button>
          <Button
            variant="outline"
            size="xl"
            className="flex-1 rounded-xl font-semibold"
            disabled={isMutating}
            onClick={() => {
              setActionError(null);
              setShowRejectForm(true);
            }}
          >
            <X data-icon="inline-start" className="text-destructive" />
            Odrzuć
          </Button>
        </div>
      )}
      <AlertDialog open={confirmingApprove} onOpenChange={setConfirmingApprove}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Zaakceptować wniosek {applicantName}?</AlertDialogTitle>
            <AlertDialogDescription>
              Osoba zostanie zweryfikowanym alumnem i dostanie dostęp do materiałów, ankiet i
              wydarzeń tylko dla alumnów.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={approveMutation.isPending}>Anuluj</AlertDialogCancel>
            <AlertDialogAction
              disabled={approveMutation.isPending}
              onClick={(event) => {
                event.preventDefault();
                approveMutation.mutate({ id });
              }}
            >
              {approveMutation.isPending ? "Akceptowanie…" : "Zaakceptuj"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
