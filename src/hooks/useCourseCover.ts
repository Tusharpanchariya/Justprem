import { useEffect } from "react";

const COVER = "data-jp-cover";
const LEAST = 3000;

/**
 * Covers lessons and PDFs (`.jp-protected`) while the keys of a computer screenshot are pressed:
 * Cmd+Shift on a Mac, Windows+Shift or Print Screen on Windows. They come back once the page is in use again.
 * A website is not told about screenshots by a phone's buttons, by an app or by another camera.
 */
export function useCourseCover() {
  useEffect(() => {
    const root = document.documentElement;
    const events = new AbortController();
    let since = 0;
    let timer = 0;

    const uncover = () => {
      window.clearTimeout(timer);
      if (!since) return;
      const left = since + LEAST - Date.now();
      if (left > 0) return void (timer = window.setTimeout(uncover, left));
      if (!document.hasFocus()) return; // the screenshot tool is still open
      since = 0;
      root.removeAttribute(COVER);
    };
    const cover = () => {
      if (!document.querySelector(".jp-protected")) return;
      since = Date.now();
      root.setAttribute(COVER, "");
      uncover();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "PrintScreen" || (event.metaKey && event.shiftKey)) cover();
    };
    const options = { capture: true, signal: events.signal };
    window.addEventListener("keydown", onKey, options);
    window.addEventListener("keyup", onKey, options);
    window.addEventListener("focus", uncover, { signal: events.signal });
    return () => {
      events.abort();
      window.clearTimeout(timer);
      root.removeAttribute(COVER);
    };
  }, []);
}
