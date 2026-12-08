/** Reasons the backend sends a failed sign-in back with (`LoginFailureHandler`), on the web and in the app. */
export const LOGIN_ERRORS: Record<string, string> = {
  // Keycloak's e-mail verification link finishing the sign-in in a new tab, a sign-in left open too long,
  // or one finished in another tab: the backend cannot tell them apart.
  session_expired:
    "Logowanie wygasło albo zakończyło się w innej karcie. Jeśli właśnie potwierdziłeś adres e-mail, zaloguj się ponownie.",
  failed: "Nie udało się zalogować. Spróbuj ponownie.",
};
