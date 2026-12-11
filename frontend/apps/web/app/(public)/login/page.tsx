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
      <LoginOptions error={errorMessage} loginRequired={notice === "login-required"} />
    </section>
  );
}
