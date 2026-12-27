"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { HarmoniumSheetOrderRow } from "@/lib/googleSheetsOrders";

type HarmoniumOrdersPayload = {
  config: {
    configured: boolean;
    sheetUrl: string | null;
  };
  summary: {
    total: number;
    paid: number;
    awaitingPayment: number;
    pending: number;
    revenueEur: number;
  };
  orders: HarmoniumSheetOrderRow[];
};

const TOKEN_STORAGE_KEY = "jp_admin_resources_token";

function csvCell(value: unknown): string {
  const s = String(value ?? "");
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export default function AdminHarmoniumOrdersPage() {
  const [adminToken, setAdminToken] = useState("");
  const [tokenInput, setTokenInput] = useState("");
  const [authNeeded, setAuthNeeded] = useState(false);

  const [payload, setPayload] = useState<HarmoniumOrdersPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [statusErr, setStatusErr] = useState("");
  const [showSetupGuide, setShowSetupGuide] = useState(false);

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

  const loadOrders = useCallback(
    async (tokenOverride?: string) => {
      setStatusErr("");
      try {
        const res = await fetch("/api/admin/harmonium-orders", {
          headers: authHeaders(tokenOverride),
          cache: "no-store",
        });
        if (res.status === 401 || res.status === 403) {
          setAuthNeeded(true);
          setPayload(null);
          return;
        }
        const data = (await res.json()) as HarmoniumOrdersPayload & { error?: string };
        if (!res.ok) {
          setStatusErr(data.error || "Could not load harmonium orders.");
          return;
        }
        setAuthNeeded(false);
        setPayload(data);
      } catch {
        setStatusErr("Network error loading harmonium orders.");
      } finally {
        setLoading(false);
      }
    },
    [authHeaders],
  );

  useEffect(() => {
    let active = true;
    fetch("/api/admin/harmonium-orders", {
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
        const data = (await res.json()) as HarmoniumOrdersPayload & { error?: string };
        if (!res.ok) {
          setStatusErr(data.error || "Could not load harmonium orders.");
          return;
        }
        setAuthNeeded(false);
        setPayload(data);
      })
      .catch(() => {
        if (active) setStatusErr("Network error loading harmonium orders.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authHeaders]);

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
    await loadOrders(trimmed);
  };

  const handleSyncToSheet = async () => {
    setSyncing(true);
    setStatusMsg("");
    setStatusErr("");
    try {
      const res = await fetch("/api/admin/harmonium-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ action: "sync_sheet" }),
      });
      const data = (await res.json()) as { ok?: boolean; synced?: number; totalOrders?: number; error?: string };
      if (!res.ok) {
        setStatusErr(data.error || "Could not sync orders to Google Sheets.");
        return;
      }
      setStatusMsg(`Synced ${data.synced ?? data.totalOrders ?? 0} harmonium orders to Google Sheets.`);
    } catch {
      setStatusErr("Network error syncing orders to Google Sheets.");
    } finally {
      setSyncing(false);
    }
  };

  const handleConfirmWise = async (orderId: string) => {
    if (!window.confirm("Confirm Wise bank funds received and mark this harmonium order as PAID?")) return;
    setBusyId(orderId);
    setStatusMsg("");
    setStatusErr("");
    try {
      const res = await fetch("/api/admin/harmonium-orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...authHeaders() },
        body: JSON.stringify({ action: "confirm_wise", orderId }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setStatusErr(data.error || "Failed to confirm Wise order.");
        return;
      }
      setStatusMsg("Order marked as paid and synced.");
      await loadOrders();
    } catch {
      setStatusErr("Network error updating order.");
    } finally {
      setBusyId(null);
    }
  };

  const filteredOrders = useMemo(() => {
    const list = payload?.orders ?? [];
    const q = search.trim().toLowerCase();
    return list.filter((order) => {
      if (statusFilter !== "all" && order.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        order.customerName.toLowerCase().includes(q) ||
        order.customerEmail.toLowerCase().includes(q) ||
        order.harmoniumProduct.toLowerCase().includes(q) ||
        order.orderId.toLowerCase().includes(q) ||
        order.paymentReference.toLowerCase().includes(q) ||
        order.fullShippingAddress.toLowerCase().includes(q)
      );
    });
  }, [payload?.orders, statusFilter, search]);

  const handleExportCsv = () => {
    const headers = [
      "Order ID",
      "Order Date (UTC)",
      "Payment Status",
      "Payment Method",
      "Payment Reference",
      "Customer Name",
      "Customer Email",
      "Phone",
      "Harmonium",
      "Qty",
      "Subtotal (EUR)",
      "Shipping (EUR)",
      "Discount (EUR)",
      "Order Total",
      "Currency",
      "Coupon Code",
      "Referral Code",
      "Full Shipping Address",
      "Street Address",
      "City",
      "Region",
      "Postal Code",
      "Country",
      "Country Code",
      "Invoice Email Status",
    ];
    const rows = filteredOrders.map((o) =>
      [
        o.orderId,
        o.createdAt,
        o.paymentStatus,
        o.paymentProvider,
        o.paymentReference,
        o.customerName,
        o.customerEmail,
        o.phone,
        o.harmoniumProduct,
        o.quantity,
        o.subtotalEur.toFixed(2),
        o.deliveryFeeEur.toFixed(2),
        o.discountEur.toFixed(2),
        o.orderTotal.toFixed(2),
        o.currency,
        o.couponCode,
        o.referralCode,
        o.fullShippingAddress,
        o.address,
        o.city,
        o.region,
        o.postalCode,
        o.country,
        o.countryCode,
        o.invoiceEmailStatus,
      ]
        .map(csvCell)
        .join(","),
    );
    const csvContent = "\uFEFF" + [headers.map(csvCell).join(","), ...rows].join("\r\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `justprem-harmonium-orders-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-[#F7F7F3] px-5 pb-24 pt-28 text-[#252B28]">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E8E2] pb-6">
          <div>
            <div className="flex flex-wrap items-center gap-4 text-xs uppercase tracking-[0.14em] text-[#8C5E37]">
              <Link href="/admin/videos" className="inline-flex items-center gap-1.5 hover:text-[#243A33]">
                <ArrowLeft className="h-3.5 w-3.5" /> Admin Studio
              </Link>
              <span>·</span>
              <Link href="/admin/course-launch" className="hover:text-[#243A33]">
                Course Launch List
              </Link>
              <span>·</span>
              <Link href="/admin/policy-acceptances" className="hover:text-[#243A33]">
                Policy Records
              </Link>
            </div>
            <h1 className="mt-3 font-serif text-3xl text-[#243A33] sm:text-4xl">Harmonium Orders &amp; Google Sheet</h1>
            <p className="mt-2 max-w-2xl text-sm text-[#6B746E]">
              Every harmonium order with customer phone, full international shipping address, payment reference, and one-click Google Sheet synchronization.
            </p>
          </div>

          {!authNeeded && payload && (
            <div className="flex flex-wrap items-center gap-3">
              {payload.config.sheetUrl && (
                <a
                  href={payload.config.sheetUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E5E8E2] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#243A33] hover:border-[#31594D]"
                >
                  Open Google Sheet <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E5E8E2] bg-white px-4 text-xs font-semibold uppercase tracking-wider text-[#252B28] hover:border-[#31594D]"
              >
                <Download className="h-4 w-4" /> Export CSV
              </button>
              <button
                type="button"
                onClick={handleSyncToSheet}
                disabled={syncing}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#31594D] px-5 text-xs font-semibold uppercase tracking-wider text-white hover:bg-[#243A33] disabled:opacity-50"
              >
                <FileSpreadsheet className="h-4 w-4" />
                {syncing ? "Syncing..." : "Sync All to Google Sheet"}
              </button>
            </div>
          )}
        </div>

        {authNeeded && (
          <form onSubmit={handleTokenSubmit} className="mx-auto my-12 max-w-md rounded-xl border border-[#E5E8E2] bg-white p-7 shadow-sm">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#8C5E37]">
              <Lock className="h-4 w-4" /> Admin Authentication
            </div>
            <h2 className="mt-2 font-serif text-2xl text-[#243A33]">Unlock Harmonium Orders</h2>
            <p className="mt-2 text-sm text-[#6B746E]">
              Enter your Admin Access Token (or sign in with an admin account) to manage orders and Google Sheet sync.
            </p>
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
            {/* Connection Banner */}
            <div
              className={`mb-6 flex flex-wrap items-center justify-between gap-4 rounded-xl border px-5 py-4 text-sm ${
                payload.config.configured
                  ? "border-[#31594D]/25 bg-[#EAEFEA] text-[#243A33]"
                  : "border-[#B98559]/40 bg-[#FDF7F0] text-[#252B28]"
              }`}
            >
              <div className="flex items-center gap-3">
                {payload.config.configured ? (
                  <ShieldCheck className="h-5 w-5 text-[#31594D]" />
                ) : (
                  <FileSpreadsheet className="h-5 w-5 text-[#8C5E37]" />
                )}
                <div>
                  <p className="font-semibold">
                    {payload.config.configured
                      ? "Live Google Sheet Auto-Sync Connected"
                      : "Google Sheet Webhook Not Configured Yet"}
                  </p>
                  <p className="text-xs text-[#6B746E]">
                    {payload.config.configured
                      ? "New PayPal, Razorpay, and Wise harmonium orders automatically appear in your Google Sheet."
                      : "Deploy google-apps-script/harmonium-orders-sync.gs on a Google Sheet and set GOOGLE_SHEETS_HARMONIUM_WEBHOOK_URL (or export CSV anytime)."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSetupGuide((prev) => !prev)}
                className="text-xs font-semibold uppercase tracking-wider text-[#31594D] underline underline-offset-4"
              >
                {showSetupGuide ? "Hide Setup Steps" : "View Setup Steps"}
              </button>
            </div>

            {showSetupGuide && (
              <div className="mb-6 rounded-xl border border-[#E5E8E2] bg-white p-6 text-sm text-[#252B28]">
                <h2 className="font-serif text-xl text-[#243A33]">Connect Your Google Sheet (2-Minute Setup)</h2>
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-[#6B746E]">
                  <li>Create a new Google Sheet in Google Drive (for example, <strong>JustPrem Harmonium Orders</strong>).</li>
                  <li>Open <strong>Extensions → Apps Script</strong>, paste the code from <code>google-apps-script/harmonium-orders-sync.gs</code>, and save.</li>
                  <li>Click <strong>Deploy → New deployment → Web app</strong> (<em>Execute as: Me</em>, <em>Who has access: Anyone</em>) and copy the <code>/exec</code> URL.</li>
                  <li>Set <code>GOOGLE_SHEETS_HARMONIUM_WEBHOOK_URL</code> (and optional <code>GOOGLE_SHEETS_HARMONIUM_SHEET_URL</code>) in <code>.env.local</code> and Vercel Environment Variables.</li>
                  <li>Click <strong>Sync All to Google Sheet</strong> above to backfill every past harmonium order immediately.</li>
                </ol>
              </div>
            )}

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

            {/* Summary KPIs */}
            <div className="mb-6 grid grid-cols-2 gap-4 md:grid-cols-4">
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Harmonium Orders</p>
                <p className="mt-1 font-serif text-2xl text-[#243A33]">{payload.summary.total}</p>
              </div>
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Paid Orders</p>
                <p className="mt-1 font-serif text-2xl text-[#31594D]">{payload.summary.paid}</p>
              </div>
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Awaiting Transfer (Wise)</p>
                <p className="mt-1 font-serif text-2xl text-[#8C5E37]">{payload.summary.awaitingPayment}</p>
              </div>
              <div className="rounded-xl border border-[#E5E8E2] bg-white p-4">
                <p className="text-xs uppercase tracking-wider text-[#6B746E]">Confirmed Revenue</p>
                <p className="mt-1 font-serif text-2xl text-[#243A33]">EUR {payload.summary.revenueEur.toLocaleString()}</p>
              </div>
            </div>

            {/* Filters */}
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="relative min-w-[260px] flex-1 max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B746E]" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search customer, email, harmonium, address, order ID..."
                  className="w-full rounded-lg border border-[#E5E8E2] bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#31594D]"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {(["all", "paid", "awaiting_payment", "pending"] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setStatusFilter(status)}
                    className={`rounded-lg px-3.5 py-2 text-xs font-semibold uppercase tracking-wider ${
                      statusFilter === status
                        ? "bg-[#243A33] text-white"
                        : "border border-[#E5E8E2] bg-white text-[#252B28] hover:border-[#31594D]"
                    }`}
                  >
                    {status.replace("_", " ")}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => void loadOrders()}
                  disabled={loading}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E8E2] bg-white px-3 py-2 text-xs font-semibold text-[#252B28] hover:border-[#31594D]"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
                </button>
              </div>
            </div>

            {/* Orders Table */}
            <div className="overflow-x-auto rounded-xl border border-[#E5E8E2] bg-white shadow-sm">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-[#E5E8E2] bg-[#F0F1EC] text-xs uppercase tracking-wider text-[#6B746E]">
                  <tr>
                    <th className="px-4 py-3">Date &amp; Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Harmonium</th>
                    <th className="px-4 py-3">Shipping Address</th>
                    <th className="px-4 py-3">Payment &amp; Total</th>
                    <th className="px-4 py-3">Invoice / Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E8E2]">
                  {filteredOrders.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-[#6B746E]">
                        {loading ? "Loading harmonium orders..." : "No harmonium orders match this filter."}
                      </td>
                    </tr>
                  ) : (
                    filteredOrders.map((order) => (
                      <tr key={order.orderId} className="align-top hover:bg-[#F7F7F3]/70">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-medium text-[#252B28]">
                            {new Date(order.createdAt).toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })}
                          </div>
                          <div className="font-mono text-xs text-[#6B746E]">{order.orderId.slice(0, 12)}...</div>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="font-semibold text-[#243A33]">{order.customerName || "—"}</div>
                          <div className="text-xs text-[#252B28]">{order.customerEmail}</div>
                          {order.phone && <div className="font-mono text-xs text-[#6B746E]">{order.phone}</div>}
                        </td>
                        <td className="px-4 py-3.5 max-w-[240px]">
                          <div className="font-medium text-[#252B28]">{order.harmoniumProduct}</div>
                          {order.referralCode && (
                            <div className="mt-1 text-xs text-[#8C5E37]">Ref: {order.referralCode}</div>
                          )}
                          {order.couponCode && (
                            <div className="text-xs text-[#31594D]">Coupon: {order.couponCode}</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 max-w-[260px] text-xs leading-relaxed text-[#252B28]">
                          {order.address && <div>{order.address}</div>}
                          <div>{[order.city, order.region, order.postalCode].filter(Boolean).join(", ")}</div>
                          <div className="font-semibold">{order.country || order.countryCode}</div>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="font-semibold text-[#243A33]">
                            {order.currency} {order.orderTotal.toFixed(2)}
                          </div>
                          <div className="mt-1 flex items-center gap-1.5">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase ${
                                order.paymentStatus === "paid"
                                  ? "bg-[#EAEFEA] text-[#31594D]"
                                  : order.paymentStatus === "awaiting_payment"
                                    ? "bg-[#FDF3E3] text-[#8C5E37]"
                                    : "bg-[#F0F1EC] text-[#6B746E]"
                              }`}
                            >
                              {order.paymentStatus}
                            </span>
                            <span className="text-xs uppercase text-[#6B746E]">{order.paymentProvider}</span>
                          </div>
                          {order.paymentReference && (
                            <div className="mt-1 font-mono text-[11px] text-[#6B746E]">{order.paymentReference}</div>
                          )}
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="text-xs text-[#6B746E]">{order.invoiceEmailStatus}</div>
                          {order.paymentProvider === "wise" && order.paymentStatus === "awaiting_payment" && (
                            <button
                              type="button"
                              disabled={busyId === order.orderId}
                              onClick={() => handleConfirmWise(order.orderId)}
                              className="mt-2 rounded-md border border-[#31594D]/40 bg-[#EAEFEA] px-2.5 py-1 text-[11px] font-semibold text-[#243A33] hover:bg-[#31594D] hover:text-white disabled:opacity-50"
                            >
                              {busyId === order.orderId ? "Updating..." : "Mark Paid & Sync"}
                            </button>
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
