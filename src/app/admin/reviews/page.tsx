"use client";
import { AdminPage, ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD } from "@/components/admin/AdminPage";
import { useAdminData } from "@/hooks/useAdminData";
type Row = {
  id: string;
  name: string;
  message: string;
  rating: number;
  course_id: string | null;
  decided_at: string | null;
  is_visible: boolean;
  featured_place: number | null;
  reply: string | null;
};
export default function Page() {
  const state = useAdminData<{ reviews: Row[] }>("/api/admin/reviews");
  return (
    <AdminPage title="Reviews" state={state}>
      {state.data?.reviews.map((r) => (
        <form
          key={r.id}
          className={ADMIN_CARD + " space-y-3"}
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void state.send({
              id: r.id,
              is_visible: f.has("visible"),
              reply: f.get("reply"),
              featured_place: Number(f.get("place")) || null,
            });
          }}
        >
          <h2>
            {r.name} · {r.rating}/5 · {r.is_visible ? "Published" : r.decided_at ? "Hidden" : "Pending"}
          </h2>
          <p>{r.message}</p>
          <textarea
            className={ADMIN_FIELD}
            aria-label="Public reply"
            name="reply"
            defaultValue={r.reply ?? ""}
            maxLength={2000}
          />
          {r.course_id && (
            <select
              className={ADMIN_FIELD}
              name="place"
              aria-label="Featured position"
              defaultValue={r.featured_place ?? 0}
            >
              <option value="0">Not featured</option>
              {[1, 2, 3].map((n) => (
                <option key={n} value={n}>
                  Position {n}
                </option>
              ))}
            </select>
          )}
          <label>
            <input name="visible" type="checkbox" defaultChecked={r.is_visible} /> Publish{" "}
          </label>
          <button className={ADMIN_BUTTON} disabled={state.busy}>
            Save
          </button>
        </form>
      ))}
    </AdminPage>
  );
}
