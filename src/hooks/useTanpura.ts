"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { TANPURA_URL, tanpuraRateForSemitone } from "@/lib/music/tanpura";

/** The recorded tanpura, looping in the given key. Changing the key retunes it while it plays. */
export function useTanpura(semitone: number) {
  const player = useRef<HTMLAudioElement | null>(null);
  const [state, setState] = useState<"stopped" | "loading" | "playing" | "failed">("stopped");
  const rate = tanpuraRateForSemitone(semitone);

  useEffect(() => {
    if (player.current) player.current.playbackRate = rate;
  }, [rate]);

  useEffect(
    () => () => {
      player.current?.pause();
      player.current?.removeAttribute("src");
      player.current = null;
    },
    [],
  );

  const toggle = useCallback(async () => {
    if (player.current && !player.current.paused) {
      player.current.pause();
      setState("stopped");
      return;
    }
    if (!player.current) {
      player.current = new Audio(TANPURA_URL);
      player.current.loop = true;
      player.current.volume = 0.65;
      player.current.preservesPitch = false;
    }
    const audio = player.current;
    audio.playbackRate = rate;
    setState("loading");
    try {
      await audio.play();
      setState("playing");
    } catch {
      if (player.current === audio) setState(audio.paused && !audio.error ? "stopped" : "failed");
    }
  }, [rate]);

  return { state, toggle };
}
