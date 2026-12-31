"use client";

import { isVoice, VOICES_FOR_ALL } from "@/lib/i18n/voices";
import { useState } from "react";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, ADMIN_LIGHT, AdminPage, adminDate } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
import { courseLabel } from "@/lib/academy/courseHome";
import { COURSES, LEVEL_1_ID } from "@/lib/coursePricing";

type Code = { code: string; course_id: string; percent_off: number; max_uses: number; last_day: string | null; is_active: boolean };
type CodeRow = Code & { uses: { email: string; created_at: string }[] };

const NEW: Code = { code: "", course_id: LEVEL_1_ID, percent_off: 100, max_uses: 100, last_day: null, is_active: true };

function CodeForm({ start, isNew, busy, onSave }: { start: Code; isNew: boolean; busy: boolean; onSave: (code: Code) => void }) {
  const [form, setForm] = useState(start);
  return (
    <form className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
      {isNew && <label className="block text-sm font-medium">Code<input required minLength={3} maxLength={60} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })} className={ADMIN_FIELD} /></label>}
      <label className="block text-sm font-medium">Opens
        <select value={form.course_id} onChange={(event) => setForm({ ...form, course_id: event.target.value })} className={ADMIN_FIELD}>{Object.keys(COURSES).filter((id) => VOICES_FOR_ALL || !isVoice(id)).map((id) => <option key={id} value={id}>{courseLabel(id)}</option>)}</select>
      </label>
      <label className="block text-sm font-medium">Discount in %<input required type="number" min={1} max={100} value={form.percent_off || ""} onChange={(event) => setForm({ ...form, percent_off: Number(event.target.value) })} className={ADMIN_FIELD} /></label>
      <label className="block text-sm font-medium">How many people<input required type="number" min={1} max={100000} value={form.max_uses || ""} onChange={(event) => setForm({ ...form, max_uses: Number(event.target.value) })} className={ADMIN_FIELD} /></label>
      <label className="block text-sm font-medium">Last day<input type="date" value={form.last_day ?? ""} onChange={(event) => setForm({ ...form, last_day: event.target.value || null })} className={ADMIN_FIELD} /></label>
      <button type="submit" disabled={busy} className={`${ADMIN_BUTTON} self-end`}>{isNew ? "Make this code" : "Save"}</button>
    </form>
  );
}

export default function AdminCodesPage() {
  const state = useAdminData<{ codes: CodeRow[] }>("/api/admin/codes");
  const { send, busy } = state;
  const [open, setOpen] = useState<string | null>(null);
  const [made, setMade] = useState(0);

  return (
    <AdminPage title="Codes" intro="Capital letters and spaces do not matter, and each person can use a code once. With 100% the course opens without a payment." state={state}>
      <section className={ADMIN_CARD}>
        <h2 className="mb-4 font-serif text-2xl">A new code</h2>
        <CodeForm key={made} start={NEW} isNew busy={busy} onSave={async (code) => { if (await send({ ...code, isNew: true }, { said: "The code works from now on." })) setMade((count) => count + 1); }} />
      </section>
      <ul className="space-y-3">
        {state.data?.codes.map((row) => {
          const { uses, ...code } = row;
          return (
            <li key={row.code} className={ADMIN_CARD}>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
                <div className="min-w-0 flex-1 basis-64">
                  <p className="break-all text-lg font-semibold">{row.code}</p>
                  <p className="text-sm">{row.percent_off}% off {courseLabel(row.course_id)}</p>
                </div>
                <p className="text-sm">{uses.length} of {row.max_uses} used<br />{row.last_day ? `until ${adminDate(row.last_day)}` : "no last day yet"}</p>
                <button type="button" role="switch" aria-checked={row.is_active} disabled={busy} className={row.is_active ? ADMIN_BUTTON : ADMIN_LIGHT} onClick={() => void send({ ...code, is_active: !row.is_active }, { said: row.is_active ? "The code is off." : "The code is on." })}>{row.is_active ? "On" : "Off"}</button>
                <button type="button" aria-expanded={open === row.code} className={ADMIN_LIGHT} onClick={() => setOpen(open === row.code ? null : row.code)}>{open === row.code ? "Close" : "Open"}</button>
              </div>
              {open === row.code && (
                <div className="mt-5 border-t border-[#dfe3db] pt-5">
                  <CodeForm start={code} isNew={false} busy={busy} onSave={(changed) => void send(changed)} />
                  <h3 className="mt-6 text-sm font-semibold">Used by</h3>
                  {uses.length ? <ul className="mt-2 space-y-1 text-sm">{uses.map((use) => <li key={use.email}>{use.email}, {adminDate(use.created_at)}</li>)}</ul> : <p className="mt-2 text-sm">Nobody yet.</p>}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </AdminPage>
  );
}
