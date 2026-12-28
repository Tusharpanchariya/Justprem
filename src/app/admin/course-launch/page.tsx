"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Download, Lock, Mail, RefreshCw, Send } from "lucide-react";

type RegistrationItem = {
  id: string;
  course_id: string;
  course_name: string;
  full_name: string;
  email: string;
  phone: string | null;
  experience_note?: string | null;
  confirmation_sent_at?: string | null;
  launch_notified_at?: string | null;
  created_at: string;
};

type Payload = {
  summary: {
    total: number;
    notifiedCount: number;
    unnotifiedCount: number;
  };
  registrations: RegistrationItem[];
  adminEmail: string;
};

const TOKEN_STORAGE_KEY = "jp_admin_resources_token";

export default function AdminCourseLaunchPage() {
  const [adminToken, setAdminToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authNeeded, setAuthNeeded] = useState(false);

  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [courseFilter, setCourseFilter] = useState("all");

  // Launch Email Composer
  const [launchCourseId, setLaunchCourseId] = useState("recorded-bhakti-foundation");
  const [launchSubject, setLaunchSubject] = useState("Now Live: Awakening, JustPrem Level 1");
  const [launchHeadline, setLaunchHeadline] = useState("The JustPrem Harmonium Course is officially live.");
  const [launchMessage, setLaunchMessage] = useState(
    "Thank you for registering your interest with JustPrem Academy. Enrollment is now officially open for our Harmonium Course, including all step-by-step video modules and study PDFs.",
  );
  const [courseUrl, setCourseUrl] = useState("https://justpremstore.shop/sound-of-devotion/recorded-foundation");
  const [testEmail, setTestEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");

  const authHeaders = useCallback(
    (tokenOverride?: string): HeadersInit => {
      let saved = "";
      try {
        saved = typeof window !== "undefined" ? window.sessionStorage.getItem(TOKEN_STORAGE_KEY) || "" : "";
      } catch {
        saved = "";
      }
      const token = (tokenOverride ?? (adminToken || saved)).trim();
      return token ? { Authorization: `Bearer ${token}` } : {};
    },
    [adminToken],
  );

  const loadRegistrations = useCallback(
    async (tokenOverride?: string) => {
      setLoading(true);
      setStatusErr("");
      try {
        const res = await fetch(`/api/admin/course-launch?courseId=${encodeURIComponent(courseFilter)}`, {
          headers: authHeaders(tokenOverride),
          cache: "no-store",
        });
        if (res.status === 401 || res.status === 403) {
          setAuthNeeded(true);
          setPayload(null);
          return;
        }
        const data = (await res.json()) as Payload & { error?: string };
        if (!res.ok) {
          setStatusErr(data.error || "Could not load registrations.");
          return;
        }
        setAuthNeeded(false);
        setPayload(data);
        setTestEmail((prev) => prev || data.adminEmail || "");
      } catch {
        setStatusErr("Network error loading course registrations.");
      } finally {
        setLoading(false);
      }
    },
    [authHeaders, courseFilter],
  );

  useEffect(() => {
    let active = true;
    fetch(`/api/admin/course-launch?courseId=${encodeURIComponent(courseFilter)}`, {
      headers: authHeaders(),
      cache: "no-store",
    })
      .then(async (res) => {
        if (!active) return;
        if (res.status === 401 || res.status === 403) {
          setAuthNeeded(true);
          setPayload(null);
          return;
        }
        const data = (await res.json()) as Payload & { error?: string };
        if (!res.ok) {
          setStatusErr(data.error || "Could not load registrations.");
          return;
        }
        setAuthNeeded(false);
        setPayload(data);
        setTestEmail((prev) => prev || data.adminEmail || "");
      })
      .catch(() => {
        if (active) setStatusErr("Network error loading course registrations.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authHeaders, courseFilter]);

  const handleTokenSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = tokenInput.trim();
    if (!trimmed) return;
    setAdminToken(trimmed);
    try {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, trimmed);
    } catch {
      // ignore
    }
    await loadRegistrations(trimmed);
  };

  const handleSendTest = async () => {
    setSending(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      const res = await fetch("/api/admin/course-launch", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "test",
          courseId: launchCourseId,
          launchSubject,
          launchHeadline,
          launchMessage,
          courseUrl,
          testEmail,
        }),
      });
      const data = (await res.json()) as { sentTo?: string; error?: string };
      if (!res.ok) {
        setStatusErr(data.error || "Failed to send preview email.");
        return;
      }
      setStatusMsg(`Test launch email sent to ${data.sentTo}.`);
    } catch {
      setStatusErr("Network error sending preview email.");
    } finally {
      setSending(false);
    }
  };

  const handleNotifyAll = async () => {
    const pendingCount = (payload?.registrations ?? []).filter(
      (r) => !r.launch_notified_at && (launchCourseId === "all" || r.course_id === launchCourseId),
    ).length;

    if (pendingCount === 0) {
      setStatusMsg("All matching subscribers have already been notified.");
      return;
    }

    if (!window.confirm(`Send launch notification email to ${pendingCount} registered student(s) now?`)) {
      return;
    }

    setSending(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      const res = await fetch("/api/admin/course-launch", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({
          action: "launch_notify",
          courseId: launchCourseId,
          launchSubject,
          launchHeadline,
          launchMessage,
          courseUrl,
        }),
      });
      const data = (await res.json()) as {
        sentCount?: number;
        failedCount?: number;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setStatusErr(data.error || "Failed to send launch notifications.");
        return;
      }
      setStatusMsg(
        data.message ||
          `Sent ${data.sentCount ?? 0} launch email(s)${data.failedCount ? ` (${data.failedCount} failed)` : ""}.`,
      );
      await loadRegistrations();
    } catch {
      setStatusErr("Network error sending launch emails.");
    } finally {
      setSending(false);
    }
  };

  const handleExportCsv = () => {
    const list = payload?.registrations ?? [];
    const esc = (v: unknown) => {
      const s = String(v ?? "");
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const header = ["Name", "Email", "Phone", "Course", "Experience Note", "Registered At", "Launch Notified At"];
    const rows = list.map((r) =>
      [r.full_name, r.email, r.phone || "", r.course_name, r.experience_note || "", r.created_at, r.launch_notified_at || ""]
        .map(esc)
        .join(","),
    );
    const blob = new Blob(["\uFEFF" + [header.join(","), ...rows].join("\r\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `justprem-course-registrations-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-[#F7F7F3] px-5 pb-24 pt-28 text-[#252B28]">
      <div className="mx-auto max-w-6xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E8E2] pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.14em] text-[#8C5E37]">
              <Link href="/admin/harmonium-orders" className="inline-flex items-center gap-1.5 hover:text-[#243A33]">
                <ArrowLeft className="h-3.5 w-3.5" /> Harmonium Orders
              </Link>
              <span>·</span>
              <Link href="/sound-of-devotion/register" className="hover:text-[#243A33]">
                Public Registration Page ↗
              </Link>
            </div>
            <h1 className="mt-3 font-serif text-3xl text-[#243A33] sm:text-4xl">Course Launch Registrations &amp; Email</h1>
            <p className="mt-2 max-w-2xl text-sm text-[#6B746E]">
              View every student registered on the Harmonium Course launch list and notify them all by email when the course launches.
            </p>
          </div>

          {!authNeeded && payload && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E5E8E2] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#252B28] hover:border-[#31594D]"
            >
              <Download className="h-4 w-4" /> Export CSV
            </button>
          )}
        </div>

        {authNeeded && (
          <form onSubmit={handleTokenSubmit} className="mx-auto my-12 max-w-md rounded-xl border border-[#E5E8E2] bg-white p-7 shadow-sm">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#8C5E37]">
              <Lock className="h-4 w-4" /> Admin Authentication
            </div>
            <h2 className="mt-2 font-serif text-2xl text-[#243A33]">Unlock Course Launch List</h2>
            <input
              type="password"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Admin access token"
              className="mt-5 w-full rounded-lg border border-[#E5E8E2] px-3.5 py-2.5 text-sm outline-none focus:border-[#31594D]"
            />
            {statusErr && <p className="mt-3 text-sm text-[#8F3229]">{statusErr}</p>}
            <button
              type="submit"
              className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#31594D] text-xs font-semibold uppercase tracking-widest text-white hover:bg-[#243A33]"
            >
              Sign In
            </button>
          </form>
        )}

        {!authNeeded && payload && (
          <>
            {statusMsg && (
              <div className="mb-5 flex items-center gap-2 rounded-lg border border-[#31594D]/30 bg-[#EAEFEA] px-4 py-3 text-sm text-[#243A33]">
                <CheckCircle2 className="h-4 w-4 text-[#31594D]" /> {statusMsg}
              </div>
            )}
            {statusErr && (
              <div className="mb-5 rounded-lg border border-[#E8C5C1] bg-[#FDF3F2] px-4 py-3 text-sm text-[#8F3229]">
                {statusErr}
              </div>
            )}

            <div className="mb-8 grid grid-cols-3 gap-4">
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Total Registered</p>
                <p className="mt-1 font-serif text-2xl text-[#243A33]">{payload.summary.total}</p>
              </div>
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Waiting for Launch Email</p>
                <p className="mt-1 font-serif text-2xl text-[#8C5E37]">{payload.summary.unnotifiedCount}</p>
              </div>
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Already Notified</p>
                <p className="mt-1 font-serif text-2xl text-[#31594D]">{payload.summary.notifiedCount}</p>
              </div>
            </div>

            {/* Launch Email Broadcaster */}
            <section className="mb-10 rounded-xl border border-[#E5E8E2] bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#8C5E37]">
                <Mail className="h-4 w-4" /> Course Launch Broadcast
              </div>
              <h2 className="mt-1 font-serif text-2xl text-[#243A33]">Send Launch Notification by Email</h2>

              <div className="mt-5 grid gap-4 md:grid-cols-2">
                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B746E]">
                  Target Course
                  <select
                    value={launchCourseId}
                    onChange={(e) => setLaunchCourseId(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E8E2] bg-white px-3 py-2.5 text-sm font-normal text-[#252B28] outline-none focus:border-[#31594D]"
                  >
                    <option value="recorded-bhakti-foundation">Awakening · Level 1</option>
                    <option value="2-months-bhakti-foundation">Bhāva · Level 2</option>
                    <option value="6-months-deep-immersion">Six-Month Immersion</option>
                    <option value="all">All Registered Subscribers</option>
                  </select>
                </label>

                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B746E]">
                  Enrollment Link URL
                  <input
                    value={courseUrl}
                    onChange={(e) => setCourseUrl(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E8E2] px-3 py-2.5 text-sm font-normal text-[#252B28] outline-none focus:border-[#31594D]"
                  />
                </label>

                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B746E]">
                  Email Subject
                  <input
                    value={launchSubject}
                    onChange={(e) => setLaunchSubject(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E8E2] px-3 py-2.5 text-sm font-normal text-[#252B28] outline-none focus:border-[#31594D]"
                  />
                </label>

                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B746E]">
                  Email Headline
                  <input
                    value={launchHeadline}
                    onChange={(e) => setLaunchHeadline(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E8E2] px-3 py-2.5 text-sm font-normal text-[#252B28] outline-none focus:border-[#31594D]"
                  />
                </label>

                <label className="block text-xs font-semibold uppercase tracking-wider text-[#6B746E] md:col-span-2">
                  Launch Message
                  <textarea
                    rows={3}
                    value={launchMessage}
                    onChange={(e) => setLaunchMessage(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-[#E5E8E2] px-3 py-2.5 text-sm font-normal text-[#252B28] outline-none focus:border-[#31594D]"
                  />
                </label>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-4 border-t border-[#E5E8E2] pt-5">
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={testEmail}
                    onChange={(e) => setTestEmail(e.target.value)}
                    placeholder="Test recipient email"
                    className="w-60 rounded-lg border border-[#E5E8E2] px-3 py-2 text-sm outline-none focus:border-[#31594D]"
                  />
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleSendTest}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-[#E5E8E2] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#252B28] hover:border-[#31594D] disabled:opacity-50"
                  >
                    Send Test Preview
                  </button>
                </div>

                <button
                  type="button"
                  disabled={sending}
                  onClick={handleNotifyAll}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#31594D] px-6 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#243A33] disabled:opacity-50"
                >
                  <Send className="h-4 w-4" />
                  {sending ? "Sending..." : "Notify Registered Users by Email"}
                </button>
              </div>
            </section>

            {/* Subscriber Table */}
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex gap-2">
                {[
                  { id: "all", label: "All" },
                  { id: "recorded-bhakti-foundation", label: "Level 1" },
                  { id: "2-months-bhakti-foundation", label: "Level 2" },
                  { id: "6-months-deep-immersion", label: "Six months" },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCourseFilter(tab.id)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
                      courseFilter === tab.id
                        ? "bg-[#243A33] text-white"
                        : "border border-[#E5E8E2] bg-white text-[#252B28]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadRegistrations()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8E2] bg-white px-3 py-2 text-xs font-semibold"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
              </button>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E5E8E2] bg-white shadow-sm">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#E5E8E2] bg-[#F0F1EC] text-xs uppercase tracking-wider text-[#6B746E]">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Phone / Note</th>
                    <th className="px-4 py-3">Registered</th>
                    <th className="px-4 py-3">Launch Email</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E8E2]">
                  {payload.registrations.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-10 text-center text-[#6B746E]">
                        No registrations recorded yet.
                      </td>
                    </tr>
                  ) : (
                    payload.registrations.map((row) => (
                      <tr key={row.id} className="hover:bg-[#F7F7F3]/70">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-[#243A33]">{row.full_name}</div>
                          <div className="text-xs text-[#252B28]">{row.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs">{row.course_name}</td>
                        <td className="px-4 py-3 text-xs text-[#6B746E]">
                          {row.phone && <div className="font-mono text-[#252B28]">{row.phone}</div>}
                          {row.experience_note && <div className="mt-1 max-w-xs">{row.experience_note}</div>}
                          {!row.phone && !row.experience_note && "—"}
                        </td>
                        <td className="px-4 py-3 text-xs whitespace-nowrap text-[#6B746E]">
                          {new Date(row.created_at).toLocaleDateString("en-GB", {
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                          })}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {row.launch_notified_at ? (
                            <span className="inline-flex rounded-full bg-[#EAEFEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#31594D]">
                              Sent {new Date(row.launch_notified_at).toLocaleDateString("en-GB")}
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-[#FDF3E3] px-2.5 py-0.5 text-[11px] font-semibold text-[#8C5E37]">
                              Waiting
                            </span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
