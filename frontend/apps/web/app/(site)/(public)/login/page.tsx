import { RequireGuest } from "@/components/auth/require-guest";
import { LoginOptions } from "@/components/auth/login-options";
import { LOGIN_ERRORS } from "@pkka/domain";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string | string[]; notice?: string | string[] }>;
}) {
  const { error, notice } = await searchParams;
  const errorMessage = typeof error === "string" ? LOGIN_ERRORS[error] : undefined;

  return (
    <section className="bg-muted flex flex-1 items-center justify-center px-4 py-10 md:px-10 md:py-20">
      <RequireGuest>
        <LoginOptions error={errorMessage} loginRequired={notice === "login-required"} />
      </RequireGuest>
    </section>
  );
}
