"use client";

import { Check, CloudDownload, X } from "lucide-react";
import { cancelSaving, removeSavedLesson, saveLesson, useSavedLesson } from "@/lib/student/savedLessons";

/** Saves a lesson inside the student area for watching without internet. `compact` shows only the icon. */
export function SaveLessonButton({ lessonId, title, compact = false }: { lessonId: string; title: string; compact?: boolean }) {
  const state = useSavedLesson(lessonId);
  const saving = state?.status === "saving";
  const saved = state?.status === "saved";
  const label = saving ? `Saving ${state.percent}%` : saved ? "Saved on this device" : state?.status === "failed" ? "Try saving again" : "Save to watch offline";
  const action = saving ? `Stop saving ${title}` : saved ? `Remove the saved copy of ${title}` : `Save ${title} to watch offline`;
  const Icon = saving ? X : saved ? Check : CloudDownload;

  return (
    <span className={compact ? "contents" : "inline-flex flex-wrap items-center gap-3"}>
      <button
        type="button"
        onClick={() => (saving ? cancelSaving(lessonId) : void (saved ? removeSavedLesson(lessonId) : saveLesson(lessonId)))}
        aria-label={action}
        title={state?.status === "failed" ? state.message : action}
        className={
          compact
            ? `inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 text-sm tabular-nums transition-colors hover:text-[var(--jp-ink)] ${
                state ? "text-[var(--jp-copper-ink)]" : "text-[var(--jp-muted)]"
              }`
            : "jp-button jp-button--secondary jp-button--sm"
        }
      >
        {compact && saving && `${state.percent}%`}
        <Icon aria-hidden="true" className={`h-4 w-4 ${saved ? "text-[var(--jp-accent)]" : ""}`} />
        {!compact && label}
      </button>
      {!compact && state?.status === "failed" && <span role="alert" className="text-sm text-[var(--jp-copper-ink)]">{state.message}</span>}
    </span>
  );
}
