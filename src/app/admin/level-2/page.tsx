"use client";

import { useState } from "react";
import Link from "next/link";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, ADMIN_LIGHT, AdminPage } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";

type Kirtan = { id: string | null; title: string; original_key: string; deity_category: string; description: string; sort_order: number; is_published: boolean; words: string };

const EXAMPLE = "# Verse · 2 times\n[C]Jaya [G]Radhe [Am]Jaya [F]Krishna\n\n# Chorus\n[C]Govinda Jaya [G]Jaya";

function KirtanForm({ start, busy, onSave, onDelete }: { start: Kirtan; busy: boolean; onSave: (kirtan: Kirtan) => void; onDelete?: () => void }) {
  const [form, setForm] = useState(start);
  return (
    <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); onSave(form); }}>
      <div className="grid gap-4 sm:grid-cols-4">
        <label className="block text-sm font-medium sm:col-span-2">Title<input required maxLength={160} value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} className={ADMIN_FIELD} /></label>
        <label className="block text-sm font-medium">Key<input required pattern="[A-G](#|b)?m?" title="For example C, F# or Am" value={form.original_key} onChange={(event) => setForm({ ...form, original_key: event.target.value })} className={ADMIN_FIELD} /></label>
        <label className="block text-sm font-medium">Place in the list<input required type="number" min={1} max={999} value={form.sort_order || ""} onChange={(event) => setForm({ ...form, sort_order: Number(event.target.value) })} className={ADMIN_FIELD} /></label>
        <label className="block text-sm font-medium">For<input maxLength={80} placeholder="Krishna" value={form.deity_category} onChange={(event) => setForm({ ...form, deity_category: event.target.value })} className={ADMIN_FIELD} /></label>
        <label className="block text-sm font-medium sm:col-span-3">A few words about it<input maxLength={2000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} className={ADMIN_FIELD} /></label>
      </div>
      <label className="block text-sm font-medium">Words and chords <span className="font-normal text-[#5b645e]">a chord in [ ] before its word, and a line with # for each part</span>
        <textarea required rows={12} placeholder={EXAMPLE} value={form.words} onChange={(event) => setForm({ ...form, words: event.target.value })} className={`${ADMIN_FIELD} py-2 leading-7`} />
      </label>
      <label className="flex min-h-11 cursor-pointer items-center gap-3 text-base"><input type="checkbox" checked={form.is_published} onChange={(event) => setForm({ ...form, is_published: event.target.checked })} className="h-5 w-5 accent-[#31594D]" />Students can see it</label>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={busy} className={ADMIN_BUTTON}>Save</button>
        {onDelete && <button type="button" disabled={busy} onClick={onDelete} className={ADMIN_LIGHT}>Delete</button>}
      </div>
    </form>
  );
}

export default function AdminLevel2Page() {
  const state = useAdminData<{ kirtans: Kirtan[] }>("/api/admin/level-2");
  const { send, busy, data } = state;
  const [open, setOpen] = useState<string | null>(null);
  const save = async (kirtan: Kirtan) => {
    if (await send({ action: "save", ...kirtan })) setOpen(null);
  };

  return (
    <AdminPage title="Level 2" intro="The kirtans of Bhāva. They appear in the Kirtan Guide of everyone who has Level 2." state={state}>
      <p className="text-base">PDFs for Level 2 are added on the page <Link href="/admin/resources" className="underline underline-offset-4">PDFs</Link>: choose the course Bhāva there.</p>
      <section className={ADMIN_CARD}>
        {open === "new" ? (
          <KirtanForm start={{ id: null, title: "", original_key: "C", deity_category: "", description: "", sort_order: (data?.kirtans.length ?? 0) + 1, is_published: true, words: "" }} busy={busy} onSave={(kirtan) => void save(kirtan)} />
        ) : (
          <button type="button" className={ADMIN_BUTTON} onClick={() => setOpen("new")}>Add a kirtan</button>
        )}
      </section>
      <ul className="space-y-3">
        {data?.kirtans.map((kirtan) => (
          <li key={kirtan.id} className={ADMIN_CARD}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <p className="min-w-0 flex-1 basis-56 font-serif text-xl">{kirtan.sort_order}. {kirtan.title}</p>
              <p className="text-sm">{kirtan.original_key}{!kirtan.is_published && ", not visible yet"}</p>
              <button type="button" aria-expanded={open === kirtan.id} className={ADMIN_LIGHT} onClick={() => setOpen(open === kirtan.id ? null : kirtan.id)}>{open === kirtan.id ? "Close" : "Change"}</button>
            </div>
            {open === kirtan.id && (
              <div className="mt-5 border-t border-[#dfe3db] pt-5">
                <KirtanForm start={kirtan} busy={busy} onSave={(changed) => void save(changed)} onDelete={() => window.confirm(`Delete ${kirtan.title}? This cannot be undone.`) && void send({ action: "delete", id: kirtan.id })} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}
