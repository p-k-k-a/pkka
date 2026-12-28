"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useListAlumni, useListContacts } from "@pkka/api";
import { buildAlumniParams, DEFAULT_ALUMNI_SORT, EMPTY_ALUMNI_FILTERS } from "@pkka/domain";
import { ALUMNI_CONTACTS_HREF, ALUMNI_DIRECTORY_HREF } from "@/lib/alumni-search-params";
import { cn } from "@/lib/utils";

// The same request as the directory without criteria, so the two share one cache entry.
const ALL_ALUMNI_PARAMS = {
  ...buildAlumniParams("", EMPTY_ALUMNI_FILTERS, DEFAULT_ALUMNI_SORT),
  page: 0,
};

export function AlumniSectionTabs() {
  const pathname = usePathname();
  const { data: alumni } = useListAlumni(ALL_ALUMNI_PARAMS);
  const { data: contacts } = useListContacts();

  const tabs = [
    {
      href: ALUMNI_DIRECTORY_HREF,
      label: "Wszyscy",
      count: alumni?.status === 200 ? alumni.data.totalElements : undefined,
    },
    {
      href: ALUMNI_CONTACTS_HREF,
      label: "Kontakty",
      count: contacts?.status === 200 ? contacts.data.length : undefined,
    },
  ];

  return (
    <nav aria-label="Widok sekcji Alumni" className="flex flex-wrap gap-x-8 gap-y-2">
      {tabs.map(({ href, label, count }) => {
        const isActive = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "font-heading hover:text-foreground focus-visible:ring-ring flex items-center gap-2.5 rounded-sm text-[23px] font-semibold transition-colors focus-visible:ring-2 focus-visible:outline-none",
              isActive ? "text-foreground" : "text-muted-foreground",
            )}
          >
            {label}
            <span
              className={cn(
                "rounded-full px-2.5 font-sans text-sm leading-6 font-medium tabular-nums",
                isActive
                  ? "bg-accent/15 text-accent dark:bg-primary/25 dark:text-primary"
                  : "bg-muted text-muted-foreground",
              )}
            >
              {count ?? "–"}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
