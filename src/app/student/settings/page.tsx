"use client";

import { FormEvent, Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  User,
  Shield,
  Sun,
  Moon,
  Monitor,
  Bell,
  Lock,
  HelpCircle,
  LogOut,
  CheckCircle2,
  Laptop,
  Smartphone,
  Tablet,
} from "lucide-react";
import {
  StudentShell,
  useStudentPortal,
  type ThemePreference,
} from "@/components/student/StudentShell";
import { DeviceLimitView, type DeviceSessionItem } from "@/components/student/DeviceLimitView";
import { lockSavedLessons } from "@/lib/student/savedLessons";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBadge,
  PortalBanner,
  PortalButton,
  PortalLoadingSkeleton,
  PortalPageHeading,
  PortalSurface,
  PortalTabs,
} from "@/components/student/PortalUI";

type SettingsTab = "account" | "devices" | "appearance" | "notifications" | "privacy" | "general";

type SettingsResponse = {
  mode: "local_preview" | "authenticated";
  profile: {
    id: string;
    fullName: string;
    email: string;
    avatarUrl: string | null;
    phone: string | null;
    country: string | null;
    preferredLanguage: "en" | "hi" | "es" | "de" | "fr";
  };
  authInfo: {
    providers: string[];
    hasGoogle: boolean;
    hasEmailPassword: boolean;
  };
  settings: {
    theme: ThemePreference;
    learning_reminders: boolean;
    course_updates: boolean;
    account_notifications: boolean;
    email_notifications: boolean;
    marketing_consent: boolean;
    deletion_requested_at: string | null;
  };
};

