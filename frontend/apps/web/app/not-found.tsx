import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="bg-muted flex min-h-screen items-center px-4 py-10 md:px-10 md:py-20">
      <section className="mx-auto flex w-full max-w-[720px] flex-col items-start gap-4">
        <p className="font-heading text-foreground text-[48px] leading-none font-semibold">404</p>
        <h1 className="font-heading text-foreground text-[28px] leading-tight font-semibold md:text-[33px]">
          Nie znaleziono strony
        </h1>
        {/* One sentence a line; on narrow screens balance keeps a last word from hanging alone. */}
        <p className="text-muted-foreground leading-relaxed text-balance">
          <span className="block">
            Strona, której szukasz, nie istnieje albo została przeniesiona.
          </span>
          <span className="block">Sprawdź adres albo wróć do Klubu.</span>
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Button asChild size="xl" className="font-bold">
            <Link href="/">Strona główna</Link>
          </Button>
          <Button asChild size="xl" variant="outline" className="font-bold">
            <Link href="/dashboard">Panel</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
