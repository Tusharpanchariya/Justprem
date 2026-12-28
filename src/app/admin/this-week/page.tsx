"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, ADMIN_LIGHT, AdminPage, adminDate } from "@/components/admin/AdminPage";
import { putFile, useAdminData } from "@/hooks/useAdminData";
import { wordStillWorks } from "@/lib/academy/week";

type Word = { id: string; word: string; title: string; note: string; last_day: string; is_open: boolean; file_name: string; opened: number };

export default function ThisWeekPage() {
  const state = useAdminData<{ words: Word[] }>("/api/admin/this-week");
  const [sending, setSending] = useState(false);

  const add = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const file = fields.get("file") as File;
    setSending(true);
    const upload = await state.send<{ uploadUrl: string; path: string }>({ action: "upload" }, { said: "", reload: false });
    if (upload) {
      if (!(await putFile(upload.uploadUrl, file))) state.setError("The file could not be uploaded. Please try again.");
      else if (await state.send({ action: "add", word: fields.get("word"), title: fields.get("title"), note: fields.get("note"), last_day: fields.get("last_day"), path: upload.path, file_name: file.name }, { said: "The word works now." })) form.reset();
    }
    setSending(false);
  };

  return (
    <AdminPage title="This week" intro="Say one word in the live circle. A student who writes it in My Progress opens one extra PDF or recording. It gives no loves and no discount." state={state}>
      <p className="mb-6 text-base">The practice days and their loves are in <Link className="underline underline-offset-4" href="/admin/settings">Settings</Link>.</p>
      <form className={`${ADMIN_CARD} grid gap-4 sm:grid-cols-2`} onSubmit={add}>
        <label className="text-sm font-medium">Secret word<input required minLength={3} maxLength={60} name="word" autoComplete="off" placeholder="Simple letters, like Vrindavan" className={ADMIN_FIELD} /></label>
        <label className="text-sm font-medium">Last day it works<input required type="date" name="last_day" className={ADMIN_FIELD} /></label>
        <label className="text-sm font-medium">What opens<input required maxLength={120} name="title" placeholder="Chord sheet" className={ADMIN_FIELD} /></label>
        <label className="text-sm font-medium">PDF or recording<input required type="file" name="file" accept="application/pdf,audio/*,video/*" className={`${ADMIN_FIELD} py-2`} /></label>
        <label className="text-sm font-medium sm:col-span-2">A few words for the student, if you like<textarea rows={2} maxLength={500} name="note" className={`${ADMIN_FIELD} py-2`} /></label>
        <div><button className={ADMIN_BUTTON} disabled={sending || state.busy}>{sending ? "One moment" : "Add the word"}</button></div>
      </form>
      <ul className="mt-6 space-y-3">
        {state.data?.words.map((row) => {
          const over = !wordStillWorks(row.last_day);
          return (
            <li key={row.id} className={`${ADMIN_CARD} flex flex-wrap items-center gap-x-6 gap-y-3`}>
              <div className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere]">
                <p className="font-serif text-xl">{row.word}</p>
                <p className="text-sm text-[#5b645e]">{row.title} · {row.file_name}</p>
              </div>
              <p className="text-sm">{row.opened} opened it</p>
              <p className="text-sm">{over ? "Over since" : row.is_open ? "Works until" : "Stopped, was until"} {adminDate(row.last_day)}</p>
              {!over && <button type="button" className={ADMIN_LIGHT} disabled={state.busy} onClick={() => void state.send({ action: "open", id: row.id, is_open: !row.is_open })}>{row.is_open ? "Stop" : "Start again"}</button>}
            </li>
          );
        })}
      </ul>
    </AdminPage>
  );
}