function AppearanceSelector({ current }: { current: ThemePreference }) {
  const { themePreference, setThemePreference } = useStudentPortal();
  const active = themePreference || current;

  const choices: Array<{ id: ThemePreference; label: string; desc: string; icon: typeof Sun }> = [
    { id: "light", label: "JustPrem Light", desc: "Clear neutral surfaces for daytime learning", icon: Sun },
    { id: "dark", label: "JustPrem Dark", desc: "A calm, high-contrast forest theme", icon: Moon },
    { id: "system", label: "System Default", desc: "Automatically matches your device appearance", icon: Monitor },
  ];

  return (
    <div className="grid gap-3.5 sm:grid-cols-3">
      {choices.map((c) => {
        const Icon = c.icon;
        const selected = active === c.id;
        return (
          <button
            key={c.id}
            type="button"
            onClick={() => void setThemePreference(c.id)}
            aria-pressed={selected}
            className={`rounded-xl border p-5 text-left transition ${
              selected
                ? "border-[var(--jp-accent)] bg-[var(--jp-sage)]/55 shadow-xs"
                : "border-[var(--jp-border)] bg-[var(--jp-bg)] hover:border-[var(--jp-accent)]/60"
            }`}
          >
            <Icon className={`h-5 w-5 ${selected ? "text-[var(--jp-accent)]" : "text-[var(--jp-muted)]"}`} />
            <p className="mt-3 text-sm font-semibold text-[var(--jp-ink)]">{c.label}</p>
            <p className="mt-1 text-xs leading-relaxed text-[var(--jp-muted)]">{c.desc}</p>
          </button>
        );
      })}
    </div>
  );
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get("tab") as SettingsTab) || "account";
  const isLimitHit = searchParams.get("limit") === "1";
  const nextAfterUnlock = searchParams.get("next") || "/student";

  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [data, setData] = useState<SettingsResponse | null>(null);
  const [devices, setDevices] = useState<DeviceSessionItem[]>([]);
  const [maxDevices, setMaxDevices] = useState<number | null>(null);
  const [securityEvents, setSecurityEvents] = useState<
    Array<{
      id: string;
      event_type: string;
      severity: string;
      lesson_id: string | null;
      ip_prefix: string | null;
      created_at: string;
    }>
  >([]);
  const [deviceBlocked, setDeviceBlocked] = useState(isLimitHit);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  // Account fields
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [language, setLanguage] = useState<"en" | "hi" | "es" | "de" | "fr">("en");

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Notifications
  const [learningReminders, setLearningReminders] = useState(true);
  const [courseUpdates, setCourseUpdates] = useState(true);
  const [accountNotifs, setAccountNotifs] = useState(true);
  const [emailNotifs, setEmailNotifs] = useState(true);

  const loadAll = useCallback(async (signal?: AbortSignal) => {
    try {
      const [settingsRes, devicesRes] = await Promise.all([
        studentApiFetch("/api/student/settings", { signal }),
        studentApiFetch("/api/student/devices", { signal }, { ttlMs: 5_000 }),
      ]);
      setErrorMsg("");

      if (devicesRes.ok) {
        const dJson = (await devicesRes.json()) as {
          devices?: DeviceSessionItem[];
          maxDevices?: number | null;
          securityEvents?: typeof securityEvents;
          currentDeviceAllowed?: boolean;
        };
        setDevices(dJson.devices ?? []);
        if (dJson.maxDevices !== undefined) setMaxDevices(dJson.maxDevices);
        if (dJson.securityEvents) setSecurityEvents(dJson.securityEvents);
        if (dJson.currentDeviceAllowed === false) {
          setDeviceBlocked(true);
          setTab("devices");
        } else if (dJson.currentDeviceAllowed === true && (dJson.maxDevices === null || !isLimitHit)) {
          setDeviceBlocked(false);
        }
      }

      if (settingsRes.status === 401) {
        router.push("/auth/login?next=/student/settings");
        return;
      }

      if (settingsRes.ok) {
        const sJson = (await settingsRes.json()) as SettingsResponse;
        setData(sJson);
        setFullName(sJson.profile.fullName || "");
        setPhone(sJson.profile.phone || "");
        setCountry(sJson.profile.country || "");
        setLanguage(sJson.profile.preferredLanguage || "en");
        setLearningReminders(sJson.settings.learning_reminders);
        setCourseUpdates(sJson.settings.course_updates);
        setAccountNotifs(sJson.settings.account_notifications);
        setEmailNotifs(sJson.settings.email_notifications);
      }
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setErrorMsg("Unable to load your settings. Please retry.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [isLimitHit, router]);

  useEffect(() => {
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadAll(controller.signal);
    return () => controller.abort();
  }, [loadAll]);

  const saveAccount = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    if (data?.mode === "local_preview") {
      setStatusMsg("Saved locally for preview. Sign in to persist account changes to Supabase.");
      return;
    }
    const res = await studentApiFetch("/api/student/profile", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fullName,
        phone: phone || null,
        country: country || null,
        preferredLanguage: language,
        profileCompleted: Boolean(fullName.trim() && country.trim()),
      }),
    });
    const json = (await res.json()) as { error?: string };
    if (!res.ok) {
      setErrorMsg(json.error || "Unable to update account details.");
      return;
    }
    setStatusMsg("Account details updated.");
    void loadAll();
  };

  const changePassword = async (e: FormEvent) => {
    e.preventDefault();
    setStatusMsg("");
    setErrorMsg("");
    const res = await studentApiFetch("/api/student/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        currentPassword: currentPassword || undefined,
        newPassword,
        confirmPassword,
      }),
    });
    const json = (await res.json()) as { error?: string; message?: string };
    if (!res.ok) {
      setErrorMsg(json.error || "Could not update password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setStatusMsg(json.message || "Password updated.");
  };

  const saveNotifications = async () => {
    setStatusMsg("");
    setErrorMsg("");
    const res = await studentApiFetch("/api/student/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        learning_reminders: learningReminders,
        course_updates: courseUpdates,
        account_notifications: accountNotifs,
        email_notifications: emailNotifs,
      }),
    });
    if (!res.ok) {
      setErrorMsg("Unable to save notification settings.");
      return;
    }
    setStatusMsg("Notification preferences saved.");
  };

  const requestDeletion = async () => {
    setStatusMsg("");
    setErrorMsg("");
    const res = await studentApiFetch("/api/student/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestAccountDeletion: true }),
    });
    if (res.ok) {
      setStatusMsg(
        "Deletion request recorded. Note: statutory purchase and invoice records are retained per accounting obligations.",
      );
      void loadAll();
    }
  };

  const revokeDevice = async (deviceSessionId: string) => {
    setStatusMsg("");
    const res = await studentApiFetch("/api/student/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_one", deviceSessionId }),
    });
    const json = (await res.json()) as { devices?: DeviceSessionItem[] };
    if (res.ok && json.devices) {
      setDevices(json.devices);
      setStatusMsg("Device signed out.");
    }
  };

  const revokeOtherDevices = async () => {
    setStatusMsg("");
    const res = await studentApiFetch("/api/student/devices", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "revoke_others" }),
    });
    const json = (await res.json()) as { devices?: DeviceSessionItem[] };
    if (res.ok && json.devices) {
      setDevices(json.devices);
      setStatusMsg("Signed out from all other devices.");
    }
  };

  const handleLogout = async () => {
    lockSavedLessons();
    await studentApiFetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
  };

  const iconForDevice = (t: DeviceSessionItem["deviceType"]) => {
    if (t === "mobile") return Smartphone;
    if (t === "tablet") return Tablet;
    return Laptop;
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: typeof User }> = [
    { id: "account", label: "Account", icon: User },
    { id: "devices", label: "Security & Devices", icon: Shield },
    { id: "appearance", label: "Appearance", icon: Sun },
    { id: "notifications", label: "Notifications", icon: Bell },
    { id: "privacy", label: "Privacy", icon: Lock },
    { id: "general", label: "General", icon: HelpCircle },
  ];

  return (
    <StudentShell
      studentName={data?.profile.fullName || "Student"}
      avatarUrl={data?.profile.avatarUrl}
      mode={data?.mode || "authenticated"}
      initialTheme={data?.settings.theme || "light"}
      pageContext="Settings"
    >
      <div className="space-y-8">
        <div className="space-y-4">
          <PortalPageHeading
            eyebrow="Preferences, Security & Devices"
            title="Settings"
            description="Manage your account details, active devices, appearance theme, notifications, and privacy controls."
          />

          {!deviceBlocked && (
            <PortalTabs
              ariaLabel="Settings sections"
              activeId={tab}
              onChange={(nextTab) => setTab(nextTab)}
              tabs={tabs.map((t) => {
                const Icon = t.icon;
                return { id: t.id, label: t.label, icon: <Icon className="h-4 w-4" /> };
              })}
            />
          )}
        </div>

        {deviceBlocked ? (
          <DeviceLimitView
            initialDevices={devices}
            maxDevices={maxDevices}
            loading={loading}
            nextPath={nextAfterUnlock}
            onDevicesChange={setDevices}
            onUnlocked={() => {
              setDeviceBlocked(false);
              void loadAll();
            }}
          />
        ) : (
          <div className="space-y-6">
            {statusMsg && (
              <PortalBanner tone="success" icon={<CheckCircle2 className="h-4 w-4 text-[var(--jp-accent)]" />}>
                {statusMsg}
              </PortalBanner>
            )}
            {errorMsg && <PortalBanner tone="danger">{errorMsg}</PortalBanner>}

            {loading ? (
              <PortalLoadingSkeleton rows={3} />
            ) : (
              <>
                {tab === "account" && (
                  <PortalSurface className="p-6 sm:p-8">
                    <form onSubmit={(e) => void saveAccount(e)} className="space-y-5">
                      <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Account Details</h2>
                      <div className="grid gap-4 sm:grid-cols-2">
                        <label className="text-sm font-semibold text-[var(--jp-ink)]">
                          Full Name
                          <input
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="text-sm font-semibold text-[var(--jp-ink)]">
                          Verified Email
                          <input
                            value={data?.profile.email || ""}
                            disabled
                            className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-surface-soft)] px-3 py-2 text-sm font-normal opacity-75"
                          />
                        </label>
                        <label className="text-sm font-semibold text-[var(--jp-ink)]">
                          Phone Number
                          <input
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="text-sm font-semibold text-[var(--jp-ink)]">
                          Country
                          <input
                            value={country}
                            onChange={(e) => setCountry(e.target.value)}
                            className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="text-sm font-semibold text-[var(--jp-ink)]">
                          Preferred Language
                          <select
                            value={language}
                            onChange={(e) => setLanguage(e.target.value as "en" | "hi" | "es" | "de" | "fr")}
                            className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                          >
                            <option value="en">English (en)</option>
                            <option value="hi">Hindi (hi)</option>
                            <option value="es">Spanish (es)</option>
                            <option value="de">German (de)</option>
                            <option value="fr">French (fr)</option>
                          </select>
                        </label>
                      </div>
                      <p className="text-xs text-[var(--jp-muted)]">
                        Update profile photo from{" "}
                        <Link href="/student/profile" className="font-semibold text-[var(--jp-copper-ink)] hover:underline">
                          Profile
                        </Link>
                        . Email changes require re-verification.
                      </p>
                      <PortalButton type="submit" variant="primary">
                        Save Account Settings
                      </PortalButton>
                    </form>
                  </PortalSurface>
                )}

                {tab === "devices" && (
                  <div className="space-y-6">
                    <PortalSurface as="section" className="overflow-hidden">
                      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--jp-border)] p-6">
                        <div>
                          <p className="jp-page-eyebrow">
                            {maxDevices === null
                              ? "Multi-Device Access Enabled"
                              : `Maximum ${maxDevices} Active Devices`}
                          </p>
                          <h2 className="mt-1 font-serif text-2xl text-[var(--jp-ink)]">Active Devices</h2>
                        </div>
                        <PortalButton variant="secondary" size="sm" onClick={() => void revokeOtherDevices()}>
                          Sign Out All Other Devices
                        </PortalButton>
                      </div>

                      <div className="divide-y divide-[var(--jp-border)]">
                        {devices
                          .filter((d) => d.status === "active")
                          .map((d) => {
                            const Icon = iconForDevice(d.deviceType);
                            return (
                              <div
                                key={d.id}
                                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 text-sm"
                              >
                                <div className="flex items-start gap-3.5">
                                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--jp-accent)]" />
                                  <div>
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="font-semibold text-[var(--jp-ink)]">{d.deviceName}</p>
                                      {d.isCurrentDevice && <PortalBadge variant="sage">This Device</PortalBadge>}
                                    </div>
                                    <p className="mt-0.5 text-xs text-[var(--jp-muted)]">
                                      {d.browser} · {d.operatingSystem} · {d.locationHint} · Last active{" "}
                                      {new Date(d.lastActiveAt).toLocaleString()}
                                    </p>
                                  </div>
                                </div>
                                {!d.isCurrentDevice && (
                                  <PortalButton variant="copper" size="sm" onClick={() => void revokeDevice(d.id)}>
                                    Sign Out Device
                                  </PortalButton>
                                )}
                              </div>
                            );
                          })}
                      </div>
                    </PortalSurface>

                    {securityEvents.length > 0 && (
                      <PortalSurface as="section" className="overflow-hidden">
                        <div className="border-b border-[var(--jp-border)] p-6">
                          <p className="jp-page-eyebrow">Account Protection Activity</p>
                          <h2 className="mt-1 font-serif text-xl text-[var(--jp-ink)]">
                            Recent Streaming Security Events
                          </h2>
                        </div>
                        <div className="divide-y divide-[var(--jp-border)] text-xs">
                          {securityEvents.map((ev) => (
                            <div
                              key={ev.id}
                              className="flex flex-wrap items-center justify-between gap-2 px-6 py-3.5"
                            >
                              <div>
                                <span className="font-semibold capitalize text-[var(--jp-ink)]">
                                  {ev.event_type.replace(/_/g, " ")}
                                </span>
                                {ev.lesson_id && (
                                  <span className="jp-notation ml-2 text-[var(--jp-muted)]">· Lesson {ev.lesson_id}</span>
                                )}
                                {ev.ip_prefix && (
                                  <span className="jp-notation ml-2 text-[var(--jp-muted)]">· Network {ev.ip_prefix}</span>
                                )}
                              </div>
                              <span className="text-[var(--jp-muted)]">
                                {new Date(ev.created_at).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      </PortalSurface>
                    )}

                    <PortalSurface className="p-6 sm:p-8">
                      <form onSubmit={(e) => void changePassword(e)} className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Password &amp; Recovery</h2>
                          <Link href="/auth/forgot-password" className="text-xs font-semibold text-[var(--jp-copper-ink)] hover:underline">
                            Forgot / Reset Password via Email →
                          </Link>
                        </div>
                        <div className="grid gap-4 sm:grid-cols-3">
                          {data?.authInfo.hasEmailPassword && (
                            <label className="text-xs font-semibold text-[var(--jp-ink)]">
                              Current Password
                              <input
                                type="password"
                                value={currentPassword}
                                onChange={(e) => setCurrentPassword(e.target.value)}
                                className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                              />
                            </label>
                          )}
                          <label className="text-xs font-semibold text-[var(--jp-ink)]">
                            New Password
                            <input
                              type="password"
                              required
                              value={newPassword}
                              onChange={(e) => setNewPassword(e.target.value)}
                              className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                            />
                          </label>
                          <label className="text-xs font-semibold text-[var(--jp-ink)]">
                            Confirm Password
                            <input
                              type="password"
                              required
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                            />
                          </label>
                        </div>
                        <PortalButton type="submit" variant="primary">
                          Update Password
                        </PortalButton>
                      </form>
                    </PortalSurface>
                  </div>
                )}

                {tab === "appearance" && (
                  <PortalSurface className="space-y-5 p-6 sm:p-8">
                    <div>
                      <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Theme Preference</h2>
                      <p className="mt-1.5 text-sm text-[var(--jp-muted)]">
                        Applies seamlessly across your Dashboard, Curriculum, Lesson Player, Practice Studio, and Settings.
                      </p>
                    </div>
                    <AppearanceSelector current={data?.settings.theme || "light"} />
                  </PortalSurface>
                )}

                {tab === "notifications" && (
                  <PortalSurface className="space-y-5 p-6 sm:p-8">
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Notification Preferences</h2>
                    <div className="divide-y divide-[var(--jp-border)] border-t border-[var(--jp-border)] text-sm">
                      {[
                        { label: "Learning & practice reminders", val: learningReminders, set: setLearningReminders },
                        { label: "Course & curriculum updates", val: courseUpdates, set: setCourseUpdates },
                        { label: "Security & active device alerts", val: accountNotifs, set: setAccountNotifs },
                        { label: "Essential email notifications", val: emailNotifs, set: setEmailNotifs },
                      ].map((item) => (
                        <label key={item.label} className="flex cursor-pointer items-center justify-between gap-4 py-4">
                          <span className="font-medium text-[var(--jp-ink)]">{item.label}</span>
                          <input
                            type="checkbox"
                            checked={item.val}
                            onChange={(e) => item.set(e.target.checked)}
                            className="h-4 w-4 accent-[var(--jp-accent)]"
                          />
                        </label>
                      ))}
                    </div>
                    <PortalButton variant="primary" onClick={() => void saveNotifications()}>
                      Save Preferences
                    </PortalButton>
                  </PortalSurface>
                )}

                {tab === "privacy" && (
                  <PortalSurface className="space-y-5 p-6 sm:p-8">
                    <div>
                      <h2 className="font-serif text-2xl text-[var(--jp-ink)]">Privacy &amp; Data Rights</h2>
                      <p className="mt-2 text-sm leading-relaxed text-[var(--jp-muted)]">
                        Your account email, student profile, progress, quiz attempts, and device session records remain private to your student account.
                      </p>
                    </div>
                    <div className="border-t border-[var(--jp-border)] pt-5">
                      <p className="text-sm font-semibold text-[var(--jp-ink)]">Account Deletion &amp; Legal Retention</p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[var(--jp-muted)]">
                        Requesting deletion schedules removal of your learning account data while preserving tax invoices and statutory purchase records required by accounting laws.
                      </p>
                      <PortalButton
                        variant="copper"
                        size="sm"
                        className="mt-4"
                        onClick={() => void requestDeletion()}
                      >
                        {data?.settings.deletion_requested_at
                          ? `Deletion Requested (${new Date(data.settings.deletion_requested_at).toLocaleDateString()})`
                          : "Request Account Deletion"}
                      </PortalButton>
                    </div>
                  </PortalSurface>
                )}

                {tab === "general" && (
                  <PortalSurface className="space-y-4 p-6 sm:p-8">
                    <h2 className="font-serif text-2xl text-[var(--jp-ink)]">General &amp; Policies</h2>
                    <div className="flex flex-col gap-3 pt-1 text-sm">
                      <Link href="/student/help" className="font-semibold text-[var(--jp-accent)] hover:underline">
                        Help &amp; Support Center →
                      </Link>
                      <Link href="/harmonium-purchase-terms" className="font-semibold text-[var(--jp-accent)] hover:underline">
                        Terms &amp; Conditions →
                      </Link>
                    </div>
                    <div className="border-t border-[var(--jp-border)] pt-4">
                      <PortalButton variant="secondary" onClick={() => void handleLogout()}>
                        <LogOut className="h-4 w-4" />
                        Sign Out From This Device
                      </PortalButton>
                    </div>
                  </PortalSurface>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </StudentShell>
  );
}

export default function StudentSettingsPage() {
  return (
    <Suspense
      fallback={
        <div className="jp-student-portal min-h-screen bg-[var(--jp-bg)] p-6 sm:p-10">
          <div className="mx-auto max-w-6xl">
            <PortalLoadingSkeleton rows={3} />
          </div>
        </div>
      }
    >
      <SettingsContent />
    </Suspense>
  );
}
