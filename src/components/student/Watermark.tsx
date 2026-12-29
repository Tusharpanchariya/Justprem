"use client";

import { useEffect, useState } from "react";
import { studentApiFetch } from "@/lib/student/clientDataCache";

/** The student's name and email, so a picture or recording that is passed on shows whose it was. */
function useWatermark() {
  const [text, setText] = useState("");
  useEffect(() => {
    let closed = false;
    void (async () => {
      try {
        const response = await studentApiFetch("/api/student/watermark");
        if (!response.ok) return;
        const answer = (await response.json()) as { text: string };
        if (!closed) setText(answer.text);
      } catch {
        // The lesson matters more: it plays without the name.
      }
    })();
    return () => {
      closed = true;
    };
  }, []);
  return text;
}

/** Moves to another place every few seconds, so it cannot simply be cut off. Subtitles at the bottom stay free. */
const PLACES = ["left-[4%] top-[6%]", "right-[4%] top-[38%]", "left-[4%] top-[62%]", "right-[4%] top-[6%]", "left-[28%] top-[30%]"];

export function VideoWatermark() {
  const text = useWatermark();
  const [place, setPlace] = useState(0);
  useEffect(() => {
    const timer = window.setInterval(() => setPlace((now) => (now + 1) % PLACES.length), 12_000);
    return () => window.clearInterval(timer);
  }, []);
  if (!text) return null;
  return (
    <span aria-hidden="true" className={`jp-watermark pointer-events-none absolute max-w-[70%] truncate text-[11px] text-white/45 sm:text-sm ${PLACES[place]}`}>
      {text}
    </span>
  );
}

export function PdfWatermark() {
  const text = useWatermark();
  if (!text) return null;
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-around overflow-hidden">
      {[0, 1, 2, 3].map((row) => (
        <span key={row} className="-rotate-[18deg] whitespace-nowrap text-center text-sm font-medium text-[#1c2f29]/15 sm:text-base">
          {text}
        </span>
      ))}
    </div>
  );
}
