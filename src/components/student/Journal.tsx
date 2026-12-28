"use client";
import { useEffect, useRef, useState } from "react";
import { lessons, type Entry, type Journal as Data } from "@/lib/academy/path";
import { StudentShell } from "./StudentShell";
import { LEVEL_1_ID } from "@/lib/coursePricing";

export const field = "block w-full min-w-0 rounded-xl border border-current/25 bg-transparent p-3";
export const button =
  "inline-flex cursor-pointer items-center rounded-xl border border-current/30 px-4 py-2 text-sm disabled:opacity-50";
export const card = "my-4 min-w-0 space-y-3 rounded-2xl border border-current/15 p-4 [overflow-wrap:anywhere]";
export async function studentRequest<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(
    "/api/student/" + path,
    body
      ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), keepalive: true }
      : { cache: "no-store" },
  );
  const data = await res.json().catch(() => null);
  if (!data) throw Error("This service is temporarily unavailable.");
  if (!res.ok) throw Error(data.error || "Please try again.");
  return data;
}
const time = (s: number) => Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
type Props = {
  ask?: boolean;
  lesson?: string;
  position?: () => number;
  seek?: (seconds: number) => void;
  moduleEnd?: boolean;
};
export function JournalPage({ ask = false }: { ask?: boolean }) {
  return (
    <StudentShell pageContext={ask ? "Ask & Share" : "My Notebook"}>
      <Journal ask={ask} />
    </StudentShell>
  );
}
export function Journal({ ask = false, lesson, position, seek, moduleEnd }: Props) {
  const [data, set] = useState<Data>(),
    [notice, say] = useState(""),
    [search, find] = useState(""),
    [mine, filter] = useState(false);
  const [kind, choose] = useState(moduleEnd ? "module" : "confused"),
    [busy, wait] = useState(false);
  const [draft, edit] = useState<Entry>(),
    queue = useRef(Promise.resolve()),
    versions = useRef(new Map<string, string>()),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flush = useRef<() => void>(() => {});
  useEffect(() => {
    let active = true;
    studentRequest<Data>("journal")
      .then((d) => {
        if (active) set(d);
      })
      .catch((e) => say(e.message));
    return () => {
      active = false;
      flush.current();
    };
  }, []);
  function update(note: Entry) {
    edit(note);
    if (timer.current) clearTimeout(timer.current);
    flush.current = () => {};
    if (!note.body.trim()) {
      say("Type a line to save.");
      return;
    }
    say("Saving…");
    flush.current = () => {
      flush.current = () => {};
      if (timer.current) clearTimeout(timer.current);
      queue.current = queue.current
        .then(async () => {
          const result = await studentRequest<{ updated_at: string }>("journal", {
            action: "save",
            id: note.id,
            lesson: note.lesson_id,
            seconds: note.video_seconds,
            body: note.body,
            version: versions.current.get(note.id) || note.updated_at || undefined,
          });
          versions.current.set(note.id, result.updated_at);
          set((d) => d && { ...d, notes: [{ ...note, ...result }, ...d.notes.filter((n) => n.id !== note.id)] });
          say("Saved");
        })
        .catch((e) => say(e.message));
    };
    timer.current = setTimeout(() => flush.current(), 600);
  }
  async function send(body: unknown) {
    wait(true);
    try {
      await studentRequest("journal", body);
      say("Thank you. Your message has been sent.");
      set(await studentRequest<Data>("journal"));
      return true;
    } catch (e) {
      say((e as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  const rows = (ask ? data?.questions : data?.notes) ?? [];
  const visible = rows.filter(
    (r) =>
      (!lesson || lesson === r.lesson_id) &&
      (!ask || !mine || ("mine" in r && r.mine)) &&
      [r.body, "answer" in r ? r.answer : "", lessons.find((l) => l.id === r.lesson_id)?.label]
        .join(" ")
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  const metadata = lessons.find((l) => l.id === lesson);
  return (
    <section className={card}>
      <h2 className="font-serif text-2xl">{ask ? "Ask & Share" : "My Notebook"}</h2>
      {!ask && <p>This notebook is only for you.</p>}
      <p role="status">{notice}</p>
      {data && ask && !data.enrolled && <p>Questions are available with the course.</p>}
      {data && (!ask || data.enrolled) && (
        <>
          <div className="flex flex-wrap gap-2">
            {!lesson && (
              <input
                className={field}
                placeholder="Search"
                aria-label="Search"
                value={search}
                onChange={(e) => find(e.target.value)}
              />
            )}
            {ask ? (
              <label>
                <input type="checkbox" checked={mine} onChange={(e) => filter(e.target.checked)} /> My questions
              </label>
            ) : (
              <>
                <button
                  className={button}
                  onClick={() => {
                    flush.current();
                    edit({
                      id: crypto.randomUUID(),
                      body: "",
                      lesson_id: lesson ?? null,
                      updated_at: "",
                      video_seconds: position?.() ?? null,
                    });
                  }}
                >
                  + New note
                </button>
                {!lesson && (
                  <a className={button} href="/api/student/notebook">
                    Download my notebook
                  </a>
                )}
              </>
            )}
          </div>
          {!ask && draft && (
            <textarea
              autoFocus
              rows={5}
              maxLength={20000}
              aria-label="Note"
              className={field}
              value={draft.body}
              onChange={(e) => update({ ...draft, body: e.target.value })}
              onBlur={() => flush.current()}
            />
          )}
          {ask && lesson && (
            <form
              className="space-y-3"
              onSubmit={async (e) => {
                e.preventDefault();
                const form = e.currentTarget,
                  f = new FormData(form);
                if (
                  await send({
                    action: "post",
                    kind,
                    body: f.get("body"),
                    lesson,
                    seconds: f.has("moment") ? (position?.() ?? 0) : null,
                    private: f.has("private"),
                  })
                )
                  form.reset();
              }}
            >
              <div className="flex flex-wrap gap-2">
                {[
                  ["love", "♡ I love this · " + (data.hearts[lesson] ?? 0)],
                  ["confused", "I am confused here"],
                  ["idea", "I have an idea"],
                  ...(moduleEnd ? [["module", "Module reflection"]] : []),
                ].map(([id, text]) => (
                  <button
                    key={id}
                    type="button"
                    className={button + " aria-pressed:font-bold aria-pressed:underline"}
                    aria-pressed={kind === id}
                    onClick={() => choose(id)}
                  >
                    {text}
                  </button>
                ))}
              </div>
              {kind === "module" && (
                <p>You have finished {metadata?.module}. What did you love most? Was anything not clear?</p>
              )}
              <textarea
                className={field}
                required={kind !== "love"}
                name="body"
                placeholder="Tell us in your own words"
                maxLength={4000}
              />
              <label className="block">
                <input name="moment" type="checkbox" /> Add this moment of the video
              </label>
              {kind === "confused" ? (
                <label className="block">
                  <input name="private" type="checkbox" /> Only the teacher can see this
                  <small className="block">
                    Otherwise, your question and first name are visible to other course students.
                  </small>
                </label>
              ) : (
                <p>Only the team sees your words.</p>
              )}
              <button disabled={busy} className={button}>
                Send
              </button>
            </form>
          )}
          {[...visible]
            .sort(
              (a, b) =>
                Number("is_pinned" in b && b.is_pinned) - Number("is_pinned" in a && a.is_pinned) ||
                lessons.findIndex((l) => l.id === a.lesson_id) - lessons.findIndex((l) => l.id === b.lesson_id),
            )
            .map((r) => {
              const l = lessons.find((l) => l.id === r.lesson_id);
              return (
                <article key={r.id} className={card}>
                  {l && (
                    <a
                      className="underline"
                      href={"/student/courses/" + LEVEL_1_ID + "/lessons/" + l.id + "?t=" + (r.video_seconds ?? 0)}
                    >
                      {l.module} · {l.label}
                      {!seek && r.video_seconds !== null ? " · " + time(r.video_seconds) : ""}
                    </a>
                  )}
                  {r.video_seconds !== null && seek && (
                    <button className="ml-2" disabled={!seek} onClick={() => seek?.(r.video_seconds ?? 0)}>
                      {time(r.video_seconds)}
                    </button>
                  )}
                  {"answer" in r && (
                    <h3>
                      {r.is_pinned ? "Pinned · " : ""}
                      {r.name}
                      {r.teacher_only ? " · Private" : ""}
                    </h3>
                  )}
                  <p className="whitespace-pre-wrap">{r.body}</p>
                  {"answer" in r ? (
                    r.answer && <blockquote>Teacher · {r.answer}</blockquote>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      <button
                        className={button}
                        onClick={() => {
                          flush.current();
                          edit(r);
                        }}
                      >
                        Edit
                      </button>
                      <button
                        className={button}
                        disabled={busy}
                        onClick={async () => {
                          if (!confirm("Delete this note?")) return;
                          flush.current();
                          await queue.current;
                          if (await send({ action: "delete", id: r.id })) {
                            if (draft?.id === r.id) edit(undefined);
                            say("Deleted");
                          }
                        }}
                      >
                        Delete
                      </button>
                      {data.enrolled && (
                        <button
                          disabled={busy}
                          className={button}
                          onClick={() => {
                            if (confirm("Send just this note to the team?"))
                              void send({
                                action: "post",
                                kind: "idea",
                                lesson: r.lesson_id,
                                seconds: r.video_seconds,
                                body: r.body,
                                private: true,
                              });
                          }}
                        >
                          Share with the team
                        </button>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
        </>
      )}
    </section>
  );
}
