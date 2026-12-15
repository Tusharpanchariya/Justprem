"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { clearStudentApiCache, studentApiFetch } from "@/lib/student/clientDataCache";
import {
  BookOpen,
  Bookmark,
  Music,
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
  Eye,
  ShieldCheck,
  HardDriveDownload,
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
  studentMode: "local_preview",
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
] as const;

const ACCOUNT_NAV_ITEMS = [
  { label: "Profile", href: "/student/profile", icon: User, matchExact: false },
  { label: "Offline Downloads", href: "/student/offline-downloads", icon: HardDriveDownload, matchExact: false },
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
  mode = "local_preview",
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
  const currentMode = routeConfig.mode ?? "local_preview";
  const currentNotifications = routeConfig.notifications ?? EMPTY_NOTIFICATIONS;
  const currentHeaderSubtitle = routeConfig.headerSubtitle ?? "Continue your musical journey with devotion.";
  const currentPageContext = routeConfig.pageContext;
  const currentFullBleed = routeConfig.fullBleed ?? false;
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
    window.localStorage.removeItem("jp-offline-owner-scope");
    clearStudentApiCache();
    await studentApiFetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
    router.refresh();
  };

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/offline-sw.js", { scope: "/" }).catch(() => {
      // Offline downloads still work from this page; the service worker only adds offline navigation.
    });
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
    const className = `group flex h-10 items-center rounded-md px-3 text-[13.5px] transition-colors ${
          !isMobile && collapsed ? "justify-center" : "gap-3"
        } ${
          active
            ? "bg-[var(--jp-sidebar-active)] font-semibold text-white"
            : "text-white/75 hover:bg-white/8 hover:text-white"
        }`;
    const contents = (
      <>
        <Icon
          className={`h-[17px] w-[17px] shrink-0 ${
            active ? "text-[#E4C29F]" : "text-white/70 group-hover:text-white"
          }`}
          strokeWidth={1.7}
        />
        {(isMobile || !collapsed) && <span className="truncate">{item.label}</span>}
      </>
    );

    const sharedProps = {
      onClick: isMobile ? () => setMobileMenuOpen(false) : undefined,
      title: !isMobile && collapsed ? item.label : undefined,
      "aria-current": active ? ("page" as const) : undefined,
      className,
    };

    // A full navigation lets the service worker show the static offline library
    // when the app shell cannot reach the network.
    const handleClick = (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (isMobile) setMobileMenuOpen(false);
      // Keep offline fallback support while using App Router navigation whenever connected.
      if (item.href === "/student/offline-downloads" && !navigator.onLine) {
        event.preventDefault();
        window.location.assign(item.href);
      }
    };
    return <Link key={item.href} href={item.href} {...sharedProps} onClick={handleClick}>{contents}</Link>;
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
        className="jp-student-portal min-h-screen transition-colors duration-200"
      >
        <a
          href="#student-main"
          className="sr-only z-[100] rounded-md bg-[var(--jp-surface)] px-4 py-2 text-sm font-semibold text-[var(--jp-accent)] focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
        >
          Skip to main content
        </a>

        {currentMode === "local_preview" && (
          <div className="border-b border-[var(--jp-copper)]/25 bg-[var(--jp-surface-soft)] px-4 py-1.5 text-xs text-[var(--jp-ink)]">
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Eye className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                <span>
                  <strong>Local Preview</strong> — Course &amp; Kirtan Guide unlocked without sign-in.
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Link href="/auth/login" className="font-semibold text-[var(--jp-copper-ink)] hover:underline">
                  Test Login
                </Link>
                <button
                  type="button"
                  onClick={() => void toggleLocalMode()}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--jp-border)] bg-[var(--jp-surface)] px-2.5 py-0.5 text-[11px] font-medium hover:border-[var(--jp-accent)]"
                >
                  <ShieldCheck className="h-3 w-3" />
                  Strict Auth Test
                </button>
              </div>
            </div>
          </div>
        )}

        <div className="flex min-h-screen w-full">
          {/* Desktop Unified Collapsible Sidebar */}
          <aside
            className={`hidden shrink-0 flex-col justify-between border-r border-white/10 bg-[var(--jp-sidebar)] text-[var(--jp-sidebar-text)] transition-[width] duration-200 lg:flex ${
              collapsed ? "w-[74px]" : "w-[248px]"
            }`}
          >
            <div>
              <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
                <Link
                  href="/"
                  className={`overflow-hidden transition-opacity ${collapsed ? "w-8" : "flex-1"}`}
                >
                  {collapsed ? (
                    <span className="font-serif text-xl text-white">JP</span>
                  ) : (
                    <div>
                      <span className="block font-serif text-xl leading-none tracking-wide text-white">
                        JustPrem
                      </span>
                      <span className="mt-1 block text-[10px] uppercase tracking-[0.22em] text-[#D7AC84]">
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
                  className="rounded-md p-1.5 text-white/65 transition hover:bg-white/10 hover:text-white"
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
                  <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                    Learning Space
                  </p>
                )}
                <nav className="space-y-1" aria-label="Learning Navigation">
                  {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item))}
                </nav>
              </div>
            </div>

            <div className="border-t border-white/10 px-3 py-4">
              {!collapsed && (
                <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.18em] text-white/45">
                  Account
                </p>
              )}
              <nav className="space-y-1" aria-label="Account Navigation">
                {ACCOUNT_NAV_ITEMS.map((item) => renderNavLink(item))}
              </nav>
              <button
                type="button"
                onClick={() => void handleLogout()}
                title={collapsed ? "Sign out" : undefined}
                className={`mt-2 flex h-10 w-full items-center rounded-md px-3 text-[13.5px] text-white/70 transition hover:bg-white/8 hover:text-white ${
                  collapsed ? "justify-center" : "gap-3"
                }`}
              >
                <LogOut className="h-[17px] w-[17px] shrink-0 text-white/65" strokeWidth={1.7} />
                {!collapsed && <span>Sign out</span>}
              </button>
            </div>
          </aside>

          {/* Main Application Frame */}
          <div className="flex min-w-0 flex-1 flex-col pb-20 lg:pb-0">
            {/* Unified Top Bar */}
            <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[var(--jp-border)] bg-[var(--jp-surface)]/92 px-4 backdrop-blur-md sm:px-6 lg:px-10">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="rounded-md border border-[var(--jp-border)] p-2 text-[var(--jp-ink)] lg:hidden"
                  aria-label="Open student menu"
                  aria-expanded={mobileMenuOpen}
                  aria-controls="student-mobile-navigation"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <p className="truncate font-serif text-lg leading-tight text-[var(--jp-ink)] sm:text-xl">
                      Welcome back, {firstName}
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

              <div className="flex items-center gap-2.5">
                {/* Notification Center */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setNotifOpen((prev) => !prev)}
                    className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[var(--jp-border)] bg-[var(--jp-bg)] text-[var(--jp-ink)] transition hover:border-[var(--jp-accent)]"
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
                      className="absolute right-0 mt-2 w-[min(21rem,calc(100vw-2rem))] rounded-xl border border-[var(--jp-border)] bg-[var(--jp-surface)] p-4 shadow-xl"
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
                  : "mx-auto w-full max-w-6xl flex-1 px-4 py-7 sm:px-6 lg:px-10 lg:py-10"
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
              className="relative z-10 flex w-72 flex-col justify-between overflow-y-auto bg-[var(--jp-sidebar)] p-5 text-white"
              role="dialog"
              aria-modal="true"
              aria-label="Student navigation"
            >
              <div>
                <div className="flex h-12 items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <span className="font-serif text-xl text-white">JustPrem</span>
                    <span className="block text-[10px] uppercase tracking-[0.2em] text-[#D7AC84]">
                      Sound of Devotion
                    </span>
                  </div>
                  <button
                    ref={mobileMenuCloseRef}
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-md p-1.5 text-white/75 hover:bg-white/10"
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
                className="mt-4 flex h-10 items-center gap-3 border-t border-white/10 pt-3 text-sm text-white/80"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        )}

        {/* Mobile Bottom Quick Bar */}
        <nav
          aria-label="Mobile quick navigation"
          className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-[var(--jp-border)] bg-[var(--jp-surface)]/95 py-1 text-[11px] backdrop-blur-md lg:hidden"
        >
          <Link
            href="/student"
            aria-current={pathname === "/student" || pathname?.startsWith("/student/courses/") ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 py-1 ${
              pathname === "/student" || pathname?.startsWith("/student/courses/")
                ? "font-semibold text-[var(--jp-accent)]"
                : "text-[var(--jp-muted)]"
            }`}
          >
            <BookOpen className="h-4 w-4" />
            <span>Course</span>
          </Link>
          <Link
            href="/student/kirtan-guide"
            aria-current={pathname?.startsWith("/student/kirtan-guide") ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 py-1 ${
              pathname?.startsWith("/student/kirtan-guide")
                ? "font-semibold text-[var(--jp-accent)]"
                : "text-[var(--jp-muted)]"
            }`}
          >
            <Music className="h-4 w-4" />
            <span>Kirtans</span>
          </Link>
          <Link
            href="/student/library"
            aria-current={pathname?.startsWith("/student/library") ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 py-1 ${
              pathname?.startsWith("/student/library")
                ? "font-semibold text-[var(--jp-accent)]"
                : "text-[var(--jp-muted)]"
            }`}
          >
            <Bookmark className="h-4 w-4" />
            <span>Library</span>
          </Link>
          <Link
            href="/student/progress"
            aria-current={pathname === "/student/progress" ? "page" : undefined}
            className={`flex min-h-12 flex-col items-center justify-center gap-0.5 py-1 ${
              pathname === "/student/progress"
                ? "font-semibold text-[var(--jp-accent)]"
                : "text-[var(--jp-muted)]"
            }`}
          >
            <TrendingUp className="h-4 w-4" />
            <span>Progress</span>
          </Link>
        </nav>
      </div>
    </StudentShellContext.Provider>
  );
}
