"use client";

import PageError from "./error";

export default function GlobalError() {
  return (
    <html lang="en">
      <body
        style={{ margin: 0, background: "#f7f5ef", color: "#2f3330", fontFamily: "system-ui, sans-serif" }}
      >
        <PageError />
      </body>
    </html>
  );
}
