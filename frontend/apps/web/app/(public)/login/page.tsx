import { LoginOptions } from "@/components/auth/login-options";
import { LOGIN_ERRORS } from "@pkka/domain";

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
