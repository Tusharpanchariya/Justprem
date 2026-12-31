/** The rule for "finish one, open the next". Pure functions, so the server and the tests use the same ones. */

/** Seconds of the video that were really played, as [from, to) pairs, sorted and without overlaps. */
export type PlayedRanges = [from: number, to: number][];

export const FINISHED_SHARE = 0.9;
export const WAITING_TEXT = "Stay with this lesson a little longer. When you finish it, the next one opens.";
export const QUIZ_WAITING_TEXT = "Read the short story of this lesson and answer its questions. Then the next one opens.";

/** The fastest speed of the player, with a little room for slow connections and rounding. */
const FASTEST = 1.5;
const GRACE_SECONDS = 5;

export const playedSeconds = (ranges: PlayedRanges) => ranges.reduce((total, [from, to]) => total + to - from, 0);

export function mergeRanges(ranges: PlayedRanges): PlayedRanges {
  const merged: PlayedRanges = [];
  for (const [from, to] of [...ranges].filter(([from, to]) => to > from).sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  return merged;
}

/** Adds what the browser reports, but never more than could be played since the last report. */
export function addPlayed(known: PlayedRanges, reported: PlayedRanges, secondsSinceLastReport: number): PlayedRanges {
  let room = Math.max(0, secondsSinceLastReport) * FASTEST + GRACE_SECONDS;
  let result = mergeRanges(known);
  for (const [from, to] of mergeRanges(reported)) {
    const before = playedSeconds(result);
    const next = mergeRanges([...result, [from, to]]);
    const added = playedSeconds(next) - before;
    if (added <= room) {
      result = next;
      room -= added;
      continue;
    }
    // Keep the part that fits, second by second from the start of the range.
    let end = from;
    while (end < to && room > 0) {
      if (!result.some(([a, b]) => end >= a && end < b)) room -= 1;
      end += 1;
    }
    return mergeRanges([...result, [from, end]]);
  }
  return result;
}

/** The browser knows the exact length of the file. The catalogue only guards against a made-up short one. */
const videoLength = (catalogueSeconds: number, reportedSeconds: number) =>
  reportedSeconds > 0 && reportedSeconds >= catalogueSeconds * 0.5 ? reportedSeconds : catalogueSeconds;

export function isPlayedToTheEnd(ranges: PlayedRanges, catalogueSeconds: number, reportedSeconds: number) {
  const length = videoLength(catalogueSeconds, reportedSeconds);
  const withinVideo = mergeRanges(ranges.map(([start, end]) => [Math.max(0, start), Math.min(length, end)]));
  return length > 0 && playedSeconds(withinVideo) >= Math.ceil(length * FINISHED_SHARE);
}

/** Where the first part starts that was jumped over. A gap of one second is only rounding, so a longer one goes first. */
export function firstMissingSecond(ranges: PlayedRanges, catalogueSeconds: number, reportedSeconds: number) {
  const gaps: PlayedRanges = [];
  let at = 0;
  for (const [from, to] of [...mergeRanges(ranges), [videoLength(catalogueSeconds, reportedSeconds), Infinity]]) {
    if (from > at) gaps.push([at, from]);
    at = Math.max(at, to);
  }
  return (gaps.find(([from, to]) => to - from > 1) ?? gaps[0])?.[0] ?? 0;
}

/**
 * The lessons whose short quiz still has to be answered before the next lesson opens. Any score is fine.
 * A lesson finished before its quiz was added never asks for it, so nobody loses a lesson that was open.
 */
export function lessonsWithQuizToDo(
  quizzes: { id: string; lesson_id?: string | null; scope: string; is_required: boolean; questionCount: number; created_at?: string | null }[],
  answeredQuizIds: ReadonlySet<string>,
  progress: ReadonlyMap<string, { status: string; completed_at?: string | null }>,
): ReadonlySet<string> {
  const toDo = new Set<string>();
  for (const quiz of quizzes) {
    if (quiz.scope !== "lesson" || !quiz.lesson_id || !quiz.is_required || !quiz.questionCount || answeredQuizIds.has(quiz.id)) continue;
    const lesson = progress.get(quiz.lesson_id);
    const finishedAt = lesson?.status === "completed" && lesson.completed_at ? Date.parse(lesson.completed_at) : NaN;
    if (quiz.created_at && finishedAt < Date.parse(quiz.created_at)) continue;
    toDo.add(quiz.lesson_id);
  }
  return toDo;
}

/**
 * The lessons a student can play. A lesson is open when it is the first one, when the one before it is finished and its
 * quiz is answered, or when it already has a progress row. Rows are only written for open lessons, so an opened lesson always stays open.
 */
export function openLessonIds(
  lessonIds: string[],
  progress: ReadonlyMap<string, { status: string }>,
  allOpen: boolean,
  quizToDo: ReadonlySet<string> = new Set(),
): ReadonlySet<string> {
  return new Set(
    lessonIds.filter(
      (id, index) =>
        allOpen ||
        index === 0 ||
        progress.has(id) ||
        (progress.get(lessonIds[index - 1])?.status === "completed" && !quizToDo.has(lessonIds[index - 1])),
    ),
  );
}
