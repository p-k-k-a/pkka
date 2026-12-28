"use client";

import { useState } from "react";
import Link from "next/link";
import { CalendarDays, UserRound, X } from "lucide-react";
import {
  ApiError,
  useApproveTopicGroupRequest,
  useRejectTopicGroupRequest,
  type TopicGroupRequestResponse,
} from "@pkka/api";
import {
  alumnName,
  formatEventDateLong,
  isTopicGroupRequestAlreadyReviewed,
  TOPIC_GROUP_REJECTION_REASON_MAX_LENGTH,
  topicGroupRequestReviewErrorMessage,
} from "@pkka/domain";
import { CardActions } from "@/components/admin/card-actions";
import { CardHeading } from "@/components/content/card-heading";
import { LabeledDetails } from "@/components/labeled-details";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_ALUMNI_PATH } from "@/lib/admin-paths";

type TopicGroupRequestItemProps = {
  request: TopicGroupRequestResponse;
  onReviewed: () => void;
};

export function TopicGroupRequestItem({ request, onReviewed }: TopicGroupRequestItemProps) {
  const [open, setOpen] = useState(false);
  const requesterName = alumnName(request.requester);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="group focus-visible:ring-ring block h-full w-full rounded-xl text-left focus-visible:ring-2 focus-visible:outline-none"
      >
        <Card className="bg-muted h-full gap-5 rounded-xl p-6 shadow-none ring-0 transition-opacity group-hover:opacity-90">
          <CardHeading>{request.name}</CardHeading>
          <p className="card-preview text-muted-foreground text-sm leading-relaxed">
            {request.description}
          </p>
          <LabeledDetails
            items={[
              { icon: UserRound, label: "Zgłasza", value: requesterName },
              {
                icon: CalendarDays,
                label: "Złożono",
                value: formatEventDateLong(request.createdAt),
              },
            ]}
          />
        </Card>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-2xl">
          {open ? (
            <RequestReview
              request={request}
              requesterName={requesterName}
              onReviewed={() => {
                setOpen(false);
                onReviewed();
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

function RequestReview({
  request,
  requesterName,
  onReviewed,
}: {
  request: TopicGroupRequestResponse;
  requesterName: string;
  onReviewed: () => void;
}) {
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [reason, setReason] = useState("");
  const [actionError, setActionError] = useState<string | null>(null);

  const reviewMutationOptions = {
    onSuccess: onReviewed,
    onError: (error: ApiError) => {
      if (isTopicGroupRequestAlreadyReviewed(error.status, error.body)) {
        onReviewed();
        return;
      }
      setActionError(topicGroupRequestReviewErrorMessage(error.status, error.body));
    },
  };
  const approveMutation = useApproveTopicGroupRequest<ApiError>({
    mutation: reviewMutationOptions,
  });
  const rejectMutation = useRejectTopicGroupRequest<ApiError>({ mutation: reviewMutationOptions });
  const isMutating = approveMutation.isPending || rejectMutation.isPending;
  const reasonId = `rejection-reason-${request.id}`;
  const trimmedReason = reason.trim();

  return (
    <div className="space-y-5">
      <DialogHeader>
        <DialogTitle className="font-heading pr-8 text-xl [overflow-wrap:anywhere]">
          {request.name}
        </DialogTitle>
        <DialogDescription>Wniosek o nową grupę tematyczną</DialogDescription>
      </DialogHeader>

      <LabeledDetails
        items={[
          {
            icon: UserRound,
            label: "Zgłasza",
            value: (
              <Link
                href={`${ADMIN_ALUMNI_PATH}/${request.requester.id}`}
                className="text-accent font-semibold underline-offset-4 hover:underline"
              >
                {requesterName}
              </Link>
            ),
          },
          { icon: CalendarDays, label: "Złożono", value: formatEventDateLong(request.createdAt) },
        ]}
      />

      <p className="text-foreground max-h-[50vh] overflow-y-auto text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
        {request.description}
      </p>

      {actionError ? (
        <p role="alert" className="text-destructive text-sm font-medium">
          {actionError}
        </p>
      ) : null}

      {showRejectForm ? (
        <form
          className="border-foreground/10 space-y-3 border-t pt-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (!trimmedReason) return;
            setActionError(null);
            rejectMutation.mutate({ id: request.id, data: { reason: trimmedReason } });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor={reasonId}>Powód odrzucenia</Label>
            <Textarea
              id={reasonId}
              required
              autoFocus
              maxLength={TOPIC_GROUP_REJECTION_REASON_MAX_LENGTH}
              placeholder="Powód zostanie pokazany wnioskodawcy"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button
              type="submit"
              size="sm"
              variant="destructive"
              disabled={isMutating || !trimmedReason}
            >
              {rejectMutation.isPending ? "Odrzucanie…" : "Potwierdź odrzucenie"}
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={isMutating}
              onClick={() => {
                setShowRejectForm(false);
                setReason("");
                setActionError(null);
              }}
            >
              Anuluj
            </Button>
          </div>
        </form>
      ) : (
        <CardActions>
          <Button
            type="button"
            size="sm"
            disabled={isMutating}
            onClick={() => {
              setActionError(null);
              approveMutation.mutate({ id: request.id });
            }}
          >
            {approveMutation.isPending ? "Akceptowanie…" : "Akceptuj"}
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={isMutating}
            onClick={() => {
              setActionError(null);
              setShowRejectForm(true);
            }}
          >
            <X data-icon="inline-start" className="text-destructive" />
            Odrzuć
          </Button>
        </CardActions>
      )}
    </div>
  );
}
