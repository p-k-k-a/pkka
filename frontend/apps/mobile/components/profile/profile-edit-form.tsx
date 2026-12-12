import { PhoneNumberInput } from "@/components/ui/phone-number-input";
import type PhoneInput from "react-native-phone-input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { CheckboxCard } from "@/components/application/checkbox-card";
import { FieldError } from "@/components/application/field-error";
import { FormField } from "@/components/application/form-field";
import { FormSection } from "@/components/application/form-section";
import { TagPicker } from "@/components/profile/tag-picker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ScreenState } from "@/components/ui/screen-state";
import { Text } from "@/components/ui/text";
import { toast } from "@/lib/toast";
import {
  AVATAR_UPLOAD,
  alumnName,
  canonicalizeProfileUrl,
  githubUrlError,
  linkedinUrlError,
  phoneNumberError,
  SAVE_FAILED,
  TOAST_COPY,
  fieldErrorsFrom,
  screenStateFrom,
  uploadErrorMessage,
  uploadProgressLabel,
} from "@pkka/domain";
import { pickAvatar } from "@/lib/pick-avatar";
import { useThemeColors } from "@/lib/theme";
import { cn } from "@/lib/utils";
import {
  ApiError,
  getGetMyProfileQueryKey,
  getGetMyTagsQueryKey,
  getListAlumniTagsQueryKey,
  presignAvatar,
  useFileUpload,
  useGetMyProfile,
  useGetMyTags,
  useListAlumniTags,
  useUpdateMyProfile,
  useUpdateMyTags,
  type ProfileResponse,
} from "@pkka/api";
import { useForm, type AnyFieldApi } from "@tanstack/react-form";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { Camera, Eye, EyeOff, Trash2 } from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";
import { DiscordSection } from "@/components/account/discord-section";
import { KeyboardAwareScrollView } from "react-native-keyboard-controller";

const FIELD_NAMES = [
  "bio",
  "currentPosition",
  "company",
  "linkedinUrl",
  "githubUrl",
  "phoneNumber",
] as const;

function ServerError({ message }: { message?: string }) {
  if (!message) return null;
  return <Text className="text-destructive text-xs font-semibold">{message}</Text>;
}

