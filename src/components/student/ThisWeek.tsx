"use client";
import { useCallback, useEffect, useState } from "react";
import { button, card, field, studentRequest } from "./Journal";

type Week = {
  challenge: null | { today: string; days: string[]; practised: string[]; goal: number; loves: number };
  word: boolean;
  extras: { id: string; title: string; note: string; fileName: string }[];
};
const NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** The practice week and the secret word. Shows nothing when neither is on. */
export function ThisWeek({ onLoves }: { onLoves: () => void }) {
  const [week, set] = useState<Week>(),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  const read = useCallback(() => studentRequest<Week>("week?offset=" + new Date().getTimezoneOffset()), []);
  useEffect(() => {
    // The rest of the page does not need this part, so a failure only leaves it out.
    read().then(set).catch(() => {});
  }, [read]);
  async function send(body: unknown, message: string) {
    wait(true);
    say("");
    try {
      await studentRequest("week", body);
      set(await read());
      say(message);
      return true;
    } catch (error) {
      say((error as Error).message);
      return false;
    } finally {
      wait(false);
    }
  }
  if (!week || (!week.challenge && !week.word && !week.extras.length)) return null;
  const c = week.challenge,
    done = c?.practised.length ?? 0,
    left = c ? c.goal - done : 0,
    today = c?.practised.includes(c.today);

  return (
    <section className={card} aria-labelledby="week-title">
      <h2 id="week-title" className="font-serif text-2xl">This week</h2>
      {c && (
        <>
          <p>
            {left > 0
              ? `Sit with your harmonium on ${c.goal} days this week, even for ten minutes, and receive ${c.loves} extra loves.`
              : `You practised on ${done} days this week. ${c.loves} extra loves are yours. ♡`}
          </p>
          <ol className="grid max-w-md grid-cols-7 gap-1.5 text-center text-xs">
            {c.days.map((day, index) => {
              const on = c.practised.includes(day);
              return (
                <li key={day} aria-label={`${NAMES[index]}, ${on ? "practised" : "no practice yet"}`} aria-current={day === c.today ? "date" : undefined}>
                  <span className={`mx-auto mb-1 grid aspect-square w-full max-w-11 place-items-center rounded-full border text-base ${on ? "border-[var(--jp-copper-ink)] bg-[var(--jp-copper-ink)] text-white" : day === c.today ? "border-2 border-[var(--jp-copper-ink)]" : "border-current/25"}`}>
                    {on ? "♡" : ""}
                  </span>
                  {NAMES[index].slice(0, 3)}
                </li>
              );
            })}
          </ol>
          {today ? (
            <p>{left > 0 ? `Today is kept. ${left} more ${left === 1 ? "day" : "days"} to go.` : "Today is kept."}</p>
          ) : (
            <button
              className={button}
              disabled={busy}
              onClick={async () => {
                if ((await send({ action: "practise", offset: new Date().getTimezoneOffset() }, "")) && left === 1) onLoves();
              }}
            >
              I practised today
            </button>
          )}
        </>
      )}
      {week.word && (
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget;
            if (await send({ action: "word", word: new FormData(form).get("word") }, "The word is right. Your extra is open.")) form.reset();
          }}
        >
          <label className="block">
            Did you hear the secret word? Write it here, and something opens for you.
            <input required name="word" className={field + " mt-2 max-w-sm"} maxLength={100} autoComplete="off" autoCapitalize="none" />
          </label>
          <button className={button + " mt-3"} disabled={busy}>Open</button>
        </form>
      )}
      {week.extras.length > 0 && (
        <ul className="space-y-3">
          {week.extras.map((extra) => (
            <li key={extra.id}>
              <a className="font-serif text-lg underline underline-offset-4" href={"/api/student/week?file=" + extra.id} target="_blank" rel="noopener">{extra.title}</a>
              {extra.note && <p className="whitespace-pre-line">{extra.note}</p>}
            </li>
          ))}
        </ul>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
