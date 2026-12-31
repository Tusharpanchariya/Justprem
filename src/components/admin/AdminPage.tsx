"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { AdminState } from "@/hooks/useAdminData";

const PAGES = [
  ["students", "Students"],
  ["codes", "Codes"],
  ["this-week", "This week"],
  ["ask", "Ask & Share"],
  ["requests", "Chord requests"],
  ["kirtans-to-hear", "Kirtans to hear"],
  ["gifts", "Gifts"],
  ["reviews", "Reviews"],
  ["quizzes", "Quizzes"],
  ["level-2", "Level 2"],
  ["settings", "Settings"],
  ["resources", "PDFs"],
  ["videos", "Videos"],
  ["harmonium-orders", "Orders"],
  ["course-launch", "Launch list"],
] as const;

export const ADMIN_BUTTON = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 bg-[#31594D] px-5 text-sm font-medium text-white transition-colors hover:bg-[#243A33] disabled:cursor-default disabled:opacity-50";
export const ADMIN_LIGHT = "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 border border-[#c9cfc6] bg-white px-4 text-sm text-[#252B28] transition-colors hover:border-[#31594D] disabled:cursor-default disabled:opacity-50";
export const ADMIN_FIELD = "mt-1 min-h-11 w-full border border-[#c9cfc6] bg-white px-3 text-base text-[#252B28]";
export const ADMIN_CARD = "border border-[#dfe3db] bg-white p-5";

export const adminDate = (value: string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

/** The frame of every admin page: the menu, the admin key when it is needed, and what happened. */
export function AdminPage({ title, intro, state, children }: { title: string; intro?: string; state: AdminState; children: ReactNode }) {
  const pathname = usePathname();
  const [token, setToken] = useState("");

  return (
    <main className="min-h-screen bg-[#f7f5ef] px-4 pb-20 pt-28 text-[#252B28] sm:px-6">
      <div className="mx-auto max-w-6xl">
        <nav aria-label="Admin" className="flex flex-wrap gap-x-5 border-b border-[#dfe3db]">
          {PAGES.map(([path, label]) => {
            const active = pathname === `/admin/${path}`;
            return (
              <Link key={path} href={`/admin/${path}`} aria-current={active ? "page" : undefined} className={`-mb-px inline-flex min-h-11 items-center border-b-2 text-sm ${active ? "border-[#B98559] font-semibold" : "border-transparent text-[#5b645e] hover:text-[#252B28]"}`}>
                {label}
              </Link>
            );
          })}
        </nav>
        <h1 className="mt-8 font-serif text-3xl sm:text-4xl">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-base leading-7 text-[#5b645e]">{intro}</p>}

        {state.error && <p role="alert" className="mt-5 border-l-[3px] border-[#a8443a] bg-white px-4 py-3 text-sm text-[#8F3229]">{state.error}</p>}
        {state.notice && <p role="status" className="mt-5 border-l-[3px] border-[#31594D] bg-white px-4 py-3 text-sm">{state.notice}</p>}

        {state.needsToken ? (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              state.signIn(token);
            }}
            className={`${ADMIN_CARD} mt-8 max-w-md`}
          >
            <label className="block text-sm font-medium">
              Admin key
              <input type="password" autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} className={ADMIN_FIELD} />
            </label>
            <p className="mt-2 text-sm text-[#5b645e]">Or sign in with an account that has the admin role.</p>
            <button type="submit" disabled={!token.trim()} className={`${ADMIN_BUTTON} mt-4`}>Open</button>
          </form>
        ) : !state.data ? (
          !state.error && <p className="mt-8 text-sm text-[#5b645e]">Loading</p>
        ) : (
          <div className="mt-8 space-y-8">{children}</div>
        )}
      </div>
    </main>
  );
}
