import { LoginOptions } from "@/components/auth/login-options";

/** Reasons the backend sends a failed sign-in back here with (`LoginFailureHandler`). */
const LOGIN_ERRORS: Record<string, string> = {
  // Keycloak's e-mail verification link finishing the sign-in in a new tab, a sign-in left open too long,
  // or one finished in another tab: the backend cannot tell them apart.
  session_expired:
    "Logowanie wygasło albo zakończyło się w innej karcie. Jeśli właśnie potwierdziłeś adres e-mail, zaloguj się ponownie.",
  failed: "Nie udało się zalogować. Spróbuj ponownie.",
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[] }>;
}) {
  const { error } = await searchParams;
  const notice = typeof error === "string" ? LOGIN_ERRORS[error] : undefined;

  return (
    <section className="bg-muted flex flex-1 items-center justify-center px-4 py-10 md:px-10 md:py-20">
      <LoginOptions notice={notice} />
    </section>
  );
}
