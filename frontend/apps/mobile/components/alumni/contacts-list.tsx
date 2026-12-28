import { Button } from "@/components/ui/button";
import { InitialsAvatar } from "@/components/ui/initials-avatar";
import { PagedList } from "@/components/ui/paged-list";
import { StackHeader } from "@/components/ui/stack-header";
import { Text } from "@/components/ui/text";
import { openDiscordUser } from "@/lib/contact";
import { useContacts } from "@/lib/contacts";
import { useThemeColors } from "@/lib/theme";
import type { ContactResponse } from "@pkka/api";
import { alumnName, alumnRoleLabel, getProfileContacts, graduationYearLabel } from "@pkka/domain";
import { DiscordIcon } from "@pkka/icons/native";
import { Link } from "expo-router";
import { Pressable, View } from "react-native";

export function ContactsList() {
  const { contacts, query } = useContacts();

  return (
    <View className="bg-background flex-1">
      <StackHeader title="Moje kontakty" />
      <PagedList
        // The endpoint returns the whole list at once.
        query={{
          isPending: query.isPending,
          isError: query.isError,
          refetch: query.refetch,
          hasNextPage: false,
          isFetchingNextPage: false,
          isFetchNextPageError: false,
          fetchNextPage: query.refetch,
        }}
        items={contacts ?? []}
        renderItem={(contact) => <ContactRow contact={contact} />}
        errorText="Nie udało się załadować kontaktów."
        emptyText="Nie masz jeszcze kontaktów. Dodawaj alumnów przyciskiem „Dodaj do kontaktów” na ich profilu."
        emptyAction={
          <Link href="/alumni" dismissTo asChild>
            <Button variant="outline">
              <Text>Przejdź do katalogu</Text>
            </Button>
          </Link>
        }
      />
    </View>
  );
}

function ContactRow({ contact }: { contact: ContactResponse }) {
  const theme = useThemeColors();
  const name = alumnName(contact, "Alumn");
  const role = alumnRoleLabel(contact);
  const year = graduationYearLabel(contact.graduationYear);
  const { discordId } = getProfileContacts(contact);

  return (
    <View className="flex-row items-center gap-1">
      <Link href={{ pathname: "/alumni/[id]", params: { id: contact.id } }} asChild>
        <Pressable className="flex-1 flex-row items-center gap-3 active:opacity-70">
          <InitialsAvatar name={name} size="xs" className="size-11" />
          <View className="flex-1">
            <Text
              numberOfLines={2}
              className="font-heading text-foreground text-base font-semibold"
            >
              {name}
            </Text>
            {role ? (
              <Text numberOfLines={2} className="text-muted-foreground text-sm">
                {role}
              </Text>
            ) : null}
            {year ? <Text className="text-muted-foreground text-sm">{year}</Text> : null}
          </View>
        </Pressable>
      </Link>
      {discordId ? (
        <Pressable
          role="button"
          aria-label={`Napisz na Discordzie: ${name}`}
          onPress={() => void openDiscordUser(discordId)}
          className="active:bg-muted size-11 items-center justify-center rounded-full"
        >
          <DiscordIcon size={20} color={theme.foreground} />
        </Pressable>
      ) : null}
    </View>
  );
}
