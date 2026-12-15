"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HardDriveDownload, Upload } from "lucide-react";
import { StudentShell } from "@/components/student/StudentShell";
import { studentApiFetch } from "@/lib/student/clientDataCache";
import {
  PortalBanner,
  PortalButton,
  PortalLoadingSkeleton,
  PortalLinkButton,
  PortalPageHeading,
  PortalSurface,
} from "@/components/student/PortalUI";

type StudentProfileResponse = {
  profile: {
    id: string;
    full_name: string;
    email: string;
    avatar_url: string | null;
    phone: string | null;
    country: string | null;
    preferred_language: "en" | "hi" | "es" | "de" | "fr";
    profile_completed: boolean;
  };
  roles: string[];
  auth: {
    providers: string[];
    hasGoogle: boolean;
    hasEmailPassword: boolean;
    emailVerified: boolean;
  };
  enrollments: Array<{ id: string; course_id: string; status: string; enrolled_at: string }>;
};

export default function StudentProfilePage() {
  const router = useRouter();
  const [data, setData] = useState<StudentProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [country, setCountry] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<"en" | "hi" | "es" | "de" | "fr">("en");

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const loadProfile = useCallback(async (signal?: AbortSignal) => {
    try {
      const response = await studentApiFetch("/api/student/profile", { signal }, { ttlMs: 45_000 });
      if (response.status === 401) {
        const previewRes = await studentApiFetch("/api/student/settings", { signal }, { ttlMs: 45_000 });
        if (previewRes.ok) {
          const previewJson = await previewRes.json();
          if (previewJson.mode === "local_preview" && previewJson.profile) {
            setData({
              profile: {
                id: previewJson.profile.id,
                full_name: previewJson.profile.fullName,
                email: previewJson.profile.email,
                avatar_url: previewJson.profile.avatarUrl,
                phone: previewJson.profile.phone,
                country: previewJson.profile.country,
                preferred_language: previewJson.profile.preferredLanguage,
                profile_completed: true,
              },
              roles: ["student"],
              auth: previewJson.authInfo,
              enrollments: [
                {
                  id: "local-preview",
                  course_id: "recorded-bhakti-foundation",
                  status: "active",
                  enrolled_at: new Date().toISOString(),
                },
              ],
            });
            setFullName(previewJson.profile.fullName || "");
            setPhone(previewJson.profile.phone || "");
            setCountry(previewJson.profile.country || "");
            setPreferredLanguage(previewJson.profile.preferredLanguage || "en");
            return;
          }
        }
        router.push("/auth/login?next=/student/profile");
        return;
      }
      const payload = (await response.json()) as StudentProfileResponse & { error?: string };
      if (!response.ok || !payload.profile) {
        setError(payload.error || "Unable to load profile.");
        return;
      }
      setData(payload);
      setFullName(payload.profile.full_name || "");
      setPhone(payload.profile.phone || "");
      setCountry(payload.profile.country || "");
      setPreferredLanguage(payload.profile.preferred_language || "en");
    } catch (cause) {
      if (signal?.aborted || (cause instanceof DOMException && cause.name === "AbortError")) return;
      setError("Unable to load student profile.");
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    // Initial profile hydration is an asynchronous request; updates occur after its response.
    const controller = new AbortController();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadProfile(controller.signal);
    return () => controller.abort();
  }, [loadProfile]);

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setStatus("");
    setSaving(true);
    try {
      const response = await studentApiFetch("/api/student/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fullName,
          phone: phone || null,
          country: country || null,
          preferredLanguage,
          profileCompleted: Boolean(fullName.trim() && country.trim()),
        }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error || "Could not update profile.");
        return;
      }
      setStatus("Student profile updated.");
      await loadProfile();
    } catch {
      setError("Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    setError("");
    setStatus("");
    setUploadingPhoto(true);
    try {
      const formData = new FormData();
      formData.append("avatar", file);
      const response = await studentApiFetch("/api/student/avatar", { method: "POST", body: formData });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) {
        setError(result.error || "Could not upload profile photo.");
        return;
      }
      setStatus("Profile photo updated.");
      await loadProfile();
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setStatus("");
    const response = await studentApiFetch("/api/student/change-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ currentPassword: currentPassword || undefined, newPassword, confirmPassword }),
    });
    const result = (await response.json()) as { error?: string; message?: string };
    if (!response.ok) {
      setError(result.error || "Could not update password.");
      return;
    }
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    setStatus(result.message || "Password saved.");
    await loadProfile();
  };

  const handleLinkGoogle = async () => {
    setError("");
    const response = await fetch("/api/auth/google", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ link: true, next: "/student/profile" }),
    });
    const result = (await response.json()) as { url?: string; error?: string };
    if (!response.ok || !result.url) {
      setError(result.error || "Could not start Google linking.");
      return;
    }
    window.location.href = result.url;
  };

  const handleSignOut = async () => {
    window.localStorage.removeItem("jp-offline-owner-scope");
    await studentApiFetch("/api/auth/logout", { method: "POST" });
    router.push("/auth/login");
    router.refresh();
  };

  if (loading) {
    return (
      <StudentShell studentName="Student" pageContext="Profile">
        <PortalLoadingSkeleton rows={3} />
      </StudentShell>
    );
  }

  return (
    <StudentShell
      studentName={data?.profile.full_name || "Student"}
      avatarUrl={data?.profile.avatar_url}
      mode={data?.enrollments[0]?.id === "local-preview" ? "local_preview" : "authenticated"}
      pageContext="Profile"
    >
      <div className="mx-auto max-w-3xl space-y-8">
        <PortalPageHeading
          eyebrow="Your Account"
          title={data?.profile.full_name || "Student Profile"}
          description={data?.profile.email ? `Signed in as ${data.profile.email}` : undefined}
          actions={
            <PortalButton variant="secondary" onClick={() => void handleSignOut()}>
              Sign Out
            </PortalButton>
          }
        />

        <PortalSurface className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3">
            <HardDriveDownload className="mt-1 h-5 w-5 shrink-0 text-[var(--jp-accent)]" />
            <div>
              <h2 className="font-semibold text-[var(--jp-ink)]">Offline course downloads</h2>
              <p className="mt-1 text-sm text-[var(--jp-muted)]">Manage classes encrypted and saved in this browser on this device.</p>
            </div>
          </div>
          <PortalLinkButton href="/student/offline-downloads" variant="secondary" size="sm">
            View saved classes
          </PortalLinkButton>
        </PortalSurface>

        {error && <PortalBanner tone="danger">{error}</PortalBanner>}
        {status && <PortalBanner tone="success">{status}</PortalBanner>}

        {/* Profile Photo */}
        <PortalSurface as="section" className="p-6 sm:p-8">
          <h2 className="font-serif text-xl text-[var(--jp-ink)]">Profile Photo</h2>
          <div className="mt-4 flex flex-wrap items-center gap-5">
            {data?.profile.avatar_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={data.profile.avatar_url}
                alt="Profile"
                className="h-16 w-16 rounded-full border border-[var(--jp-border)] object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[var(--jp-sage)] font-serif text-2xl text-[var(--jp-accent)]">
                {(fullName || "S").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="space-y-1.5">
              <label className="jp-button jp-button--secondary jp-button--sm cursor-pointer">
                <Upload className="h-3.5 w-3.5 text-[var(--jp-copper-ink)]" />
                {uploadingPhoto ? "Uploading..." : "Upload new photo"}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleAvatarUpload(e.target.files?.[0])}
                  className="sr-only"
                />
              </label>
              <p className="text-xs text-[var(--jp-muted)]">JPG, PNG or WebP recommended.</p>
            </div>
          </div>
        </PortalSurface>

        {/* Personal Details */}
        <PortalSurface className="p-6 sm:p-8">
          <form onSubmit={(e) => void handleSaveProfile(e)} className="space-y-5">
            <h2 className="font-serif text-xl text-[var(--jp-ink)]">Personal Details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm font-semibold text-[var(--jp-ink)]">
                Full Name
                <input
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                  className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                />
              </label>
              <label className="text-sm font-semibold text-[var(--jp-ink)]">
                Phone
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
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value as "en" | "hi" | "es" | "de" | "fr")}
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
            <PortalButton type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Profile"}
            </PortalButton>
          </form>
        </PortalSurface>

        {/* Sign-in & Password */}
        <PortalSurface as="section" className="space-y-5 p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl text-[var(--jp-ink)]">Sign-In Methods &amp; Password</h2>
              <p className="mt-1 text-xs text-[var(--jp-muted)]">
                Connected providers: <strong className="text-[var(--jp-ink)]">{data?.auth.providers.join(", ") || "email"}</strong>
              </p>
            </div>
            {!data?.auth.hasGoogle && (
              <PortalButton type="button" variant="secondary" size="sm" onClick={() => void handleLinkGoogle()}>
                Link Google Account
              </PortalButton>
            )}
          </div>

          <form onSubmit={(e) => void handlePasswordSubmit(e)} className="grid gap-4 border-t border-[var(--jp-border)] pt-5 sm:grid-cols-3">
            {data?.auth.hasEmailPassword && (
              <label className="text-xs font-semibold text-[var(--jp-ink)]">
                Current Password
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="mt-1.5 w-full border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 py-2 text-sm font-normal"
                />
              </label>
            )}
            <label className="text-xs font-semibold text-[var(--jp-ink)]">
              {data?.auth.hasEmailPassword ? "New Password" : "Create Password"}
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
            <div className="sm:col-span-3">
              <PortalButton type="submit">
                {data?.auth.hasEmailPassword ? "Change Password" : "Add Email Password"}
              </PortalButton>
            </div>
          </form>
        </PortalSurface>
      </div>
    </StudentShell>
  );
}
