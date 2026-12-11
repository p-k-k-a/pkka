"use client";

import Link from "next/link";
import { LogOut, User, UserCog } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { useAuth } from "@/lib/auth-context";
import { useVerificationStatus } from "@/lib/use-verification-status";

export function DashboardHeader() {
  const { logout } = useAuth();
  const { isVerified } = useVerificationStatus();

  return (
    <header className="bg-muted z-50 flex h-16 shrink-0 items-center justify-between px-4 md:px-10">
      <Link href="/dashboard">
        <BrandLogo />
      </Link>

      <div className="flex items-center gap-2">
        <ThemeToggle />
        {isVerified ? (
          <Button asChild variant="outline" size="lg">
            <Link href="/dashboard/profile">
              <User data-icon="inline-start" />
              <span className="sr-only sm:not-sr-only">Profil</span>
            </Link>
          </Button>
        ) : (
          <Button asChild variant="outline" size="lg">
            <Link href="/dashboard/account">
              <UserCog data-icon="inline-start" />
              <span className="sr-only sm:not-sr-only">Konto</span>
            </Link>
          </Button>
        )}
        <Button variant="ghost" size="lg" onClick={logout}>
          <LogOut data-icon="inline-start" />
          <span className="sr-only sm:not-sr-only">Wyloguj się</span>
        </Button>
      </div>
    </header>
  );
}
