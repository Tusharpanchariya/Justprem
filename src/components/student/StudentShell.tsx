"use client";

import { LogoHeart } from "@/components/layout/Logo";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { lockSavedLessons } from "@/lib/student/savedLessons";
import { clearStudentApiCache, studentApiFetch, warmStudentPage } from "@/lib/student/clientDataCache";
import {
  BookOpen,
  Bookmark,
  CloudDownload,
  Compass,
  Music,
  PlayCircle,
  TrendingUp,
  FolderOpen,
  CheckSquare,
  User,
  Settings,
  HelpCircle,
  LogOut,
  Bell,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";

export type ThemePreference = "light" | "dark" | "system";

export type NotificationItem = {
  id: string;
  title: string;
  body: string;
  category: string;
  href: string | null;
  is_read: boolean;
  created_at: string;
};

type StudentShellContextValue = {
  themePreference: ThemePreference;
  resolvedTheme: "light" | "dark";
  setThemePreference: (theme: ThemePreference) => Promise<void>;
  studentMode: "local_preview" | "authenticated";
  toggleLocalMode: () => Promise<void>;
  persistent: boolean;
  configureRoute: (config: StudentShellRouteConfig) => void;
};

type StudentShellRouteConfig = {
  studentName?: string;
  avatarUrl?: string | null;
  mode?: "local_preview" | "authenticated";
  notifications?: NotificationItem[];
  initialTheme?: ThemePreference;
  headerSubtitle?: string;
  pageContext?: string;
  fullBleed?: boolean;
};

type StudentShellProps = StudentShellRouteConfig & {
  children: React.ReactNode;
  activeStudioTab?: string;
};

const StudentShellContext = createContext<StudentShellContextValue>({
  themePreference: "light",
  resolvedTheme: "light",
  setThemePreference: async () => {},
  studentMode: "authenticated",
  toggleLocalMode: async () => {},
  persistent: false,
  configureRoute: () => {},
});

export function useStudentPortal() {
  return useContext(StudentShellContext);
}

const EMPTY_NOTIFICATIONS: NotificationItem[] = [];

const PRIMARY_NAV_ITEMS = [
  { label: "My Courses", href: "/student", icon: BookOpen, matchExact: true },
  { label: "Kirtan Guide", href: "/student/kirtan-guide", icon: Music, matchExact: false },
  { label: "My Library", href: "/student/library", icon: Bookmark, matchExact: false },
  { label: "Resources", href: "/student/resources", icon: FolderOpen, matchExact: false },
  { label: "My Progress", href: "/student/progress", icon: TrendingUp, matchExact: false },
  { label: "Quizzes", href: "/student/quizzes", icon: CheckSquare, matchExact: false },
  { label: "Saved lessons", href: "/saved-lessons.html", icon: CloudDownload, matchExact: false },
] as const;

const ACCOUNT_NAV_ITEMS = [
  { label: "Profile", href: "/student/profile", icon: User, matchExact: false },
  { label: "Settings", href: "/student/settings", icon: Settings, matchExact: false },
  { label: "Help & Support", href: "/student/help", icon: HelpCircle, matchExact: false },
] as const;

export function StudentShell(props: StudentShellProps) {
  const parentShell = useContext(StudentShellContext);
  if (parentShell.persistent) return <StudentShellRouteBridge {...props} />;
  return <StudentShellFrame {...props} />;
}

function StudentShellRouteBridge({ children, ...routeConfig }: StudentShellProps) {
  const { configureRoute } = useContext(StudentShellContext);

  useEffect(() => {
    configureRoute({
      studentName: routeConfig.studentName,
      avatarUrl: routeConfig.avatarUrl,
      mode: routeConfig.mode,
      notifications: routeConfig.notifications,
      initialTheme: routeConfig.initialTheme,
      headerSubtitle: routeConfig.headerSubtitle,
      pageContext: routeConfig.pageContext,
      fullBleed: routeConfig.fullBleed,
    });
  }, [
    configureRoute,
    routeConfig.studentName,
    routeConfig.avatarUrl,
    routeConfig.mode,
    routeConfig.notifications,
    routeConfig.initialTheme,
    routeConfig.headerSubtitle,
    routeConfig.pageContext,
    routeConfig.fullBleed,
  ]);

  return <>{children}</>;
}

function StudentShellFrame({
  children,
  studentName = "Student",
  avatarUrl = null,
  mode = "authenticated",
  notifications = EMPTY_NOTIFICATIONS,
  initialTheme = "light",
  headerSubtitle = "Continue your musical journey with devotion.",
  pageContext,
  fullBleed = false,
}: StudentShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [routeConfig, setRouteConfig] = useState<StudentShellRouteConfig>(() => ({
    studentName,
    avatarUrl,
    mode,
    notifications,
    initialTheme,
    headerSubtitle,
    pageContext,
    fullBleed,
  }));
  const currentStudentName = routeConfig.studentName ?? "Student";
  const currentAvatarUrl = routeConfig.avatarUrl ?? null;
  const currentMode = routeConfig.mode ?? "authenticated";
  const currentNotifications = routeConfig.notifications ?? EMPTY_NOTIFICATIONS;
  const currentHeaderSubtitle = routeConfig.headerSubtitle ?? "Continue your musical journey with devotion.";
  const currentPageContext = routeConfig.pageContext;
  const currentFullBleed = routeConfig.fullBleed ?? false;
  const oneScreen = pathname === "/student";
  const configureRoute = useCallback((nextConfig: StudentShellRouteConfig) => {
    setRouteConfig(nextConfig);
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const mobileNavRef = useRef<HTMLDivElement>(null);
  const mobileMenuCloseRef = useRef<HTMLButtonElement>(null);
  const [collapsed, setCollapsed] = useState(false);
  const [readNotifIds, setReadNotifIds] = useState<string[]>([]);
  const [themePreference, setThemePrefState] = useState<ThemePreference>(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("jp-student-theme") as ThemePreference | null;
      if (saved === "light" || saved === "dark" || saved === "system") return saved;
    }
    return routeConfig.initialTheme ?? "light";
  });
  const [systemPrefersDark, setSystemPrefersDark] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedCollapsed = window.localStorage.getItem("jp-sidebar-collapsed");
      // Restore persisted navigation preference after mount to avoid a hydration mismatch.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (savedCollapsed === "true") setCollapsed(true);
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    // Synchronize the initial system preference; subsequent changes use the event callback.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSystemPrefersDark(mq.matches);
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  useEffect(() => {
    if (window.localStorage.getItem("jp-student-theme")) return;
    if (routeConfig.initialTheme === "light" || routeConfig.initialTheme === "dark" || routeConfig.initialTheme === "system") {
      // Theme metadata is fetched by individual pages after the persistent shell mounts.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setThemePrefState(routeConfig.initialTheme);
    }
  }, [routeConfig.initialTheme]);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        window.localStorage.setItem("jp-sidebar-collapsed", String(next));
      }
      return next;
    });
  };

  const notifList = useMemo(
    () =>
      currentNotifications.map((n) =>
        readNotifIds.includes(n.id) ? { ...n, is_read: true } : n,
      ),
    [currentNotifications, readNotifIds],
  );

  const resolvedTheme: "light" | "dark" =
    themePreference === "system" ? (systemPrefersDark ? "dark" : "light") : themePreference;

  const setThemePreference = useCallback(async (nextTheme: ThemePreference) => {
    setThemePrefState(nextTheme);
    if (typeof window !== "undefined") {
      window.localStorage.setItem("jp-student-theme", nextTheme);
    }
    try {
      await studentApiFetch("/api/student/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ theme: nextTheme }),
      });
    } catch {
      // keep local persistence
    }
  }, []);

  const toggleLocalMode = useCallback(async () => {
    const next = currentMode === "local_preview" ? "strict" : "preview";
    await studentApiFetch("/api/student/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ localTestMode: next }),
    });
    window.location.reload();
  }, [currentMode]);

  const handleLogout = async () => {
    lockSavedLessons();
    clearStudentApiCache();
    await studentApiFetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
    router.refresh();
  };

  useEffect(() => {
    // Opens saved lessons without internet. The lines below clear what the earlier version of this feature stored.
    void navigator.serviceWorker?.register("/student-sw.js").catch(() => {});
    void window.caches?.delete("justprem-offline-shell-v1").catch(() => {});
    window.indexedDB?.deleteDatabase("justprem-offline-media");
    void navigator.storage?.getDirectory?.().then((dir) => dir.removeEntry("jp-offline-media-v1", { recursive: true })).catch(() => {});
  }, []);

  useEffect(() => {
    const handleSessionStorageChange = (event: StorageEvent) => {
      if (!event.key || event.key === "jp-offline-owner-scope" || event.key.includes("auth")) {
        clearStudentApiCache();
      }
    };
    window.addEventListener("storage", handleSessionStorageChange);
    return () => window.removeEventListener("storage", handleSessionStorageChange);
  }, []);

  useEffect(() => {
    // Once the open page has settled, load the other pages' data one at a time, so they open without waiting.
    if ((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData) return;
    let stopped = false;
    const timer = window.setTimeout(async () => {
      for (const { href } of [...PRIMARY_NAV_ITEMS, ...ACCOUNT_NAV_ITEMS]) {
        if (stopped) return;
        await warmStudentPage(href);
      }
    }, 1200);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      // A purchase made outside the student area must show on the next visit.
      clearStudentApiCache();
    };
  }, []);

  const markRead = async (id: string) => {
    setReadNotifIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    await studentApiFetch("/api/student/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ markNotificationReadId: id }),
    }).catch(() => {});
  };

  const firstName = useMemo(() => currentStudentName.split(" ")[0] || "Student", [currentStudentName]);
  const unreadCount = notifList.filter((n) => !n.is_read).length;

  useEffect(() => {
    if (!mobileMenuOpen && !notifOpen) return;
    const closeOverlays = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
        setNotifOpen(false);
      }
    };
    window.addEventListener("keydown", closeOverlays);
    return () => window.removeEventListener("keydown", closeOverlays);
  }, [mobileMenuOpen, notifOpen]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    mobileMenuCloseRef.current?.focus();

    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const focusable = mobileNavRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])',
      );
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    window.addEventListener("keydown", trapTab);
    return () => {
      window.removeEventListener("keydown", trapTab);
      previouslyFocused?.focus();
    };
  }, [mobileMenuOpen]);

  const isNavActive = (href: string, matchExact: boolean) => {
    if (matchExact) return pathname === href || pathname?.startsWith("/student/courses/");
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  const derivedContext = useMemo(() => {
    if (currentPageContext) return currentPageContext;
    if (pathname?.startsWith("/student/courses/")) return "Lesson Player";
    if (pathname?.startsWith("/student/kirtan-guide")) return "Kirtan Guide";
    if (pathname?.startsWith("/student/studio")) return "Practice Studio";
    if (pathname?.startsWith("/student/library")) return "Personal Library";
    if (pathname?.startsWith("/student/resources")) return "Course Resources";
    if (pathname?.startsWith("/student/progress")) return "Learning Progress";
    if (pathname?.startsWith("/student/quizzes")) return "Quizzes";
    if (pathname?.startsWith("/student/profile")) return "Profile";
    if (pathname?.startsWith("/student/settings")) return "Settings";
    if (pathname?.startsWith("/student/help")) return "Help & Support";
    return "Course Home";
  }, [currentPageContext, pathname]);

  const renderNavLink = (
    item: { label: string; href: string; icon: typeof BookOpen; matchExact: boolean },
    isMobile = false,
  ) => {
    const Icon = item.icon;
    const active = isNavActive(item.href, item.matchExact);
    const className = `group flex min-h-11 items-center rounded-md px-3 text-[13.5px] transition-colors ${
          isMobile
            ? "gap-3"
            : collapsed
              ? "justify-center"
              : "justify-center lg:justify-start lg:gap-3"
        } ${
          active
            ? "bg-[var(--jp-sidebar-active)] font-semibold text-white"
            : "text-white/75 hover:bg-white/8 hover:text-white"
        }`;
    const contents = (
      <>
        <Icon
          className={`h-[18px] w-[18px] shrink-0 ${
            active ? "text-[#E4C29F]" : "text-white/70 group-hover:text-white"
          }`}
          strokeWidth={1.7}
        />
        {isMobile ? (
          <span className="truncate">{item.label}</span>
        ) : (
          !collapsed && <span className="hidden truncate lg:inline">{item.label}</span>
        )}
      </>
    );

    const sharedProps = {
      onClick: isMobile ? () => setMobileMenuOpen(false) : undefined,
      onPointerEnter: () => void warmStudentPage(item.href),
      title: !isMobile ? item.label : undefined,
      "aria-current": active ? ("page" as const) : undefined,
      className,
    };

    // The saved page also works without internet, so it is a plain page outside the app.
    if (item.href.endsWith(".html")) return <a key={item.href} href={item.href} {...sharedProps}>{contents}</a>;
    return <Link key={item.href} href={item.href} {...sharedProps}>{contents}</Link>;
  };

  return (
    <StudentShellContext.Provider
      value={{
        themePreference,
        resolvedTheme,
        setThemePreference,
        studentMode: currentMode,
        toggleLocalMode,
        persistent: true,
        configureRoute,
      }}
    >
      <div
        data-jp-theme={resolvedTheme}
        className={`jp-student-portal transition-colors duration-200 ${oneScreen ? "h-dvh overflow-hidden" : "min-h-screen"}`}
      >
        <a
          href="#student-main"
          className="sr-only z-[100] rounded-md bg-[var(--jp-surface)] px-4 py-2 text-sm font-semibold text-[var(--jp-accent)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to main content
        </a>

        <div className={`flex w-full ${oneScreen ? "h-full" : "min-h-screen"}`}>
          {/* Tablet Compact Rail (md) & Desktop Collapsible Sidebar (lg+) */}
          <aside
            className={`sticky top-0 hidden h-dvh shrink-0 flex-col justify-between overflow-y-auto border-r border-white/10 bg-[var(--jp-sidebar)] text-[var(--jp-sidebar-text)] transition-[width] duration-200 md:flex ${
              collapsed ? "md:w-[74px]" : "md:w-[74px] lg:w-[248px]"
            }`}
          >
            <div>
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                <Link
                  href="/"
                  className={`overflow-hidden transition-opacity ${
                    collapsed ? "mx-auto" : "mx-auto flex items-center gap-2.5 lg:mx-0 lg:flex-1"
                  }`}
                >
                  <LogoHeart className="h-7 text-[#EFC9A4] lg:h-8" />
                  {collapsed ? (
                    <span className="sr-only">JustPrem</span>
                  ) : (
                    <div className="hidden lg:block">
                      <span className="block font-serif text-xl leading-none tracking-wide text-white">
                        JustPrem
                      </span>
                      <span className="mt-1 block whitespace-nowrap text-[11px] text-[#D7AC84]">
                        Sound of Devotion
                      </span>
                    </div>
                  )}
                </Link>
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
                  className="hidden rounded-md p-1.5 text-white/65 transition hover:bg-white/10 hover:text-white lg:inline-flex"
                >
                  {collapsed ? (
                    <PanelLeftOpen className="h-4 w-4" />
                  ) : (
                    <PanelLeftClose className="h-4 w-4" />
                  )}
                </button>
              </div>

              <div className="px-3 pt-5">
                {!collapsed && (
                  <p className="mb-2 hidden px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45 lg:block">
                    Learning Space
                  </p>
                )}
                <nav className="space-y-1" aria-label="Learning Navigation">
                  {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item))}
                </nav>
                <div className="mt-3 border-t border-white/10 pt-3">
                  <Link
                    href="/practice-studio"
                    title="Practice Studio"
                    className={`group flex min-h-11 items-center rounded-md px-3 text-[13.5px] text-white/75 transition-colors hover:bg-white/8 hover:text-white ${
                      collapsed ? "justify-center" : "justify-center lg:justify-start lg:gap-3"
                    }`}
                  >
                    <Compass className="h-[18px] w-[18px] shrink-0 text-[#D7AC84]" strokeWidth={1.7} />
                    {!collapsed && <span className="hidden truncate lg:inline">Practice Studio</span>}
                  </Link>
                </div>
              </div>
            </div>

            <div className="border-t border-white/10 px-3 py-4">
              {!collapsed && (
                <p className="mb-2 hidden px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45 lg:block">
                  Account
                </p>
              )}
              <nav className="space-y-1" aria-label="Account Navigation">
                {ACCOUNT_NAV_ITEMS.map((item) => renderNavLink(item))}
              </nav>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title="Sign out"
                className={`mt-2 flex min-h-11 w-full items-center rounded-md px-3 text-[13.5px] text-white/70 transition hover:bg-white/8 hover:text-white ${
                  collapsed ? "justify-center" : "justify-center lg:justify-start lg:gap-3"
                }`}
              >
                <LogOut className="h-[18px] w-[18px] shrink-0 text-white/65" strokeWidth={1.7} />
                {!collapsed && <span className="hidden lg:inline">Sign out</span>}
              </button>
            </div>
          </aside>

          {/* Main Application Frame */}
          <div className="jp-portal-main-frame flex min-w-0 flex-1 flex-col">
            {/* Unified Top Bar */}
            <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-[var(--jp-border)] bg-[var(--jp-surface)]/95 px-3.5 backdrop-blur-md sm:h-16 sm:px-6 lg:px-10">
              <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-[var(--jp-border)] text-[var(--jp-ink)] lg:hidden"
                  aria-label="Open student menu"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="student-mobile-navigation"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="truncate font-serif text-base leading-tight text-[var(--jp-ink)] sm:text-xl">
                      <span className="sm:hidden">Namaste, {firstName}</span>
                      <span className="hidden sm:inline">Welcome back, {firstName}</span>
                    </p>
                    <span className="hidden rounded-full bg-[var(--jp-surface-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--jp-muted)] md:inline-block">
                      {derivedContext}
                    </span>
                  </div>
                  <p className="hidden truncate text-xs text-[var(--jp-muted)] sm:block">
                    {currentHeaderSubtitle}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
                {/* Notification Center */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] transition hover:border-[var(--jp-accent)] sm:h-9 sm:w-9"
                    aria-label="Notifications"
                    aria-expanded={notifOpen}
                    aria-controls="student-notifications"
                  >
                    <Bell className="h-4 w-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -right-0.5 -top-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[var(--jp-copper)] text-[10px] font-semibold text-white">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {notifOpen && (
                    <div
                      id="student-notifications"
                      className="fixed left-3 right-3 top-16 z-40 rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] p-4 shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-84"
                      role="region"
                      aria-label="Notifications"
                    >
                      <div className="flex items-center justify-between border-b border-[var(--jp-border)] pb-2.5">
                        <span className="text-xs font-semibold uppercase tracking-wider text-[var(--jp-ink)]">
                          Notifications
                        </span>
                        <button
                          type="button"
                          onClick={() => setNotifOpen(false)}
                          className="text-xs text-[var(--jp-muted)] hover:text-[var(--jp-ink)]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="mt-2.5 max-h-72 space-y-2 overflow-y-auto">
                        {notifList.length === 0 ? (
                          <p className="py-5 text-center text-xs text-[var(--jp-muted)]">
                            You&apos;re all caught up.
                          </p>
                        ) : (
                          notifList.map((n) => (
                            <article
                              key={n.id}
                              className={`rounded-md border p-3 text-xs transition ${
                                n.is_read
                                  ? "border-[var(--jp-border)] opacity-75"
                                  : "border-[var(--jp-accent)]/35 bg-[var(--jp-sage)]/55"
                              }`}
                            >
                              <p className="font-semibold text-[var(--jp-ink)]">{n.title}</p>
                              <p className="mt-1 text-[var(--jp-muted)]">{n.body}</p>
                              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                                {n.href && (
                                  <Link
                                    href={n.href}
                                    onClick={() => setNotifOpen(false)}
                                    className="inline-block text-[11px] font-semibold text-[var(--jp-accent)] hover:underline"
                                  >
                                    Open →
                                  </Link>
                                )}
                                {!n.is_read && (
                                  <button
                                    type="button"
                                    onClick={() => void markRead(n.id)}
                                    className="text-[11px] font-medium text-[var(--jp-muted)] underline underline-offset-2"
                                  >
                                    Mark as read
                                  </button>
                                )}
                              </div>
                            </article>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Student Avatar Pill */}
                <Link
                  href="/student/profile"
                  className="flex min-h-9 items-center gap-2 rounded-full border border-[var(--jp-border)] bg-[var(--jp-bg)] py-1 pl-1 pr-3 transition hover:border-[var(--jp-accent)]"
                >
                  {currentAvatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={currentAvatarUrl}
                      alt={currentStudentName}
                      className="h-7 w-7 rounded-full object-cover"
                    />
                  ) : (
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[var(--jp-accent)] text-xs font-semibold text-white">
                      {firstName.slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden text-xs font-semibold text-[var(--jp-ink)] sm:inline">
                    {firstName}
                  </span>
                </Link>
              </div>
            </header>

            <main
              id="student-main"
              tabIndex={-1}
              className={
                currentFullBleed
                  ? "flex-1"
                  : oneScreen
                    ? "mx-auto min-h-0 w-full max-w-6xl flex-1 overflow-y-auto px-4 py-4 sm:px-6 lg:px-10 lg:py-6"
                  : "mx-auto w-full max-w-6xl flex-1 px-4 py-5 sm:px-6 sm:py-7 lg:px-10 lg:py-9"
              }
            >
              {children}
            </main>
          </div>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close student menu"
              className="fixed inset-0 cursor-default bg-black/50 backdrop-blur-xs"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div
              ref={mobileNavRef}
              id="student-mobile-navigation"
              className="relative z-10 flex w-[min(19rem,84vw)] flex-col justify-between overflow-y-auto bg-[var(--jp-sidebar)] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-white"
              role="dialog"
              aria-modal="true"
              aria-label="Student navigation"
            >
              <div>
                <div className="flex h-12 items-center justify-between border-b border-white/10 pb-3">
                  <LogoHeart className="mr-2.5 h-8 text-[#EFC9A4]" />
                  <div className="flex-1">
                    <span className="font-serif text-xl text-white">JustPrem</span>
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-[#D7AC84]">
                      Sound of Devotion
                    </span>
                  </div>
                  <button
                    ref={mobileMenuCloseRef}
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-md text-white/75 hover:bg-white/10"
                    aria-label="Close student menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
                <p className="mt-4 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  Learning Space
                </p>
                <nav className="mt-2 space-y-1">
                  {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item, true))}
                  <Link
                    href="/practice-studio"
                    onClick={() => setMobileMenuOpen(false)}
                    className="group flex min-h-11 items-center gap-3 rounded-md px-3 text-[13.5px] text-white/75 transition-colors hover:bg-white/8 hover:text-white"
                  >
                    <Compass className="h-[18px] w-[18px] shrink-0 text-[#D7AC84]" strokeWidth={1.7} />
                    <span className="truncate">Practice Studio</span>
                  </Link>
                </nav>
                <p className="mt-5 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  Account
                </p>
                <nav className="mt-2 space-y-1">
                  {ACCOUNT_NAV_ITEMS.map((item) => renderNavLink(item, true))}
                </nav>
              </div>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="mt-4 flex min-h-11 items-center gap-3 border-t border-white/10 pt-3 text-sm text-white/80"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Bottom App Navigation Bar (Phones only, <768px) */}
        <nav
          aria-label="Mobile quick navigation"
          className="jp-mobile-bottom-nav fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[var(--jp-border)] bg-[var(--jp-surface)]/95 pt-1 text-[11px] backdrop-blur-md md:hidden"
        >
          {[
            {
              label: "Home",
              href: "/student",
              icon: BookOpen,
              active: pathname === "/student",
            },
            {
              label: "Learn",
              href: "/student#course-curriculum",
              icon: PlayCircle,
              active: Boolean(pathname?.startsWith("/student/courses/")),
            },
            {
              label: "Kirtans",
              href: "/student/kirtan-guide",
              icon: Music,
              active: Boolean(pathname?.startsWith("/student/kirtan-guide")),
            },
            {
              label: "Library",
              href: "/student/library",
              icon: Bookmark,
              active: Boolean(pathname?.startsWith("/student/library")),
            },
            {
              label: "Profile",
              href: "/student/profile",
              icon: User,
              active: Boolean(
                pathname?.startsWith("/student/profile") ||
                  pathname?.startsWith("/student/settings"),
              ),
            },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <Link
                key={tab.label}
                href={tab.href}
                aria-current={tab.active ? "page" : undefined}
                className={`relative flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 py-1.5 transition-colors ${
                  tab.active ? "font-semibold text-[var(--jp-accent)]" : "text-[var(--jp-muted)]"
                }`}
              >
                {tab.active && (
                  <span
                    aria-hidden="true"
                    className="absolute top-0 h-0.5 w-7 rounded-full bg-[var(--jp-accent)]"
                  />
                )}
                <Icon className="h-[18px] w-[18px]" strokeWidth={tab.active ? 2 : 1.7} />
                <span className="truncate">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </StudentShellContext.Provider>
  );
}
