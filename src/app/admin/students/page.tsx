"use client";

import { isVoice, VOICES_FOR_ALL } from "@/lib/i18n/voices";
import { useEffect, useMemo, useState } from "react";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, ADMIN_LIGHT, AdminPage, adminDate } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
import { transferCode } from "@/lib/academy/courseCheckout";
import { courseLabel } from "@/lib/academy/courseHome";
import { ACCESS_REASONS, SOURCE_LABELS } from "@/lib/academy/reasons";
import { formatMoney } from "@/lib/academy/courseCheckout";
import type { RecentLogin } from "@/lib/student/recentLogins";
import { COURSES, formatEUR, LEVEL_1_ID } from "@/lib/coursePricing";

type StudentRow = {
  enrollmentId: string; paidINR?: number; userId: string; name: string; email: string; courseId: string; source: keyof typeof SOURCE_LABELS; price: number | null; reason: string | null;
  status: "active" | "sent" | "open" | "closed"; since: string; allLessonsOpen: boolean;
};
type Transfer = {reported:boolean; id: string; email: string; name: string; total: number; currency: string; byUpi: boolean; items: string; createdAt: string };
type Installment = { orderId: string; currency: string; name: string; email: string; courseId: string; amounts: number[]; paid: number[]; waiting: number[]; next: { part: number; amount: number; due: string }; link: string };
type Data = { students: StudentRow[]; paidWaiting: number; transfers: Transfer[]; installments: Installment[]; logins: RecentLogin[] | null };

const STATUS = { active: "Active", sent: "Email sent", open: "Open", closed: "Closed" };
const PAGE = 100;
const LOGINS = 15;
const loginTime = (value: string) => new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
const countryName = (code: string) => {
  try {
    return new Intl.DisplayNames(["en"], { type: "region" }).of(code) ?? code;
  } catch {
    return code;
  }
};
const LINK = "inline-flex min-h-11 cursor-pointer items-center underline underline-offset-4 disabled:opacity-50";

