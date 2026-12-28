"use client";

import { useStudentPortal, type ThemePreference } from "@/components/student/StudentShell";
import { THEME_COLOURS } from "@/lib/student/themeColours";

const MODES: [ThemePreference, string][] = [["light", "Light"], ["dark", "Dark"], ["system", "Automatic"]];

/** Light or dark, and the colour. The same choices open from the top bar and in Settings. */
export function ThemeChoices() {
  const { themePreference, setThemePreference, colour, setColour } = useStudentPortal();
  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm text-[var(--jp-muted)]">Light or dark</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {MODES.map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={themePreference === id}
              onClick={() => void setThemePreference(id)}
              className={`min-h-11 cursor-pointer rounded-full border px-4 text-sm font-semibold transition-colors ${
                themePreference === id
                  ? "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]"
                  : "border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="text-sm text-[var(--jp-muted)]">Colour</legend>
        <div className="mt-2 grid grid-cols-3 gap-1 sm:grid-cols-6">
          {THEME_COLOURS.map(({ id, label, swatch }) => (
            <button
              key={id}
              type="button"
              aria-pressed={colour === id}
              onClick={() => void setColour(id)}
              className="flex min-h-16 cursor-pointer flex-col items-center justify-center gap-1.5 rounded-md px-1 text-xs text-[var(--jp-ink)] hover:bg-[var(--jp-surface-soft)]"
            >
              <span
                aria-hidden="true"
                style={{ backgroundColor: swatch }}
                className={`h-7 w-7 rounded-full ${colour === id ? "outline-2 outline-offset-2 outline-[var(--jp-ink)]" : ""}`}
              />
              <span className={colour === id ? "font-semibold" : ""}>{label}</span>
            </button>
          ))}
        </div>
      </fieldset>
    </div>
  );
}