// Read-only account-derived field (Keycloak identity / Discord federated link) with a
// show/hide toggle
function IdentityRow({
  label,
  value,
  field,
  children,
}: {
  label: string;
  value?: string;
  field: AnyFieldApi;
  children?: React.ReactNode;
}) {
  const theme = useThemeColors();
  const visible = field.state.value as boolean;
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between">
        <Label
          className={cn(
            "text-foreground text-xs font-bold uppercase tracking-wider",
            !visible && "opacity-50",
          )}
        >
          {label}
        </Label>
        <Pressable
          onPress={() => field.handleChange(!visible)}
          role="switch"
          accessibilityLabel={visible ? `Ukryj: ${label}` : `Pokaż: ${label}`}
          className="border-border active:bg-muted flex-row items-center gap-1.5 rounded-full border px-3 py-1.5"
        >
          {visible ? (
            <Eye size={14} color={theme.mutedForeground} />
          ) : (
            <EyeOff size={14} color={theme.mutedForeground} />
          )}
          <Text className="text-muted-foreground text-[10px] font-semibold uppercase tracking-wider">
            {visible ? "Widoczne" : "Ukryte"}
          </Text>
        </Pressable>
      </View>
      {value ? (
        <View
          className={cn(
            "border-field-border bg-muted/40 min-h-12 justify-center rounded-md border px-3 py-3",
            !visible && "opacity-50",
          )}
        >
          <Text className="text-muted-foreground">{value}</Text>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** What saving the profile should do with the picture. */
type AvatarChange =
  | { kind: "unchanged" }
  | { kind: "replaced"; objectKey: string; previewUri: string }
  | { kind: "removed" };

function ProfileForm({ profile }: { profile: ProfileResponse }) {
  const theme = useThemeColors();
  const queryClient = useQueryClient();

  const phoneInputRef = useRef<PhoneInput>(null);
  const availableTagsQuery = useListAlumniTags();
  const myTagsQuery = useGetMyTags();
  const updateMyTags = useUpdateMyTags();
  const updateMyProfile = useUpdateMyProfile();

  const availableTags = availableTagsQuery.data?.data ?? [];
  const tagsLoading = availableTagsQuery.isPending || myTagsQuery.isPending;
  const tagsError = availableTagsQuery.isError || myTagsQuery.isError;

  const [submitError, setSubmitError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const clearServerError = (name: string) =>
    setServerErrors((errors) => {
      if (!(name in errors)) return errors;
      const { [name]: _removed, ...rest } = errors;
      return rest;
    });
  // Read at submit time via a ref so the (possibly memoized) onSubmit closure
  // never saves an empty set before the current tags have loaded.
  const seededTagsRef = useRef(false);

  // The picture is uploaded when picked, but the profile only points at it once the form is
  // saved. Kept in a ref as well, for the same reason as the tags flag above.
  const [avatarChange, setAvatarChangeState] = useState<AvatarChange>({ kind: "unchanged" });
  const avatarChangeRef = useRef<AvatarChange>(avatarChange);
  const setAvatarChange = (change: AvatarChange) => {
    avatarChangeRef.current = change;
    setAvatarChangeState(change);
  };
  const avatarUpload = useFileUpload({ rule: AVATAR_UPLOAD, presign: presignAvatar });
  // Covers picking and resizing too, not just the upload itself.
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const avatarUrl =
    avatarChange.kind === "unchanged"
      ? profile.avatarUrl
      : avatarChange.kind === "replaced"
        ? avatarChange.previewUri
        : undefined;

  const changeAvatar = async () => {
    setAvatarError(null);
    setAvatarBusy(true);
    try {
      let picked;
      try {
        picked = await pickAvatar();
      } catch {
        setAvatarError("Nie udało się wczytać tego zdjęcia. Wybierz inne.");
        return;
      }
      if (!picked) return;
      try {
        const objectKey = await avatarUpload.upload({
          blob: picked.blob,
          contentType: picked.contentType,
        });
        setAvatarChange({ kind: "replaced", objectKey, previewUri: picked.uri });
      } catch (uploadException) {
        setAvatarError(uploadErrorMessage(uploadException, AVATAR_UPLOAD));
      }
    } finally {
      setAvatarBusy(false);
    }
  };

  const form = useForm({
    defaultValues: {
      currentPosition: profile.currentPosition ?? "",
      company: profile.company ?? "",
      bio: profile.bio ?? "",
      linkedinUrl: profile.linkedinUrl ?? "",
      githubUrl: profile.githubUrl ?? "",
      phoneNumber: profile.phoneNumber ?? "",
      willingToMentor: profile.willingToMentor,
      showName: profile.visibility.name,
      showEmail: profile.visibility.email,
      showDiscord: profile.visibility.discord,
      showPhone: profile.visibility.phone,
      tagNames: [] as string[],
    },
    onSubmit: async ({ value }) => {
      setSubmitError(null);
      setServerErrors({});
      if (seededTagsRef.current) {
        try {
          await updateMyTags.mutateAsync({ data: { names: value.tagNames } });
          queryClient.invalidateQueries({ queryKey: getGetMyTagsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListAlumniTagsQueryKey() });
        } catch (saveException) {
          setSubmitError(
            saveException instanceof ApiError && saveException.status === 400
              ? "Któraś z umiejętności ma niedozwoloną nazwę. Popraw ją i spróbuj ponownie."
              : SAVE_FAILED,
          );
          return;
        }
      }

      const trimmed = (v: string) => v.trim();
      const avatar = avatarChangeRef.current;
      try {
        await updateMyProfile.mutateAsync({
          data: {
            currentPosition: trimmed(value.currentPosition),
            company: trimmed(value.company),
            bio: trimmed(value.bio),
            linkedinUrl: canonicalizeProfileUrl(value.linkedinUrl),
            githubUrl: canonicalizeProfileUrl(value.githubUrl),
            phoneNumber: trimmed(value.phoneNumber),
            willingToMentor: value.willingToMentor,
            visibility: {
              name: value.showName,
              email: value.showEmail,
              discord: value.showDiscord,
              phone: value.showPhone,
            },
            // Left out when untouched, which keeps the current picture; a blank key removes it.
            ...(avatar.kind === "replaced" ? { avatarKey: avatar.objectKey } : {}),
            ...(avatar.kind === "removed" ? { avatarKey: "" } : {}),
          },
        });
        queryClient.invalidateQueries({ queryKey: getGetMyProfileQueryKey() });
      } catch (saveException) {
        const errors = fieldErrorsFrom(saveException);
        const known = Object.fromEntries(
          Object.entries(errors).filter(([name]) => FIELD_NAMES.includes(name as never)),
        );
        setServerErrors(known);
        setSubmitError(Object.keys(known).length > 0 ? null : SAVE_FAILED);
        return;
      }

      toast(TOAST_COPY.profileSaved);
      router.back();
    },
  });

  // Seed the picker with the user's saved tags once they load
  useEffect(() => {
    if (seededTagsRef.current || !myTagsQuery.isSuccess) return;
    form.setFieldValue("tagNames", myTagsQuery.data?.data?.map((tag) => tag.name) ?? []);
    seededTagsRef.current = true;
  }, [myTagsQuery.isSuccess, myTagsQuery.data, form]);

  return (
    <KeyboardAwareScrollView
      showsVerticalScrollIndicator={false}
      style={{ flex: 1, backgroundColor: theme.background }}
      contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 32, gap: 24 }}
      keyboardShouldPersistTaps="handled"
      bottomOffset={24}
    >
      <View className="items-center gap-3">
        <View>
          <UserAvatar imageUrl={avatarUrl} name={alumnName(profile)} size="xl" />
          {avatarBusy ? (
            <View className="bg-background/70 absolute inset-0 items-center justify-center rounded-full">
              <ActivityIndicator />
            </View>
          ) : null}
        </View>
        <form.Subscribe selector={(state) => state.isSubmitting}>
          {(isSubmitting) => (
            <View className="flex-row flex-wrap justify-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={avatarBusy || isSubmitting}
                onPress={changeAvatar}
              >
                <Camera size={16} color={theme.foreground} />
                <Text>
                  {avatarUpload.isUploading
                    ? `Przesyłanie… ${uploadProgressLabel(avatarUpload.progress)}`
                    : avatarUrl
                      ? "Zmień zdjęcie"
                      : "Dodaj zdjęcie"}
                </Text>
              </Button>
              {avatarUrl && !avatarBusy ? (
                <Button
                  variant="outline"
                  size="sm"
                  onPress={() => {
                    setAvatarError(null);
                    setAvatarChange({ kind: "removed" });
                  }}
                  disabled={isSubmitting}
                  className="active:bg-muted"
                >
                  <Trash2 size={16} color={theme.destructive} />
                  <Text>Usuń zdjęcie</Text>
                </Button>
              ) : null}
            </View>
          )}
        </form.Subscribe>
        {avatarError ? (
          <Text className="text-destructive text-center text-[13px] font-semibold">
            {avatarError}
          </Text>
        ) : null}
      </View>

      <DiscordSection />

      <FormSection title="Dane podstawowe">
        <form.Field name="showName">
          {(field) => (
            <IdentityRow label="Imię i nazwisko" value={alumnName(profile)} field={field} />
          )}
        </form.Field>
        <form.Field name="showEmail">
          {(field) => <IdentityRow label="E-mail" value={profile.email} field={field} />}
        </form.Field>
        {profile.discordId ? (
          <form.Field name="showDiscord">
            {(field) => <IdentityRow label="Discord" field={field} />}
          </form.Field>
        ) : null}
        <form.Field name="showPhone">
          {(visibility) => (
            <IdentityRow label="Telefon" field={visibility}>
              <form.Field
                name="phoneNumber"
                validators={{
                  onBlur: ({ value }) => {
                    if (!value.trim() || value === profile.phoneNumber) return undefined;
                    return (
                      phoneNumberError(value) ??
                      (phoneInputRef.current?.isValidNumber()
                        ? undefined
                        : "Podaj poprawny numer telefonu")
                    );
                  },
                }}
              >
                {(field) => (
                  <>
                    <PhoneNumberInput
                      phoneInputRef={phoneInputRef}
                      initialValue={profile.phoneNumber ?? undefined}
                      onChange={(value) => {
                        clearServerError("phoneNumber");
                        field.handleChange(value.replace(/[()]/g, ""));
                      }}
                      onBlur={field.handleBlur}
                    />
                    <FieldError field={field} />
                    <ServerError message={serverErrors.phoneNumber} />
                  </>
                )}
              </form.Field>
            </IdentityRow>
          )}
        </form.Field>
        <form.Field name="willingToMentor">
          {(field) => (
            <CheckboxCard
              title="Jestem otwarty na mentoring"
              description="Inni alumni będą to widzieć."
              checked={field.state.value}
              onCheckedChange={field.handleChange}
            />
          )}
        </form.Field>
      </FormSection>

      <FormSection title="O Tobie" description="Puste pola nie pojawią się na Twoim profilu.">
        <form.Field name="currentPosition">
          {(field) => (
            <FormField label="Stanowisko">
              <Input
                value={field.state.value}
                onChangeText={(text) => {
                  clearServerError("currentPosition");
                  field.handleChange(text);
                }}
                onBlur={field.handleBlur}
                placeholder="np. Java Developer"
                maxLength={255}
                autoCapitalize="sentences"
              />
              <ServerError message={serverErrors.currentPosition} />
            </FormField>
          )}
        </form.Field>

        <form.Field name="company">
          {(field) => (
            <FormField label="Firma">
              <Input
                value={field.state.value}
                onChangeText={(text) => {
                  clearServerError("company");
                  field.handleChange(text);
                }}
                onBlur={field.handleBlur}
                placeholder="np. Google"
                maxLength={255}
                autoCapitalize="sentences"
              />
              <ServerError message={serverErrors.company} />
            </FormField>
          )}
        </form.Field>

        <form.Field name="bio">
          {(field) => (
            <FormField label="O mnie">
              <Input
                value={field.state.value}
                onChangeText={(text) => {
                  clearServerError("bio");
                  field.handleChange(text);
                }}
                onBlur={field.handleBlur}
                placeholder="Napisz kilka słów o sobie..."
                multiline
                numberOfLines={5}
                maxLength={2000}
                className="h-32 py-3"
                style={{ textAlignVertical: "top" }}
              />
              <ServerError message={serverErrors.bio} />
            </FormField>
          )}
        </form.Field>
      </FormSection>

      <FormSection
        title="Umiejętności"
        description="Wybierz technologie i obszary, w których się specjalizujesz. Jeśli czegoś brakuje na liście, dodaj własną."
      >
        <form.Field name="tagNames">
          {(field) => (
            <TagPicker
              catalog={availableTags}
              value={field.state.value}
              onChange={field.handleChange}
              loading={tagsLoading}
              error={tagsError}
            />
          )}
        </form.Field>
      </FormSection>

      <FormSection title="Linki" description="Puste pola nie pojawią się na Twoim profilu.">
        <form.Field
          name="linkedinUrl"
          validators={{ onBlur: ({ value }) => linkedinUrlError(value) }}
        >
          {(field) => (
            <FormField label="LinkedIn">
              <Input
                value={field.state.value}
                onChangeText={(text) => {
                  clearServerError("linkedinUrl");
                  field.handleChange(text);
                }}
                onBlur={field.handleBlur}
                placeholder="linkedin.com/in/..."
                maxLength={500}
                autoCapitalize="none"
                keyboardType="url"
              />
              <FieldError field={field} />
              <ServerError message={serverErrors.linkedinUrl} />
            </FormField>
          )}
        </form.Field>

        <form.Field name="githubUrl" validators={{ onBlur: ({ value }) => githubUrlError(value) }}>
          {(field) => (
            <FormField label="GitHub">
              <Input
                value={field.state.value}
                onChangeText={(text) => {
                  clearServerError("githubUrl");
                  field.handleChange(text);
                }}
                onBlur={field.handleBlur}
                placeholder="github.com/..."
                maxLength={500}
                autoCapitalize="none"
                keyboardType="url"
              />
              <FieldError field={field} />
              <ServerError message={serverErrors.githubUrl} />
            </FormField>
          )}
        </form.Field>
      </FormSection>

      {submitError ? (
        <Text className="text-destructive text-center text-sm font-semibold">{submitError}</Text>
      ) : null}

      <form.Subscribe selector={(state) => [state.canSubmit, state.isSubmitting] as const}>
        {([canSubmit, isSubmitting]) => (
          <Button
            size="lg"
            className="w-full"
            disabled={!canSubmit || isSubmitting || avatarBusy}
            onPress={() => form.handleSubmit()}
          >
            <Text>{isSubmitting ? "Zapisywanie..." : "Zapisz zmiany"}</Text>
          </Button>
        )}
      </form.Subscribe>
    </KeyboardAwareScrollView>
  );
}

// The form seeds default values from the profile, so it can only mount once loaded.
export function ProfileEditForm() {
  const { data, error, isPending, isError, refetch } = useGetMyProfile();
  const profile = data?.data;

  if (isPending) {
    return (
      <View className="flex-1 items-center justify-center bg-background">
        <ActivityIndicator />
      </View>
    );
  }

  if (isError || !profile) {
    const kind = screenStateFrom(error);
    return (
      <View className="flex-1 bg-background">
        <ScreenState
          kind={kind}
          entity="alumn"
          onRetry={kind === "error" ? () => void refetch() : undefined}
        />
      </View>
    );
  }

  return <ProfileForm profile={profile} />;
}
