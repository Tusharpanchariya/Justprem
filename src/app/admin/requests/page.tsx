"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, ADMIN_LIGHT, AdminPage, adminDate } from "@/components/admin/AdminPage";
import { putFile, useAdminData } from "@/hooks/useAdminData";

type ChordRequestRow = {
  id: string;
  title: string;
  songs: { name: string; link: string }[];
  is_playlist: boolean;
  musical_key: string | null;
  note: string;
  status: "new" | "working" | "sent";
  pdf_name: string | null;
  created_at: string;
  sent_at: string | null;
  student: { name: string; email: string };
};

const STATUS = { new: "New", working: "Working on it", sent: "Sent" };

function Requests() {
  const state = useAdminData<{ requests: ChordRequestRow[] }>("/api/admin/requests");
  const [open, setOpen] = useState(useSearchParams().get("open"));
  const [file, setFile] = useState<File | null>(null);
  const [sending, setSending] = useState(false);

  const sendPdf = async (row: ChordRequestRow) => {
    if (!file) return;
    if (file.type !== "application/pdf") return state.setError("Please choose a PDF.");
    setSending(true);
    const upload = await state.send<{ uploadUrl: string; path: string }>({ action: "upload", id: row.id }, { said: "", reload: false });
    if (upload) {
      if (await putFile(upload.uploadUrl, file)) await state.send({ action: "send", id: row.id, path: upload.path, fileName: file.name });
      else state.setError("The PDF could not be uploaded. Please try again.");
    }
    setFile(null);
    setSending(false);
  };

  return (
    <AdminPage title="Chord requests" intro="Songs that students asked for. Upload the PDF and press Send: it goes to their email and to their My Library." state={state}>
      {state.data?.requests.length === 0 && <p>No requests yet.</p>}
      <ul className="space-y-3">
        {state.data?.requests.map((row) => (
          <li key={row.id} className={ADMIN_CARD}>
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <p className="min-w-0 flex-1 basis-56 font-serif text-xl">{row.is_playlist ? `Playlist: ${row.title}, ${row.songs.length} songs` : row.title}</p>
              <p className="text-sm">{row.student.name}</p>
              <p className={`text-sm ${row.status === "new" ? "font-semibold text-[#8C5E37]" : "text-[#5b645e]"}`}>{STATUS[row.status]}</p>
              <button type="button" className={ADMIN_LIGHT} aria-expanded={open === row.id} onClick={() => { setFile(null); setOpen(open === row.id ? null : row.id); }}>
                {open === row.id ? "Close" : "Open"}
              </button>
            </div>
            {open === row.id && (
              <div className="mt-5 space-y-4 border-t border-[#dfe3db] pt-5 text-base leading-7">
                <p><a className="underline underline-offset-4" href={`mailto:${row.student.email}`}>{row.student.email}</a> · {adminDate(row.created_at)}</p>
                <ul className="space-y-1">
                  {row.songs.map((song, index) => (
                    <li key={index}>{song.link ? <a href={song.link} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{song.name}</a> : song.name}</li>
                  ))}
                </ul>
                {row.musical_key && <p>Key they like to sing in: <strong>{row.musical_key}</strong></p>}
                {row.note && <p className="whitespace-pre-line border-l-[3px] border-[#B98559] pl-4">{row.note}</p>}
                {row.status === "sent" && <p className="text-sm text-[#5b645e]">{row.pdf_name}, sent on {adminDate(row.sent_at)}. A new PDF takes its place.</p>}
                <div className="flex flex-wrap items-end gap-3">
                  <label className="block text-sm font-medium">
                    The chords as a PDF
                    <input type="file" accept="application/pdf" onChange={(event) => setFile(event.target.files?.[0] ?? null)} className={`${ADMIN_FIELD} py-2`} />
                  </label>
                  <button type="button" className={ADMIN_BUTTON} disabled={!file || sending} onClick={() => void sendPdf(row)}>{sending ? "Sending" : "Send"}</button>
                  {row.status !== "sent" && (
                    <button type="button" className={ADMIN_LIGHT} disabled={state.busy} onClick={() => void state.send({ action: "status", id: row.id, status: row.status === "new" ? "working" : "new" })}>
                      {row.status === "new" ? "Working on it" : "Back to new"}
                    </button>
                  )}
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </AdminPage>
  );
}

export default function AdminRequestsPage() {
  return <Suspense><Requests /></Suspense>;
}
