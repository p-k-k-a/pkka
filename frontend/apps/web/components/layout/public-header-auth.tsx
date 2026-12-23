import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export function PublicHeaderAuth() {
  return (
    <div className="flex items-center gap-3">
      <ThemeToggle />
      <Button asChild size="sm">
        <Link href="/login">Zaloguj się</Link>
      </Button>
    </div>
  );
}
