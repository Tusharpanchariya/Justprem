"use client";

import { useCallback, useEffect, useState } from "react";

const TOKEN_KEY = "jp_admin_resources_token";

const authHeaders = (): Record<string, string> => {
  const token = window.sessionStorage.getItem(TOKEN_KEY)?.trim();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

type SendOptions = { method?: "POST" | "PATCH" | "DELETE"; said?: string; reload?: boolean };

/** Reads and writes one admin address. Every answer is checked on the server, this only shows what it says. */
export function useAdminData<T>(path: string) {
  const [data, setData] = useState<T | null>(null);
  const [needsToken, setNeedsToken] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const response = await fetch(path, { headers: authHeaders(), cache: "no-store", signal });
        if (response.status === 401 || response.status === 403) return setNeedsToken(true);
        const body = (await response.json()) as T & { error?: string };
        if (!response.ok) return setError(body.error || "This page could not be loaded.");
        setNeedsToken(false);
        setError("");
        setData(body);
      } catch {
        if (!signal?.aborted) setError("There is no connection. Please try again.");
      }
    },
    [path],
  );

  useEffect(() => {
    const controller = new AbortController();
    // Loading the page's data is the outside work of this effect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  /** Sends one change and loads the page again. Returns the answer, or null when it did not work. */
  const send = async <R = Record<string, unknown>>(body: unknown, { method = "POST", said = "Saved.", reload = true }: SendOptions = {}): Promise<R | null> => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch(path.split("?")[0], { method, headers: { ...authHeaders(), "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (response.status === 401 || response.status === 403) {
        setNeedsToken(true);
        return null;
      }
      const answer = (await response.json()) as R & { error?: string; notice?: string };
      if (!response.ok) {
        setError(answer.error || "This could not be saved.");
        return null;
      }
      setNotice(answer.notice ?? said);
      if (reload) await load();
      return answer;
    } catch {
      setError("There is no connection. Please try again.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const signIn = (token: string) => {
    window.sessionStorage.setItem(TOKEN_KEY, token.trim());
    void load();
  };

  return { data, error, notice, busy, needsToken, load, send, signIn, setError, setNotice };
}

export type AdminState = Pick<ReturnType<typeof useAdminData>, "error" | "notice" | "needsToken" | "signIn"> & { data: unknown };

/** Sends a file straight to storage, so its size is not limited by the website's server. */
export async function putFile(url: string, file: Blob) {
  const response = await fetch(url, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file }).catch(() => null);
  return Boolean(response?.ok);
}
