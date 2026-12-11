"use client";

import { useState } from "react";
import Link from "next/link";
import { X } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ADMIN_ALUMNI_PATH } from "@/lib/admin-paths";

type TopicGroupRequestItemProps = {
  request: TopicGroupRequestResponse;
  onReviewed: () => void;
};

export function TopicGroupRequestItem({ request, onReviewed }: TopicGroupRequestItemProps) {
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

  const { requester } = request;
  const requesterName = alumnName(requester);
  const reasonId = `rejection-reason-${request.id}`;
  const trimmedReason = reason.trim();

  return (
    <Card className="gap-4 p-5 md:p-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
        <div className="min-w-0 space-y-1">
          <h3
            title={request.name}
            className="card-preview font-heading text-foreground text-xl leading-tight font-semibold"
          >
            {request.name}
          </h3>
          <p title={requesterName} className="card-preview text-muted-foreground text-sm">
            Zgłoszone przez{" "}
            <Link
              href={`${ADMIN_ALUMNI_PATH}/${requester.id}`}
              className="text-accent font-semibold underline-offset-4 hover:underline"
            >
              {requesterName}
            </Link>{" "}
            · {formatEventDateLong(request.createdAt)}
          </p>
        </div>

        {showRejectForm ? null : (
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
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
            <Button
              type="button"
              disabled={isMutating}
              onClick={() => {
                setActionError(null);
                approveMutation.mutate({ id: request.id });
              }}
            >
              {approveMutation.isPending ? "Akceptowanie…" : "Akceptuj"}
            </Button>
          </div>
        )}
      </div>

      <p
        title={request.description}
        className="card-preview text-foreground text-sm leading-relaxed whitespace-pre-line"
      >
        {request.description}
      </p>

      {showRejectForm ? (
        <form
          className="border-border space-y-3 border-t pt-4"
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
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="destructive" disabled={isMutating || !trimmedReason}>
              {rejectMutation.isPending ? "Odrzucanie…" : "Potwierdź odrzucenie"}
            </Button>
            <Button
              type="button"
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
      ) : null}

      {actionError ? (
        <p role="alert" className="text-destructive text-sm font-medium">
          {actionError}
        </p>
      ) : null}
    </Card>
  );
}
