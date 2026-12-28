"use client";
import { useAdminData } from "@/hooks/useAdminData";
import { AdminPage, ADMIN_BUTTON, ADMIN_CARD, ADMIN_FIELD, adminDate } from "@/components/admin/AdminPage";
type Gift = {
  id: string;
  email: string;
  loves: number;
  loves_left: number;
  expires_at: string;
  reason: string;
  uses: { order_id: string; loves: number; status: string }[];
};
export default function Page() {
  const state = useAdminData<{ gifts: Gift[] }>("/api/admin/gifts");
  return (
    <AdminPage title="Gifts" state={state}>
      <form
        className={ADMIN_CARD + " space-y-3"}
        onSubmit={async (e) => {
          e.preventDefault();
          const form = e.currentTarget,
            f = new FormData(form);
          if (await state.send({ email: f.get("email"), reason: f.get("reason"), loves: Number(f.get("loves")) }))
            form.reset();
        }}
      >
        <input required name="email" type="email" className={ADMIN_FIELD} placeholder="Student email" />
        <input required name="loves" type="number" min="1" max="100000" className={ADMIN_FIELD} placeholder="Loves" />
        <input required name="reason" className={ADMIN_FIELD} maxLength={240} placeholder="Reason" />
        <button disabled={state.busy} className={ADMIN_BUTTON}>
          Give loves
        </button>
      </form>
      {state.data?.gifts.map((g) => (
        <article className={ADMIN_CARD + " break-words"} key={g.id}>
          <h2>
            {g.email} · {g.loves_left} of {g.loves} loves left · until {adminDate(g.expires_at)}
          </h2>
          <p>{g.reason}</p>
          {g.uses.map((u) => (
            <p key={u.order_id}>
              {u.order_id} · {u.loves} {u.status}
            </p>
          ))}
        </article>
      ))}
    </AdminPage>
  );
}
