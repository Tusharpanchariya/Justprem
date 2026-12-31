export type Dictionary = {
  /** English text exactly as it stands on the page, and its translation. */
  text: Record<string, string>;
  /** Sentences with a lesson name or a number in them. */
  patterns: Record<"video" | "play" | "lesson" | "module" | "save" | "follow" | "notstarted" | "level" | "speed" | "minutes", string>;
};

const fill = (pattern: string, value: string) => (pattern.includes("{}") ? pattern.replace("{}", value) : `${pattern} ${value}`);

/** The translation of one piece of text, or null when there is none: the English then stays. */
export function translate(source: string, { text, patterns: p }: Dictionary): string | null {
  const key = source.trim().replace(/\s+/g, " ");
  if (!key) return null;
  const found = find(key);
  return found === null ? null : source.replace(/\S[\s\S]*\S|\S/, () => found);

  function find(value: string): string | null {
    if (Object.hasOwn(text, value)) return text[value];
    let m: RegExpExecArray | null;
    const name = (title: string) => text[title] ?? title;
    if ((m = /^(\d+)m$/.exec(value))) return fill(p.minutes, m[1]);
    if ((m = /^Speed (\S+) times\. Change speed$/.exec(value))) return fill(p.speed, m[1]);
    if ((m = /^(\d+) of (\d+) done$/.exec(value))) return text["0 of 4 done"]?.replace("0", m[1]).replace("4", m[2]) ?? null;
    if ((m = /^Lesson (\d+\.\d+)$/.exec(value))) return fill(p.lesson, m[1]);
    if ((m = /^Level (\d+)(?:, (.+))?$/.exec(value))) return `${fill(p.level, m[1])}${m[2] ? `, ${name(m[2])}` : ""}`;
    if ((m = /^Module (\d+)(?:, (.+))?$/.exec(value))) return `${p.module} ${m[1]}${m[2] ? `, ${name(m[2])}` : ""}`;
    if ((m = /^Video: (.+)$/.exec(value))) return p.video + name(m[1]);
    if ((m = /^Play (.+)$/.exec(value))) return p.play + name(m[1]);
    if ((m = /^Save (.+) to find it again$/.exec(value))) return fill(p.save, name(m[1]));
    if ((m = /^Follow the harmonium chord flow and vocal melody for (.+)\.$/.exec(value))) return fill(p.follow, name(m[1]));
    if ((m = /^(\d+\.\d+) (.+?)(, Not Started)?$/.exec(value)) && Object.hasOwn(text, m[2]))
      return `${m[1]} ${text[m[2]]}${m[3] ? `, ${p.notstarted}` : ""}`;
    if ((m = /^(.+?) · (.+)$/.exec(value))) {
      const [left, right] = [find(m[1]), find(m[2])];
      if (left !== null || right !== null) return `${left ?? m[1]} · ${right ?? m[2]}`;
    }
    return null;
  }
}
