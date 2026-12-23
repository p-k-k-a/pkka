"use client";

import Link from "next/link";
import { ApiError } from "@pkka/api";
import { useAuth } from "@/lib/auth-context";

export function SignInHint({ error }: { error: unknown }) {
  const { isAuthenticated } = useAuth();

  if (isAuthenticated || !(error instanceof ApiError) || error.status !== 404) return null;

  return (
    <p className="text-muted-foreground mb-8">
      Jeśli ta strona jest tylko dla alumnów,{" "}
      <Link href="/login" className="text-foreground underline underline-offset-4">
        zaloguj się
      </Link>
      , aby ją zobaczyć.
    </p>
  );
}
