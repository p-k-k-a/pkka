import { ContactsList } from "@/components/alumni/contacts-list";
import { RequireAlumni } from "@/components/auth/require-alumni";

export default function ContactsScreen() {
  return (
    <RequireAlumni>
      <ContactsList />
    </RequireAlumni>
  );
}
