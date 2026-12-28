"use client";
import { useState } from "react";
import { AdminPage, ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
import { lessons, type Question } from "@/lib/academy/path";
export default function Page() {
  const state = useAdminData<{ posts: (Question & { is_hidden: boolean })[] }>("/api/admin/ask");
  const [filter, set] = useState("");
  return (
    <AdminPage title="Ask & Share" state={state}>
      <select aria-label="Messages" className={ADMIN_FIELD} onChange={(e) => set(e.target.value)}>
        <option value="">All messages</option>
        {["love", "confused", "idea", "module", "not answered"].map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
      {state.data?.posts
        .filter((p) => !filter || (filter === "not answered" ? !p.answer : p.kind === filter))
        .map((p) => (
          <form
            key={p.id}
            className={ADMIN_CARD + " space-y-3"}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const answer = f.get("answer");
              void state.send({
                id: p.id,
                is_hidden: f.has("hide"),
                is_pinned: f.has("pin"),
                answer: answer && answer !== p.answer ? answer : undefined,
              });
            }}
          >
            <h2>
              {p.name} · {p.kind} · {lessons.find((l) => l.id === p.lesson_id)?.label}{" "}
              {p.video_seconds !== null && p.video_seconds + "s"} {p.teacher_only && "· Private"}
            </h2>
            <p className="whitespace-pre-wrap break-words">{p.body}</p>
            <textarea
              aria-label="Teacher response"
              className={ADMIN_FIELD}
              name="answer"
              defaultValue={p.answer ?? ""}
              maxLength={8000}
            />
            <label>
              <input name="hide" type="checkbox" defaultChecked={p.is_hidden} /> Hide{" "}
            </label>
            <label>
              <input name="pin" type="checkbox" defaultChecked={p.is_pinned} /> Pin{" "}
            </label>
            <button disabled={state.busy} className={ADMIN_BUTTON}>
              Save and email new reply
            </button>
          </form>
        ))}
    </AdminPage>
  );
}
