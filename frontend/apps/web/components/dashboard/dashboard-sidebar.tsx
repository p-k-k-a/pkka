"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Inbox,
  Info,
  Library,
  Megaphone,
  MessagesSquare,
  Newspaper,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  ApplicationStatus,
  TopicGroupRequestStatus,
  useListActiveSurveys,
  useListAdminApplications,
  useListAdminTopicGroupRequests,
} from "@pkka/api";
import { SURVEYS_PATH } from "@/lib/survey-paths";
import { cn } from "@/lib/utils";
import { useVerificationStatus } from "@/lib/use-verification-status";
import { Skeleton } from "@/components/ui/skeleton";

const APPLICATIONS_HREF = "/dashboard/applications";
const ADMIN_GROUPS_HREF = "/dashboard/admin/groups";

type SidebarItem = {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  match: (pathname: string) => boolean;
};

const userItems: SidebarItem[] = [
  {
    href: "/dashboard",
    label: "Aktualności",
    icon: Megaphone,
    match: (pathname) =>
      pathname === "/dashboard" || pathname.startsWith("/dashboard/announcements"),
  },
  {
    href: "/dashboard/events",
    label: "Wydarzenia",
    icon: CalendarDays,
    match: (pathname) => pathname.startsWith("/dashboard/events"),
  },
  {
    href: "/dashboard/alumni",
    label: "Alumni",
    icon: Users,
    match: (pathname) => pathname.startsWith("/dashboard/alumni"),
  },
  {
    href: "/dashboard/groups",
    label: "Grupy tematyczne",
    icon: MessagesSquare,
    match: (pathname) => pathname.startsWith("/dashboard/groups"),
  },
  {
    href: "/dashboard/materials",
    label: "Materiały",
    icon: Library,
    match: (pathname) => pathname.startsWith("/dashboard/materials"),
  },
  {
    href: SURVEYS_PATH,
    label: "Ankiety",
    icon: ClipboardList,
    match: (pathname) => pathname.startsWith("/dashboard/surveys"),
  },
  {
    href: "/dashboard/verification",
    label: "Zweryfikuj się",
    icon: ShieldCheck,
    match: (pathname) => pathname.startsWith("/dashboard/verification"),
  },
];

const adminItems: SidebarItem[] = [
  {
    href: APPLICATIONS_HREF,
    label: "Wnioski",
    icon: Inbox,
    match: (pathname) => pathname.startsWith("/dashboard/applications"),
  },
  {
    href: "/dashboard/posts",
    label: "Aktualności",
    icon: Newspaper,
    match: (pathname) => pathname.startsWith("/dashboard/posts"),
  },
  {
    href: "/dashboard/admin/events",
    label: "Wydarzenia",
    icon: CalendarDays,
    match: (pathname) => pathname.startsWith("/dashboard/admin/events"),
  },
  {
    href: "/dashboard/admin/materials",
    label: "Materiały",
    icon: Library,
    match: (pathname) => pathname.startsWith("/dashboard/admin/materials"),
  },
  {
    href: "/dashboard/admin/surveys",
    label: "Ankiety",
    icon: ClipboardList,
    match: (pathname) => pathname.startsWith("/dashboard/admin/surveys"),
  },
  {
    href: "/dashboard/admin/alumni",
    label: "Alumni",
    icon: Users,
    match: (pathname) => pathname.startsWith("/dashboard/admin/alumni"),
  },
  {
    href: ADMIN_GROUPS_HREF,
    label: "Grupy tematyczne",
    icon: MessagesSquare,
    match: (pathname) => pathname.startsWith("/dashboard/admin/groups"),
  },
];

// Surveys are not here: a survey can be meant for every signed-in user.
const ALUMNI_ONLY_HREFS = new Set([
  "/dashboard/alumni",
  "/dashboard/groups",
  "/dashboard/materials",
]);

const infoItem: SidebarItem = {
  href: "/dashboard/info",
  label: "O aplikacji",
  icon: Info,
  match: (pathname) => pathname.startsWith("/dashboard/info"),
};

function usePendingCounts(admin: boolean): Record<string, number> {
  const adminOnly = { query: { enabled: admin } };
  const { data: applications } = useListAdminApplications(
    { status: ApplicationStatus.UNDER_REVIEW, size: 1 },
    adminOnly,
  );
  const { data: groupRequests } = useListAdminTopicGroupRequests(
    { status: TopicGroupRequestStatus.UNDER_REVIEW, size: 1 },
    adminOnly,
  );
  return {
    [APPLICATIONS_HREF]: applications?.data.totalElements ?? 0,
    [ADMIN_GROUPS_HREF]: groupRequests?.data.totalElements ?? 0,
  };
}

export function DashboardSidebar() {
  const pathname = usePathname();
  const { admin, isAuthLoading, isAuthenticated, isVerified } = useVerificationStatus();
  const pendingCounts = usePendingCounts(admin);
  // Only the total is needed, to show how many surveys are waiting.
  const surveysQuery = useListActiveSurveys(
    { size: 1 },
    { query: { enabled: isAuthenticated && !admin } },
  );
  const waitingSurveys =
    surveysQuery.data?.status === 200 ? (surveysQuery.data.data.totalElements ?? 0) : 0;

  // Verification is offered until it succeeds, alumni-only pages only after it does.
  const items = [
    ...(admin
      ? adminItems
      : userItems.filter((item) => {
          if (item.href === "/dashboard/verification") return !isVerified;
          if (ALUMNI_ONLY_HREFS.has(item.href)) return isVerified;
          return true;
        })),
    infoItem,
  ];

  return (
    <aside className="bg-muted border-background flex shrink-0 overflow-x-auto border-b md:sticky md:top-0 md:h-full md:w-56 md:flex-col md:self-stretch md:overflow-y-auto md:border-r md:border-b-0">
      <nav className="font-heading flex gap-1 px-4 py-2 md:flex-col md:p-4">
        {isAuthLoading ? (
          <>
            <Skeleton className="h-10 w-28 rounded-lg md:w-full" />
            <Skeleton className="h-10 w-28 rounded-lg md:w-full" />
            <Skeleton className="h-10 w-28 rounded-lg md:w-full" />
          </>
        ) : (
          items.map(({ href, label, icon: Icon, match }) => {
            const isActive = match(pathname);
            const pendingCount = pendingCounts[href] ?? 0;

            return (
              <Link
                key={href}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-background text-foreground"
                    : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                )}
              >
                <span className="relative shrink-0">
                  <Icon className="size-4" aria-hidden="true" />
                  {pendingCount > 0 ? (
                    <span
                      aria-label={`Oczekujące na decyzję: ${pendingCount}`}
                      className="bg-primary text-primary-foreground ring-muted absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold ring-2"
                    >
                      {pendingCount > 99 ? "99+" : pendingCount}
                    </span>
                  ) : null}
                </span>
                {label}
                {href === SURVEYS_PATH && waitingSurveys > 0 ? (
                  <span className="bg-primary text-primary-foreground ml-auto rounded-full px-2 py-0.5 text-xs leading-none font-semibold tabular-nums">
                    <span className="sr-only">Do wypełnienia: </span>
                    {waitingSurveys}
                  </span>
                ) : null}
              </Link>
            );
          })
        )}
      </nav>
    </aside>
  );
}
