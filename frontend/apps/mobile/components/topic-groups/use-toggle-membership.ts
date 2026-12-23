import { toast } from "@/lib/toast";
import { useToggleTopicGroupMembership, type TopicGroupResponse } from "@pkka/api";
import { TOAST_COPY, topicGroupMembershipErrorMessage } from "@pkka/domain";
import { useRef } from "react";
import { Alert } from "react-native";

export function useToggleMembership(group: TopicGroupResponse) {
  const failed = useRef(false);
  const { toggleMembership, isPending } = useToggleTopicGroupMembership(
    group,
    (joining, status) => {
      failed.current = true;
      Alert.alert(
        joining ? "Nie dołączono do grupy" : "Nie opuszczono grupy",
        topicGroupMembershipErrorMessage(status, joining),
      );
    },
  );

  const toggle = async () => {
    const joining = !group.member;
    failed.current = false;
    await toggleMembership();
    if (!failed.current) toast(joining ? TOAST_COPY.joinedGroup : TOAST_COPY.leftGroup);
  };

  return { toggleMembership: toggle, isPending };
}
