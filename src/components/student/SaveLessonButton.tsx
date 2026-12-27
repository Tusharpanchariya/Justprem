"use client";

import { useState } from "react";
import { Bookmark } from "lucide-react";
import { toggleSavedLesson, useSavedLessons } from "@/lib/student/savedLessons";

/** Marks a lesson to find it again under Saved lessons. `compact` shows only the icon. */
export function SaveLessonButton({ lessonId, title, compact = false }: { lessonId: string; title: string; compact?: boolean }) {
  const lessons = useSavedLessons();
  const [failed, setFailed] = useState(false);
  const saved = Boolean(lessons?.has(lessonId));
  const action = saved ? `Remove ${title} from saved lessons` : `Save ${title} to find it again`;

  return (
    <span className={compact ? "contents" : "inline-flex flex-wrap items-center gap-3"}>
      <button
        type="button"
        disabled={!lessons}
        onClick={async () => {
          setFailed(false);
          setFailed(!(await toggleSavedLesson(lessonId)));
        }}
        aria-label={action}
        aria-pressed={saved}
        title={failed ? "The lesson could not be saved. Please try again." : action}
        className={
          compact
            ? `inline-flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center transition-colors hover:text-[var(--jp-ink)] ${
                saved ? "text-[var(--jp-copper-ink)]" : "text-[var(--jp-muted)]"
              }`
            : "jp-button jp-button--secondary jp-button--sm"
        }
      >
        <Bookmark aria-hidden="true" className={`h-4 w-4 ${saved ? "fill-current text-[var(--jp-copper-ink)]" : ""}`} />
        {!compact && (saved ? "Saved" : "Save lesson")}
      </button>
      {failed && (
        <span role="alert" className={compact ? "sr-only" : "text-sm text-[var(--jp-copper-ink)]"}>
          The lesson could not be saved. Please try again.
        </span>
      )}
    </span>
  );
}
