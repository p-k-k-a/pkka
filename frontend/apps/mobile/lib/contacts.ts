import { useIsAlumni } from "@/components/auth/require-alumni";
import {
  getGetAlumniProfileQueryKey,
  getListAlumniInfiniteQueryKey,
  getListContactsQueryKey,
  useAddContact,
  useListContacts,
  useRemoveContact,
} from "@pkka/api";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Alert } from "react-native";

export function useContacts() {
  // The drawer is shown to every signed-in user, and the others would only get a 403.
  const isAlumni = useIsAlumni();
  const query = useListContacts({ query: { enabled: isAlumni } });

  return { contacts: query.data?.data, query };
}

export function useContactToggle(alumnId: string, isContact: boolean) {
  const queryClient = useQueryClient();
  const add = useAddContact();
  const remove = useRemoveContact();
  // Own flag instead of the mutations' isPending: it also covers the refresh, so a second tap
  // cannot act on the old state.
  const [isPending, setIsPending] = useState(false);

  const toggle = async () => {
    if (isPending) return;
    setIsPending(true);
    try {
      await (isContact ? remove : add).mutateAsync({ alumnId });
    } catch {
      Alert.alert(
        isContact ? "Nie udało się usunąć z kontaktów." : "Nie udało się dodać do kontaktów.",
      );
    }
    // "all": screens lower in the stack, and cached ones, must not come back with the old state.
    await Promise.all(
      [
        getListContactsQueryKey(),
        getGetAlumniProfileQueryKey(alumnId),
        getListAlumniInfiniteQueryKey({ contact: true }),
      ].map((queryKey) => queryClient.invalidateQueries({ queryKey, refetchType: "all" })),
    );
    setIsPending(false);
  };

  return { toggle, isPending };
}
