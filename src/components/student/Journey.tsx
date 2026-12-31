"use client";
import { useEffect, useRef, useState } from "react";
import { COURSE_MODULES } from "@/data/courseData";
import { button, card, field, studentRequest } from "./Journal";
import { putFile } from "@/hooks/useAdminData";
import { openPdf } from "@/lib/student/pdfjs";
async function sharePicture() {
  const loading = await openPdf("/api/student/certificate");
  try {
    const page = await (await loading.promise).getPage(1);
    const canvas = document.createElement("canvas"),
      viewport = page.getViewport({ scale: 2 });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    const link = document.createElement("a");
    link.href = canvas.toDataURL();
    link.download = "Awakening.png";
    link.click();
  } finally {
    await loading.destroy();
  }
}

type JourneyData = {
  kirtans: { id: string; title: string }[];
  name: string;
  email: string;
  completed: string[];
  practised: string[];
  ready: boolean;
  dismissed: string[];
  returning: boolean;
  loves: number;
  olderRecordings: { id: string; created_at: string }[];
  gift: { loves: number; euros: number; until: string | null };
  review: null | { message: string; show_name: boolean; rating: number };
  submission: null | { id: string; status: string; words: string; url: string };
  certificate: null | { student_name: string; name_confirmed_at: string | null };
};
async function duration(file: Blob) {
  const media = document.createElement("video"),
    src = URL.createObjectURL(file);
  try {
    return await new Promise<number>((resolve, reject) => {
      media.onloadedmetadata = () => {
        if (Number.isFinite(media.duration)) resolve(media.duration);
        else media.currentTime = 1e8;
      };
      media.onseeked = () => resolve(media.duration);
      media.onerror = () => reject(Error("Choose a playable recording."));
      media.src = src;
    });
  } finally {
    URL.revokeObjectURL(src);
  }
}
function Recording({ kirtans, refresh }: { kirtans: JourneyData["kirtans"]; refresh: () => Promise<void> }) {
  const [audio, set] = useState<Blob>(),
    [recording, record] = useState(false),
    [error, say] = useState(""),
    [busy, wait] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null),
    start = useRef(0);
  const [secondsRecorded, setSecondsRecorded] = useState(0);
  useEffect(
    () => () => {
      recorder.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  async function capture() {
    if (recording) {
      recorder.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const r = new MediaRecorder(stream);
      recorder.current = r;
      const parts: Blob[] = [];
      r.ondataavailable = (e) => parts.push(e.data);
      r.onstop = () => {
        setSecondsRecorded(Math.min(300, (Date.now() - start.current) / 1000));
        stream.getTracks().forEach((t) => t.stop());
        set(new Blob(parts, { type: r.mimeType.split(";")[0] }));
        record(false);
      };
      r.start();
      record(true);
      start.current = Date.now();
      setTimeout(() => {
        if (r.state === "recording") r.stop();
      }, 300000);
    } catch {
      say("Check microphone permissions or upload a recording.");
    }
  }
  return (
    <form
      className={card}
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          file = f.get("file");
        const blob = file instanceof File && file.size ? file : audio;
        if (!blob || blob.size > 250 * 1024 * 1024) return say("Choose audio or video up to 250 MB.");
        wait(true);
        say("");
        try {
          const seconds = blob === audio ? secondsRecorded : await duration(blob);
          if (!Number.isFinite(seconds) || seconds > 300) throw Error("Please keep it to five minutes.");
          const upload = await studentRequest<{ uploadUrl: string; path: string }>("journey", { action: "upload" });
          if (!(await putFile(upload.uploadUrl, blob))) throw Error("Upload failed. Please try again.");
          await studentRequest("journey", {
            action: "send",
            path: upload.path,
            kirtan: f.get("kirtan"),
            words: f.get("words"),
            share: f.has("share"),
            seconds,
          });
          await refresh();
        } catch (err) {
          say((err as Error).message);
        } finally {
          wait(false);
        }
      }}
    >
      <p>
        You have walked the whole path. Now sing one kirtan for us, just as you are. It does not need to be perfect. We
        listen with the heart.
      </p>
      <select className={field} name="kirtan" aria-label="Choose a kirtan">
        {kirtans.map((k) => (
          <option key={k.id} value={k.id}>
            {k.title}
          </option>
        ))}
      </select>
      <button type="button" className={button} onClick={capture}>
        {recording ? "Stop recording" : audio ? "Record again" : "Record audio"}
      </button>
      {audio && <p>Recorded · {Math.round(secondsRecorded)} seconds</p>}
      <label className="block">
        Or upload audio or video · up to 5 minutes
        <input type="file" className={field} name="file" accept="audio/*,video/*" />
      </label>
      <textarea className={field} name="words" placeholder="A few words, if you like" maxLength={2000} />
      <label className="block">
        <input name="share" type="checkbox" /> You may share my kirtan on your website or Instagram
      </label>
      <button className={button} disabled={recording || busy}>
        {busy ? "Sending…" : "Send a kirtan"}
      </button>
      <p role="alert">{error}</p>
    </form>
  );
}
export function Journey({ reviewOnly = false }: { reviewOnly?: boolean }) {
  const [invitation, invite] = useState(false);
  const [d, set] = useState<JourneyData>(),
    [notice, say] = useState(""),
    [busy, wait] = useState(false);
  async function refresh() {
    set(await studentRequest<JourneyData>("journey"));
  }
  useEffect(() => {
    studentRequest<JourneyData>("journey")
      .then(set)
      .catch((e) => say(e.message));
  }, []);
  async function send(body: unknown, message = "") {
    wait(true);
    try {
      await studentRequest("journey", body);
      await refresh();
      say(message);
    } catch (e) {
      say((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const prompt = d?.certificate ? "finish" : d?.completed.includes("module-2") ? "module2" : "";
  useEffect(() => {
    if (prompt && d && !d.review && !d.dismissed.includes(prompt)) {
      studentRequest<{ show: boolean }>("journey", { action: "dismiss", key: prompt })
        .then((result) => {
          if (result.show) invite(true);
        })
        .catch(() => {});
    }
  }, [d, prompt]);
  if (!d) return <p role="status">{notice}</p>;
  const item = d.submission,
    cert = d.certificate;

  return (
    <section className={card}>
      {!reviewOnly && (
        <>
          <h2 className="font-serif text-2xl">♡ {d.loves} loves</h2>
          <svg
            width="150"
            height="88"
            viewBox="0 0 160 90"
            role="img"
            aria-label={d.practised.length + " of 5 petals open"}
          >
            {[0, -32, 32, -64, 64].map((angle, i) => (
              <path
                key={angle}
                transform={"rotate(" + angle + " 80 82)"}
                d="M80 82 Q44 50 80 5 Q116 50 80 82"
                stroke="currentColor"
                fill={i < d.practised.length ? "var(--jp-copper-ink)" : "none"}
              />
            ))}
          </svg>
          <p>
            {d.returning ? "Good to see you again. Your lotus waited for you." : "Your lotus is opening."}{" "}
            {d.practised.length} of 5 modules closed with practice.
          </p>
          {COURSE_MODULES.filter((m) => d.completed.includes(m.id) && !d.practised.includes(m.id)).map((m) => (
            <form
              key={m.id}
              className={card}
              onSubmit={(e) => {
                e.preventDefault();
                void send({ action: "close", module: m.id, practised: true });
              }}
            >
              <h3>{m.title}</h3>
              <p>Before you go on, sit with your harmonium once more. What has changed for you in this module?</p>
              {/* NOTEBOOK-PAUSED:
              <a
                className="underline"
                href={"/student/courses/recorded-bhakti-foundation/lessons/" + m.lessons.at(-1)?.id + "?notes=1"}
              >
                Write one line in My notes
              </a>
              */}
              <label className="block">
                <input required type="checkbox" /> I have practised this
              </label>
              <button disabled={busy} className={button}>
                Close module
              </button>
            </form>
          ))}
          {item && (
            <div className={card}>
              {item.status === "waiting" && (
                <p>Your kirtan has arrived. One of your teachers will listen and write to you within 7 days.</p>
              )}
              <p>{item.words}</p>
              {item.url && (
                <>
                  <video className="max-h-72 w-full" controls src={item.url} />
                  <button
                    disabled={busy}
                    className={button}
                    onClick={() => {
                      if (confirm("Delete your recording?")) void send({ action: "delete", id: item.id });
                    }}
                  >
                    Delete recording
                  </button>
                </>
              )}
            </div>
          )}
          {d.olderRecordings?.map((row) => (
            <button
              key={row.id}
              className={button}
              disabled={busy}
              onClick={() => {
                if (confirm("Delete this earlier recording?")) void send({ action: "delete", id: row.id });
              }}
            >
              Delete recording from {new Date(row.created_at).toLocaleString()}
            </button>
          ))}
          {d.ready && !cert && item?.status !== "waiting" && <Recording kirtans={d.kirtans} refresh={refresh} />}
          {cert && (
            <div className={card}>
              <h3>You did it, {d.name.split(" ")[0]}</h3>
              <p>
                From one shy Sa to a whole kirtan. Thank you for trusting us with your voice. Your teachers wrote to
                you, and your certificate is ready.
              </p>
              {cert.name_confirmed_at ? (
                <div className="flex flex-wrap gap-2">
                  <a className={button} href="/api/student/certificate">
                    Download PDF
                  </a>
                  <button
                    className={button}
                    onClick={() => sharePicture().catch(() => say("Could not prepare picture."))}
                  >
                    Share picture
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void send({ action: "confirm", name: new FormData(e.currentTarget).get("name") });
                  }}
                >
                  <label>
                    How shall we write your name?
                    <input required name="name" className={field} maxLength={120} defaultValue={cert.student_name} />
                  </label>
                  <button className={button} disabled={busy}>
                    Confirm name
                  </button>
                </form>
              )}
            </div>
          )}
          {d.gift.until && (
            <p>
              Your {d.gift.loves} loves are now a gift of €{d.gift.euros}. Use it for your own harmonium, a book, or the
              next step on the path. Use by {new Date(d.gift.until).toLocaleDateString()}.
            </p>
          )}
        </>
      )}
      {d.completed.includes("module-1") && (
        <>
          {!d.review && invitation && (
            <p>
              How is your journey so far? A few words from you can help someone else to begin.{" "}
              <button className={button} onClick={() => invite(false)}>
                Not now
              </button>
            </p>
          )}
          <details id="review" open={invitation}>
            <summary className="cursor-pointer">{d.review ? "Edit review" : "Write a review"}</summary>
            <form
              className={card}
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                void send(
                  {
                    action: "review",
                    rating: Number(f.get("rating")),
                    message: f.get("message"),
                    show_name: f.has("show"),
                  },
                  "Your review is waiting for moderation.",
                );
              }}
            >
              <p>
                {d.name} · {d.email} · Awakening · Level 1
              </p>
              <select
                className={field}
                name="rating"
                required
                defaultValue={d.review?.rating ?? ""}
                aria-label="Rating"
              >
                <option value="">Rating</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {"★".repeat(n)}
                  </option>
                ))}
              </select>
              <textarea
                className={field}
                name="message"
                required
                minLength={10}
                maxLength={2000}
                defaultValue={d.review?.message}
                aria-label="Review"
              />
              <label className="block">
                <input type="checkbox" defaultChecked={d.review?.show_name} name="show" /> You may show my name and
                photo
              </label>
              <button className={button} disabled={busy}>
                Submit review
              </button>
            </form>
          </details>
        </>
      )}
      <p role="status">{notice}</p>
    </section>
  );
}
