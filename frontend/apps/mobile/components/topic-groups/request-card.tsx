import { StatusPill } from "@/components/profile/status-pill";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { toast } from "@/lib/toast";
import { useThemeColors } from "@/lib/theme";
import {
  ApiError,
  getListMyTopicGroupRequestsQueryKey,
  TopicGroupRequestStatus,
  useWithdrawTopicGroupRequest,
  type TopicGroupRequestResponse,
} from "@pkka/api";
import {
  formatEventDateLong,
  topicGroupRequestStatusLabel,
  topicGroupRequestWithdrawErrorMessage,
} from "@pkka/domain";
import { useQueryClient } from "@tanstack/react-query";
import { Trash2 } from "lucide-react-native";
import { Alert, View } from "react-native";

const PILL_STATUS = {
  [TopicGroupRequestStatus.UNDER_REVIEW]: "underReview",
  [TopicGroupRequestStatus.APPROVED]: "verified",
  [TopicGroupRequestStatus.REJECTED]: "rejected",
} as const;

type TopicGroupRequestCardProps = {
  request: TopicGroupRequestResponse;
};

export function TopicGroupRequestCard({ request }: TopicGroupRequestCardProps) {
  const { status } = request;
  const theme = useThemeColors();
  const queryClient = useQueryClient();
  const { mutateAsync: withdrawRequest, isPending: isWithdrawing } = useWithdrawTopicGroupRequest();

  const withdrawAndRefresh = async () => {
    try {
      await withdrawRequest({ id: request.id });
      toast("Wycofano wniosek.");
    } catch (error) {
      Alert.alert(
        "Nie wycofano wniosku",
        topicGroupRequestWithdrawErrorMessage(error instanceof ApiError ? error.status : undefined),
      );
    }
    await queryClient.invalidateQueries({ queryKey: getListMyTopicGroupRequestsQueryKey() });
  };

  const confirmWithdraw = () => {
    Alert.alert("Wycofać wniosek?", `Wniosek o grupę „${request.name}” zostanie usunięty.`, [
      { text: "Anuluj", style: "cancel" },
      { text: "Wycofaj", style: "destructive", onPress: () => void withdrawAndRefresh() },
    ]);
  };
  const dateLabel =
    status === TopicGroupRequestStatus.UNDER_REVIEW || !request.reviewedAt
      ? `Złożony ${formatEventDateLong(request.createdAt)}`
      : `Rozpatrzony ${formatEventDateLong(request.reviewedAt)}`;

  return (
    <Card className="bg-muted gap-3 p-6">
      <StatusPill status={PILL_STATUS[status]} label={topicGroupRequestStatusLabel(status)} />
      <Text
        numberOfLines={2}
        role="heading"
        aria-level="2"
        className="font-heading text-foreground text-lg font-semibold"
      >
        {request.name}
      </Text>

      {status === TopicGroupRequestStatus.UNDER_REVIEW ? (
        <Text numberOfLines={2} className="text-muted-foreground text-sm leading-relaxed">
          {request.description}
        </Text>
      ) : null}

      <Text className="text-muted-foreground text-xs font-medium">{dateLabel}</Text>

      {status === TopicGroupRequestStatus.UNDER_REVIEW ? (
        <View className="border-border gap-1 border-t pt-3">
          <Text className="text-muted-foreground text-[13px] leading-relaxed">
            Po zatwierdzeniu grupa pojawi się na liście, a Ty zostaniesz jej koordynatorem.
          </Text>
          <Button
            variant="outline"
            size="sm"
            onPress={confirmWithdraw}
            disabled={isWithdrawing}
            className="mt-2 w-full"
          >
            <Trash2 size={16} color={theme.destructive} />
            <Text>{isWithdrawing ? "Wycofywanie…" : "Wycofaj wniosek"}</Text>
          </Button>
        </View>
      ) : null}

      {status === TopicGroupRequestStatus.REJECTED && request.rejectionReason ? (
        <View className="bg-background gap-1.5 rounded-md p-3">
          <Text className="text-foreground text-xs font-bold uppercase tracking-wider">
            Powód odrzucenia
          </Text>
          <Text numberOfLines={2} className="text-muted-foreground text-sm leading-relaxed">
            {request.rejectionReason}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}
