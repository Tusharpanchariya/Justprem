"use client";

import { useEffect, useState } from "react";

const KEY = "jp-reloaded-at";

/** A tab left open across an update, or a dropped connection, misses a file. One reload puts that right. */
export default function PageError() {
  const [stuck, setStuck] = useState(false);

  useEffect(() => {
    let last = Date.now();
    try {
      last = Number(sessionStorage.getItem(KEY));
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      // Without storage a second reload could not be stopped, so show the message instead.
    }
    if (navigator.onLine && Date.now() - last > 30_000) window.location.reload();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    else setStuck(true);
  }, []);

  if (!stuck) return null;
  return (
    <div
      style={{
        minHeight: "70vh",
        display: "grid",
        placeContent: "center",
        gap: 16,
        padding: 24,
        textAlign: "center",
      }}
    >
      <h1 style={{ margin: 0, fontSize: 32 }}>This page did not load</h1>
      <p style={{ margin: 0 }}>Please check your internet and try again.</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        style={{
          justifySelf: "center",
          minHeight: 48,
          padding: "0 28px",
          border: 0,
          borderRadius: 999,
          background: "#405d5e",
          color: "#fff",
          font: "inherit",
          cursor: "pointer",
        }}
      >
        Try again
      </button>
    </div>
  );
}
