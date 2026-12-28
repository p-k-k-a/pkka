import { RequireAlumni } from "@/components/auth/require-alumni";
import { TopicGroups } from "@/components/topic-groups/topic-groups";

export default function TopicGroupsScreen() {
  return (
    <RequireAlumni>
      <TopicGroups />
    </RequireAlumni>
  );
}
