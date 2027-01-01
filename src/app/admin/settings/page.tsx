"use client";

import { useState } from "react";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, AdminPage } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
import { courseLabel } from "@/lib/academy/courseHome";
import { LEVEL_1_ID } from "@/lib/coursePricing";
import type { AcademySettings, CourseSettings } from "@/lib/academySettings";
import { UPI_ID } from "@/lib/academy/courseCheckout";

type NumberKey = { [Key in keyof CourseSettings]: CourseSettings[Key] extends number ? Key : never }[keyof CourseSettings];
type SwitchKey = { [Key in keyof CourseSettings]: CourseSettings[Key] extends boolean ? Key : never }[keyof CourseSettings];

const NUMBERS: [NumberKey, string][] = [
  ["lovesPerLesson", "Loves for a lesson"],
  ["lovesPerModule", "Loves for closing a module"],
  ["lovesForKirtan", "Loves for the kirtan"],
  ["weekDays", "Practice days for the weekly loves"],
  ["lovesPerWeek", "Loves for a practice week"],
  ["lovesPerEuro", "Loves for €1"],
  ["giftMonths", "Months to use the gift"],
];

function Switch({ label, note, on, onChange }: { label: string; note: string; on: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 text-base">
      <input type="checkbox" checked={on} onChange={(event) => onChange(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[#31594D]" />
      <span>{label}<br /><span className="text-sm text-[#5b645e]">{note}</span></span>
    </label>
  );
}

function SettingsForm({ start, busy, onSave }: { start: AcademySettings; busy: boolean; onSave: (settings: AcademySettings) => void }) {
  const [settings, setSettings] = useState(start);
  const [recipients,setRecipients]=useState(start.studentRecipients.join(", "));
  const change = (id: string, values: Partial<CourseSettings>) => setSettings((current) => ({ ...current, courses: { ...current.courses, [id]: { ...current.courses[id], ...values } } }));
  const toggle = (id: string, key: SwitchKey) => (on: boolean) => change(id, { [key]: on });

  return (
    <form className="space-y-6" onSubmit={(event) => { event.preventDefault(); onSave({...settings,studentRecipients:[...new Set(recipients.toLowerCase().split(/[,;\s]+/).filter(Boolean))]}); }}>
      <section className={ADMIN_CARD}>
        <h2 className="font-serif text-2xl">Devices</h2>
        <label className="mt-4 block max-w-xs text-sm font-medium">Devices for one login
          <input required type="number" min={1} max={10} value={settings.maxDevices || ""} onChange={(event) => setSettings({ ...settings, maxDevices: Number(event.target.value) })} className={ADMIN_FIELD} />
        </label>
      </section>
      <section className={ADMIN_CARD+" space-y-4"}>
        <h2 className="font-serif text-2xl">Level 1 checkout</h2>
        <label className="block">Level 1 price in rupees, for India<input required className={ADMIN_FIELD} type="number" min="1" value={settings.upiINR||""} onChange={e=>setSettings({...settings,upiINR:Number(e.target.value)})}/></label>
        <p>The rupee prices only follow the number above: ₹2,700 for Level 1 makes ₹21,250 for Level 2, whatever the price in euros is. Only visitors in India who pay by UPI get them. In euros every way of paying costs the same.</p>
        <label className="block">UPI ID for India, such as name@bank, or a mobile number with 10 digits<input className={ADMIN_FIELD} type="text" pattern={UPI_ID.source} title="A UPI ID such as name@bank, or a mobile number with 10 digits" value={settings.upiId} onChange={e=>setSettings({...settings,upiId:e.target.value.trim()})}/></label>
        <p>With a UPI ID here, buyers in India pay you directly, and you open the course in Students when the money is there. Empty: UPI goes through Razorpay.</p>
        <label className="block">Wise payment link<input required className={ADMIN_FIELD} type="url" value={settings.wiseUrl} onChange={e=>setSettings({...settings,wiseUrl:e.target.value})}/></label>
        <label className="block">New student alerts · separate addresses with commas<input required className={ADMIN_FIELD} value={recipients} onChange={e=>setRecipients(e.target.value)}/></label>
      </section>
      {Object.entries(settings.courses).map(([id, course]) => (
        <section key={id} className={ADMIN_CARD}>
          <h2 className="font-serif text-2xl">{courseLabel(id)}</h2>
          <div className="mt-4 space-y-4">
            <Switch label="Lessons open in order" note="The next lesson opens when the one before it is watched. In Students you can open all lessons for one person." on={course.lessonsInOrder} onChange={toggle(id, "lessonsInOrder")} />
            <Switch label="Loves become a gift" note="After a teacher has completed the course, once for each person." on={course.giftOn} onChange={toggle(id, "giftOn")} />
            {id === LEVEL_1_ID && <Switch label="Practice week" note="Students press I practised today in My Progress. Enough days in one week give extra loves, once a week." on={course.weekOn} onChange={toggle(id, "weekOn")} />}
          </div>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {NUMBERS.filter(([key]) => id === LEVEL_1_ID || !["weekDays", "lovesPerWeek"].includes(key)).map(([key, label]) => (
              <label key={key} className="flex flex-col justify-end text-sm font-medium">{label}
                <input required type="number" min={["lovesPerEuro", "giftMonths", "weekDays"].includes(key) ? 1 : 0} max={key === "weekDays" ? 7 : key === "giftMonths" ? 60 : 1000} value={Number.isNaN(course[key]) ? "" : course[key]} onChange={(event) => change(id, { [key]: event.target.valueAsNumber })} className={ADMIN_FIELD} />
              </label>
            ))}
          </div>
          <label className="mt-5 block text-sm font-medium">The personal note on the certificate
            <textarea rows={5} maxLength={400} value={course.certificateNote} onChange={(event) => change(id, { certificateNote: event.target.value })} className={`${ADMIN_FIELD} py-2`} />
          </label>
        </section>
      ))}
      <button type="submit" disabled={busy} className={ADMIN_BUTTON}>{busy ? "One moment" : "Save"}</button>
    </form>
  );
}

export default function AdminSettingsPage() {
  const state = useAdminData<{ settings: AcademySettings }>("/api/admin/settings");
  return (
    <AdminPage title="Settings" intro="What you change here works on the website at once." state={state}>
      {state.data && <SettingsForm start={state.data.settings} busy={state.busy} onSave={(settings) => void state.send(settings)} />}
    </AdminPage>
  );
}
