"use client";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminPage, ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, adminDate } from "@/components/admin/AdminPage";
import { LEVEL_1_KIRTANS } from "@/data/kirtansLevel1";
type Item = {
  id: string;
  name: string;
  kirtan_id: string;
  words: string;
  status: string;
  teacher_words: string;
  url: string | null;
  created_at: string;
  may_share: boolean;
};
export default function Page() {
  const state = useAdminData<{ items: Item[] }>("/api/admin/kirtans-to-hear");
  return (
    <AdminPage title="Kirtans to hear" state={state}>
      {state.data?.items.map((r) => (
        <form
          key={r.id}
          className={ADMIN_CARD + " space-y-3"}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            void state.send(
              r.status === "complete"
                ? { action: "rename", id: r.id, name: form.get("name") }
                : {
                    action: "reply",
                    id: r.id,
                    words: form.get("words"),
                    complete: form.get("decision") === "complete",
                  },
            );
          }}
        >
          <h2>
            {r.name} · {LEVEL_1_KIRTANS.find((k) => k.id === r.kirtan_id)?.title} · {adminDate(r.created_at)} ·{" "}
            {r.status}
          </h2>
          <p>{r.words}</p>
          <p>{r.may_share ? "Sharing permitted" : "Private"}</p>
          {r.url ? (
            <video className="max-h-72 max-w-full" controls preload="none" src={r.url} />
          ) : (
            <p>Recording removed</p>
          )}
          {r.status === "waiting" ? (
            <>
              <textarea
                className={ADMIN_FIELD}
                name="words"
                required
                maxLength={3800}
                placeholder="Your personal reply"
              />
              <label>
                <input type="radio" name="decision" required value="complete" /> Complete the course{" "}
              </label>
              <label>
                <input type="radio" name="decision" value="again" /> Sing it once more{" "}
              </label>
              <button className={ADMIN_BUTTON} disabled={state.busy}>
                Send decision
              </button>
            </>
          ) : (
            <p>{r.teacher_words}</p>
          )}
          {r.status === "complete" && (
            <>
              <input
                name="name"
                className={ADMIN_FIELD}
                required
                maxLength={120}
                placeholder="Corrected certificate name"
              />
              <button className={ADMIN_BUTTON} disabled={state.busy}>
                Reissue certificate
              </button>
            </>
          )}
        </form>
      ))}
    </AdminPage>
  );
}
