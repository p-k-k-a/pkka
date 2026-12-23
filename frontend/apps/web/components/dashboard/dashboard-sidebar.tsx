"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarDays,
  ClipboardList,
  Inbox,
  Info,
  Library,
  Lock,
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
import {
  ADMIN_APPLICATIONS_PATH,
  ADMIN_EVENTS_PATH,
  ADMIN_MATERIALS_PATH,
  ADMIN_POSTS_PATH,
  ADMIN_SURVEYS_PATH,
  ADMIN_ALUMNI_PATH,
  ADMIN_GROUPS_PATH,
} from "@/lib/admin-paths";
import { SURVEYS_PATH } from "@/lib/survey-paths";
import { cn } from "@/lib/utils";
import { useVerificationStatus } from "@/lib/use-verification-status";
import { Skeleton } from "@/components/ui/skeleton";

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
    href: ADMIN_APPLICATIONS_PATH,
    label: "Wnioski",
    icon: Inbox,
    match: (pathname) => pathname.startsWith(ADMIN_APPLICATIONS_PATH),
  },
  {
    href: ADMIN_POSTS_PATH,
    label: "Aktualności",
    icon: Newspaper,
    match: (pathname) => pathname.startsWith(ADMIN_POSTS_PATH),
  },
  {
    href: ADMIN_EVENTS_PATH,
    label: "Wydarzenia",
    icon: CalendarDays,
    match: (pathname) => pathname.startsWith(ADMIN_EVENTS_PATH),
  },
  {
    href: ADMIN_MATERIALS_PATH,
    label: "Materiały",
    icon: Library,
    match: (pathname) => pathname.startsWith(ADMIN_MATERIALS_PATH),
  },
  {
    href: ADMIN_SURVEYS_PATH,
    label: "Ankiety",
    icon: ClipboardList,
    match: (pathname) => pathname.startsWith(ADMIN_SURVEYS_PATH),
  },
  {
    href: ADMIN_ALUMNI_PATH,
    label: "Alumni",
    icon: Users,
    match: (pathname) => pathname.startsWith(ADMIN_ALUMNI_PATH),
  },
  {
    href: ADMIN_GROUPS_PATH,
    label: "Grupy tematyczne",
    icon: MessagesSquare,
    match: (pathname) => pathname.startsWith(ADMIN_GROUPS_PATH),
  },
];

// Surveys are not here: a survey can be meant for every signed-in user.
const ALUMNI_ONLY_HREFS = new Set(["/dashboard/alumni", "/dashboard/groups"]);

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
    [ADMIN_APPLICATIONS_PATH]: applications?.data.totalElements ?? 0,
    [ADMIN_GROUPS_PATH]: groupRequests?.data.totalElements ?? 0,
  };
}

export function DashboardSidebar() {
  const pathname = usePathname();
  const { admin, application, isAuthLoading, isAuthenticated, isVerified, isRejected } =
    useVerificationStatus();
  const applicationPending = Boolean(application) && !isRejected;
  const pendingCounts = usePendingCounts(admin);
  // Only the total is needed, to show how many surveys are waiting.
  const surveysQuery = useListActiveSurveys(
    { size: 1 },
    { query: { enabled: isAuthenticated && !admin } },
  );
  const waitingSurveys =
    surveysQuery.data?.status === 200 ? (surveysQuery.data.data.totalElements ?? 0) : 0;

  // Alumni-only pages stay visible but locked until verification succeeds.
  const items = [
    ...(admin
      ? adminItems
      : userItems
          .filter((item) => {
            if (item.href === "/dashboard/verification") return !isVerified;
            return true;
          })
          .map((item) =>
            item.href === "/dashboard/verification" && applicationPending
              ? { ...item, label: "Status wniosku" }
              : item,
          )),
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
          items.map(({ href: itemHref, label, icon: Icon, match }) => {
            const locked = !admin && !isVerified && ALUMNI_ONLY_HREFS.has(itemHref);
            const href = locked ? "/dashboard/verification" : itemHref;
            const isActive = !locked && match(pathname);
            const pendingCount =
              href === SURVEYS_PATH ? waitingSurveys : (pendingCounts[href] ?? 0);

            return (
              <Link
                key={itemHref}
                href={href}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex shrink-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-background text-foreground"
                    : locked
                      ? "text-muted-foreground/60 hover:bg-background/60"
                      : "text-muted-foreground hover:bg-background/60 hover:text-foreground",
                )}
              >
                <span className="relative shrink-0">
                  <Icon className="size-4" aria-hidden="true" />
                  {pendingCount > 0 ? (
                    <span
                      aria-label={`${href === SURVEYS_PATH ? "Do wypełnienia" : "Oczekujące na decyzję"}: ${pendingCount}`}
                      className="bg-primary text-primary-foreground ring-muted absolute -top-2 -right-2.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-bold ring-2"
                    >
                      {pendingCount > 99 ? "99+" : pendingCount}
                    </span>
                  ) : null}
                </span>
                {label}
                {locked ? (
                  <Lock
                    className="ml-auto size-3.5 shrink-0"
                    aria-label="Dostępne po weryfikacji"
                  />
                ) : null}
              </Link>
            );
          })
        )}
      </nav>
    </aside>
  );
}