export default function AdminStudentsPage() {
  const state = useAdminData<Data>("/api/admin/students");
  const { data, send, busy } = state;
  const [form, setForm] = useState({ emails: "", courseId: LEVEL_1_ID, reason: "harmonium", note: "" });
  const [results, setResults] = useState<{ email: string; said: string }[]>([]);
  const [search, setSearch] = useState("");
  const [source, setSource] = useState("");
  const [shown, setShown] = useState(PAGE);
  const [allLogins, setAllLogins] = useState(false);

  useEffect(() => {
    if (!data || !/^#(student|order)-/.test(location.hash)) return;
    const row = document.getElementById(location.hash.slice(1));
    row?.scrollIntoView({block:"center"});
    const decline = new URLSearchParams(location.search).get("decision") === "decline";
    row?.querySelectorAll("button")[decline ? 1 : 0]?.focus({preventScroll:true});
  }, [data]);

  const emails = useMemo(() => [...new Set(form.emails.split(/[\s,;]+/).map((email) => email.trim().toLowerCase()).filter(Boolean))], [form.emails]);
  const rows = useMemo(() => {
    const words = search.trim().toLowerCase();
    return (data?.students ?? []).filter((row) => (!source || row.source === source) && (!words || `${row.name} ${row.email} ${row.reason ?? ""}`.toLowerCase().includes(words)));
  }, [data, search, source]);

  const give = async () => {
    setResults([]);
    // In small groups, so a long list never runs out of time.
    for (let start = 0; start < emails.length; start += 20) {
      const last = start + 20 >= emails.length;
      const answer = await send<{ results: { email: string; said: string }[] }>({ action: "give", ...form, emails: emails.slice(start, start + 20) }, { reload: last });
      if (!answer) return;
      setResults((current) => [...current, ...answer.results]);
    }
    setForm((current) => ({ ...current, emails: "" }));
  };

  const openPaid = async () => {
    for (let left = 1; left > 0; ) {
      const answer = await send<{ left: number }>({ action: "open_paid" });
      left = answer?.left ?? 0;
    }
  };

  const act = (row: StudentRow, action: string, question?: string) => {
    if (question && !window.confirm(question)) return;
    void send({ action, userId: row.userId, courseId: row.courseId });
  };

  return (
    <AdminPage title="Students" intro="Give a course to an email address, and see everyone who has one." state={state}>
      <form className={ADMIN_CARD} onSubmit={(event) => { event.preventDefault(); void give(); }}>
        <h2 className="font-serif text-2xl">Give access</h2>
        <label className="mt-4 block text-sm font-medium">Email addresses <span className="font-normal text-[#5b645e]">one or many, each on its own line</span>
          <textarea required rows={4} value={form.emails} onChange={(event) => setForm({ ...form, emails: event.target.value })} className={`${ADMIN_FIELD} py-2`} />
        </label>
        <div className="mt-4 grid gap-4 sm:grid-cols-3">
          <label className="block text-sm font-medium">Course
            <select value={form.courseId} onChange={(event) => setForm({ ...form, courseId: event.target.value })} className={ADMIN_FIELD}>
              {Object.keys(COURSES).filter((id) => VOICES_FOR_ALL || !isVoice(id)).map((id) => <option key={id} value={id}>{courseLabel(id)}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Reason <span className="font-normal text-[#5b645e]">only we see this</span>
            <select value={form.reason} onChange={(event) => setForm({ ...form, reason: event.target.value })} className={ADMIN_FIELD}>
              {Object.entries(ACCESS_REASONS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <label className="block text-sm font-medium">Note <span className="font-normal text-[#5b645e]">if you like</span>
            <input maxLength={300} value={form.note} onChange={(event) => setForm({ ...form, note: event.target.value })} className={ADMIN_FIELD} />
          </label>
        </div>
        <button type="submit" disabled={busy || !emails.length} className={`${ADMIN_BUTTON} mt-5`}>{busy ? "One moment" : emails.length > 1 ? `Give access to ${emails.length} people and send email` : "Give access and send email"}</button>
        {results.length > 0 && <ul role="status" className="mt-5 space-y-1 text-sm">{results.map((result) => <li key={result.email}><strong className="font-medium">{result.email}</strong>: {result.said}</li>)}</ul>}
      </form>

      {Boolean(data?.paidWaiting) && (
        <section className={ADMIN_CARD}>
          <h2 className="font-serif text-2xl">People who paid before</h2>
          <p className="mt-2 max-w-2xl text-base leading-7">{data?.paidWaiting} paid course {data?.paidWaiting === 1 ? "order has" : "orders have"} not been through this page yet. This opens the course for each email and sends the welcome email once.</p>
          <button type="button" disabled={busy} onClick={() => void openPaid()} className={`${ADMIN_BUTTON} mt-4`}>{busy ? "One moment" : "Open the courses and send the emails"}</button>
        </section>
      )}

      {Boolean(data?.transfers.length) && (
        <section className={ADMIN_CARD}>
          <h2 className="font-serif text-2xl">Waiting for a bank transfer or UPI</h2>
          <ul className="mt-3 divide-y divide-[#dfe3db]">
            {data?.transfers.map((order) => (
              <li key={order.id} id={"order-"+order.id} className="scroll-mt-32 target:bg-amber-50 flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
                <span className="min-w-0 flex-1 basis-56"><strong className="font-medium">{order.name || order.email}</strong><br />{order.email}</span>
                <span className="basis-56">{order.items}<br />{transferCode(order.id)}</span>
                <span>{formatMoney(order.total, order.currency)}{order.byUpi ? " by UPI" : ""}, {adminDate(order.createdAt)}</span>
                {order.reported?<div className="flex flex-wrap gap-2"><span className="w-full break-all">{order.id}</span>
                <button className={ADMIN_BUTTON} disabled={busy} onClick={()=>window.confirm("Confirm Wise payment for "+order.email+"?")&&void send({action:"review_wise",orderId:order.id,received:true})}>Money received</button>
                <button className={ADMIN_LIGHT} disabled={busy} onClick={()=>window.confirm("Close Level 1 access for "+order.email+"? Their progress will be kept.")&&void send({action:"review_wise",orderId:order.id,received:false})}>Not received, close the course</button></div>:
                <button type="button" disabled={busy} className={ADMIN_LIGHT} onClick={() => window.confirm(`Has the money from ${order.email} arrived?`) && void send({ action: "transfer", orderId: order.id })}>The money is here</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {Boolean(data?.installments.length) && (
        <section className={ADMIN_CARD}>
          <h2 className="font-serif text-2xl">Paying in installments</h2>
          <p className="mt-2 max-w-2xl text-base leading-7">A reminder with the payment link goes out 3 days before each date, and once more 5 days after it. A course never closes by itself.</p>
          <ul className="mt-3 divide-y divide-[#dfe3db]">
            {data?.installments.map((plan) => (
              <li key={plan.orderId} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 text-sm">
                <span className="min-w-0 flex-1 basis-56 break-words"><strong className="font-medium">{plan.name || plan.email}</strong><br />{plan.email}</span>
                <span className="basis-56">{courseLabel(plan.courseId)}<br />{plan.paid.length} of {plan.amounts.length} paid</span>
                <span className="basis-40">Next: {formatMoney(plan.next.amount, plan.currency)}<br />{plan.waiting.includes(plan.next.part) ? "Bank transfer on its way" : adminDate(plan.next.due)}</span>
                <a href={plan.link} target="_blank" rel="noopener noreferrer" className={LINK}>Payment link</a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className="font-serif text-2xl">Who logged in</h2>
        <p className="mt-2 max-w-2xl text-base leading-7">The last one active is on top. Times are in your own time zone. The country comes from the internet connection, so it can be wrong with a VPN.</p>
        {!data?.logins ? <p className="mt-3 text-sm">The logins could not be loaded. Please load the page again.</p> : (
          <>
            <ul className="mt-3 divide-y divide-[#dfe3db] border-y border-[#dfe3db] bg-white">
              {data.logins.slice(0, allLogins ? undefined : LOGINS).map((login) => (
                <li key={login.userId} className="grid gap-x-6 gap-y-1 px-4 py-3 text-sm lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,1.6fr)_7rem] lg:items-center">
                  <span className="min-w-0 break-words"><strong className="font-medium">{login.name || login.email}</strong>{login.name && <><br />{login.email}</>}</span>
                  <span>Active {loginTime(login.lastActive)}{login.lastLogin && <><br /><span className="text-[#5b645e]">Logged in {loginTime(login.lastLogin)}</span></>}</span>
                  <span>{login.devices.length ? login.devices.map((device) => <span key={`${device.name}:${device.country}`} className="block">{device.name}{device.country && `, ${countryName(device.country)}`} <span className="text-[#5b645e]">{loginTime(device.lastActive)}</span></span>) : <span className="text-[#5b645e]">Device not recorded</span>}</span>
                  <span>{login.blocked ? <strong className="font-medium text-[#8F3229]">Blocked</strong> : login.hasCourse ? "Has a course" : "No course"}</span>
                </li>
              ))}
            </ul>
            {data.logins.length > LOGINS && <button type="button" className={`${ADMIN_LIGHT} mt-4`} onClick={() => setAllLogins(!allLogins)}>{allLogins ? "Show fewer" : `Show all ${data.logins.length}`}</button>}
          </>
        )}
      </section>

      <section>
        <div className="flex flex-wrap items-end gap-4">
          <h2 className="flex-1 basis-40 font-serif text-2xl">All students</h2>
          <label className="block w-full text-sm font-medium sm:w-64">Search<input type="search" value={search} onChange={(event) => { setSearch(event.target.value); setShown(PAGE); }} className={ADMIN_FIELD} /></label>
          <label className="block w-full text-sm font-medium sm:w-44">Came by
            <select value={source} onChange={(event) => { setSource(event.target.value); setShown(PAGE); }} className={ADMIN_FIELD}>
              <option value="">Everyone</option>
              {Object.entries(SOURCE_LABELS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          </label>
        </div>
        <p className="mt-3 text-sm text-[#5b645e]">{rows.length} {rows.length === 1 ? "entry" : "entries"}</p>
        <ul className="mt-2 divide-y divide-[#dfe3db] border-y border-[#dfe3db] bg-white">
          {rows.slice(0, shown).map((row) => (
            <li key={`${row.userId}:${row.courseId}`} id={"student-"+row.enrollmentId} className="target:bg-amber-50 grid gap-x-6 gap-y-1 px-4 py-3 text-sm lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_7rem_auto] lg:items-center">
              <span className="min-w-0 break-words"><strong className="font-medium">{row.email}</strong>{row.name && row.name !== row.email && <><br />{row.name}</>}</span>
              <span>{courseLabel(row.courseId)}</span>
              <span>{SOURCE_LABELS[row.source] ?? row.source}{row.paidINR ? ` ₹${row.paidINR.toLocaleString("en-IN")}` : row.price ? ` ${formatEUR(row.price)}` : ""}{row.reason && <><br /><span className="text-[#5b645e]">{row.reason}</span></>}</span>
              <span>{STATUS[row.status]}<br /><span className="text-[#5b645e]">{adminDate(row.since)}</span></span>
              <span className="flex flex-wrap gap-x-4">
                {row.status === "closed" ? (
                  <button type="button" disabled={busy} className={LINK} onClick={() => act(row, "reopen")}>Open again</button>
                ) : (
                  <>
                    <button type="button" disabled={busy} className={LINK} onClick={() => act(row, "resend")}>Resend</button>
                    <button type="button" disabled={busy} className={LINK} onClick={() => act(row, "remove", `Close ${courseLabel(row.courseId)} for ${row.email}? The account and the progress are kept.`)}>Remove</button>
                    <button type="button" disabled={busy} className={LINK} onClick={() => act(row, "clear_devices", `Sign ${row.email} out on all devices?`)}>Clear devices</button>
                    {row.courseId === LEVEL_1_ID && <button type="button" disabled={busy} className={LINK} onClick={() => void send({ action: "all_lessons", userId: row.userId, courseId: row.courseId, open: !row.allLessonsOpen })}>{row.allLessonsOpen ? "Lessons one by one" : "Open all lessons"}</button>}
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
        {rows.length > shown && <button type="button" className={`${ADMIN_LIGHT} mt-4`} onClick={() => setShown(shown + PAGE)}>Show more</button>}
      </section>
    </AdminPage>
  );
}
