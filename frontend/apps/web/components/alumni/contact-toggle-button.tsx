"use client";

import { useState } from "react";
import { UserMinus, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import {
  getGetAlumniProfileQueryKey,
  getListAlumniQueryKey,
  getListContactsQueryKey,
  useAddContact,
  useRemoveContact,
} from "@pkka/api";
import { Button } from "@/components/ui/button";

type ContactToggleButtonProps = {
  alumnId: string;
  isContact: boolean;
};

export function ContactToggleButton({ alumnId, isContact }: ContactToggleButtonProps) {
  const queryClient = useQueryClient();
  const addContact = useAddContact();
  const removeContact = useRemoveContact();
  const [pending, setPending] = useState(false);

  const onClick = async () => {
    setPending(true);
    try {
      if (isContact) {
        await removeContact.mutateAsync({ alumnId });
      } else {
        await addContact.mutateAsync({ alumnId });
      }
    } catch {
      toast.error(
        isContact ? "Nie udało się usunąć z kontaktów." : "Nie udało się dodać do kontaktów.",
      );
    } finally {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: getGetAlumniProfileQueryKey(alumnId) }),
        queryClient.invalidateQueries({ queryKey: getListContactsQueryKey(), refetchType: "all" }),
        queryClient.invalidateQueries({
          queryKey: getListAlumniQueryKey({ contact: true }),
          refetchType: "all",
        }),
      ]);
      setPending(false);
    }
  };

  return (
    <Button
      type="button"
      size="xl"
      variant="outline"
      disabled={pending}
      onClick={() => void onClick()}
    >
      {isContact ? (
        <>
          <UserMinus data-icon="inline-start" className="text-destructive" />
          Usuń z kontaktów
        </>
      ) : (
        <>
          <UserPlus data-icon="inline-start" />
          Dodaj do kontaktów
        </>
      )}
    </Button>
  );
}
