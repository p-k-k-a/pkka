"use client";

import Link from "next/link";
import { Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useVerificationStatus } from "@/lib/use-verification-status";

type RequireAlumniProps = {
  children: React.ReactNode;
  title?: string;
  description?: string;
};

/** The alumni endpoints answer 403 to anyone without the VERIFIED_ALUMN role. */
export function RequireAlumni({
  children,
  title = "Dostępne dla zweryfikowanych alumnów",
  description = "Po zatwierdzeniu wniosku uzupełnisz swój profil, zobaczysz profile innych absolwentów i będziesz mógł się z nimi skontaktować.",
}: RequireAlumniProps) {
  // isLoading, not isPending: the application query stays pending forever when
  // it is disabled for admins.
  const { isAuthLoading, isLoading, isVerified } = useVerificationStatus();

  if (isAuthLoading || isLoading) {
    return (
      <div className="page-width page-start w-full pb-10">
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (!isVerified) {
    return (
      <section className="bg-background page-start pb-16 md:pb-20">
        <div className="flex max-w-[720px] flex-col items-start gap-4">
          <h1 className="font-heading text-foreground flex items-center gap-3 text-[28px] leading-tight font-semibold">
            <Lock className="text-muted-foreground size-6 shrink-0" aria-hidden="true" />
            {title}
          </h1>
          <p className="text-muted-foreground leading-relaxed">{description}</p>
          <Button asChild size="xl" className="font-bold">
            <Link href="/dashboard/verification">Zweryfikuj się</Link>
          </Button>
        </div>
      </section>
    );
  }

  return children;
}
