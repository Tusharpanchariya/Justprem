"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { PortalDialog } from "@/components/student/PortalDialog";
import { sameZone, usableZone, zonePlace } from "@/lib/lessonZones";
import { COUNTRY_WORDS, COUNTRY_ZONES, JOINED_ZONES } from "@/lib/timeZones";

type Place = { key: string; code: string; country: string; zone: string; cities: string[]; words: string[]; clock: Intl.DateTimeFormat };

/** Without accents and capitals, so "Zurich" finds "Zürich". */
const plain = (text: string) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

const countryOf = (zone: string) =>
  Object.keys(COUNTRY_ZONES).find((code) => COUNTRY_ZONES[code].split("|").some((one) => one.split(",")[0] === sameZone(zone)) || JOINED_ZONES[code]?.split(" ").includes(sameZone(zone))) ?? "";

function countryNames(lang: string) {
  const [own, english] = [lang, "en"].map((tag) => new Intl.DisplayNames([tag], { type: "region" }));
  return (code: string) => [own.of(code) ?? code, english.of(code) ?? code];
}

/** "16:21" and "UTC+5:45" at this moment, with summer time. */
function clockNow(format: Intl.DateTimeFormat, now: number) {
  const part = Object.fromEntries(format.formatToParts(now).map(({ type, value }) => [type, Number(value)]));
  const ahead = Math.round((Date.UTC(part.year, part.month - 1, part.day, part.hour, part.minute) - now) / 900_000) * 15;
  const minutes = Math.abs(ahead) % 60;
  return { time: `${String(part.hour).padStart(2, "0")}:${String(part.minute).padStart(2, "0")}`, utc: `UTC${ahead < 0 ? "−" : "+"}${Math.floor(Math.abs(ahead) / 60)}${minutes ? `:${minutes}` : ""}` };
}

function allPlaces(lang: string): Place[] {
  const names = countryNames(lang);
  return Object.entries(COUNTRY_ZONES)
    .flatMap(([code, zones]) => {
      const [country, english] = names(code);
      return zones.split("|").flatMap((line) => {
        const [id, ...more] = line.split(",");
        const zone = usableZone(id);
        if (!zone) return [];
        const clock = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
        return [{ key: `${code} ${id}`, code, country, zone, clock, // Kosovo uses the clock of another country, and is shown with its own city.
          cities: code === "XK" ? more : [zonePlace(zone), ...more], words: [country, english, code, ...(COUNTRY_WORDS[code]?.split(",") ?? [])] }];
      });
    })
    .sort((a, b) => a.country.localeCompare(b.country, lang));
}

/** 0: a name is exactly these words, 1: it starts with them, 2: a later word of it does, 3: they stand somewhere inside. -1: not found. */
function rank(names: string[], query: string) {
  const found = names.map(plain).map((name) => (name === query ? 0 : name.startsWith(query) ? 1 : name.includes(` ${query}`) ? 2 : query.length > 2 && name.includes(query) ? 3 : 9));
  const best = Math.min(...found);
  return best === 9 ? -1 : best;
}

/** The place whose clock is shown, and a window with every country to choose another one. */
export function ZoneChoice({ zone, lang, onChange }: { zone: string; lang: string; onChange: (zone: string) => void }) {
  const [open, setOpen] = useState(false);
  // Two countries can share one zone, so the chosen country is kept beside it.
  const [chosen, setChosen] = useState({ zone: "", code: "", city: "" });
  const mine = chosen.zone === zone;
  const code = mine ? chosen.code : countryOf(zone);
  const country = code ? countryNames(lang)(code)[0] : "";
  const city = mine ? chosen.city : zonePlace(zone);
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-base text-[var(--jp-muted)]">
      <span id="zone-label">Times in</span>
      <button type="button" id="zone-choice" aria-labelledby="zone-label zone-choice" aria-haspopup="dialog" onClick={() => setOpen(true)} className="inline-flex min-h-11 max-w-full cursor-pointer items-center gap-2 rounded-lg border border-[var(--jp-border)] bg-[var(--jp-surface)] px-3 py-2 text-left text-base text-[var(--jp-ink)] hover:border-[var(--jp-accent)]">
        <span data-no-translate>{country && plain(country) !== plain(city) ? `${country}, ${city}` : city}</span>
        <ChevronDown aria-hidden="true" className="h-4 w-4 shrink-0" />
      </button>
      {open && <ZoneDialog city={city} code={code} lang={lang} onClose={() => setOpen(false)} onPick={(place) => { setChosen(place); onChange(place.zone); setOpen(false); }} />}
    </div>
  );
}

function ZoneDialog({ city, code, lang, onClose, onPick }: { city: string; code: string; lang: string; onClose: () => void; onPick: (place: { zone: string; code: string; city: string }) => void }) {
  const places = useMemo(() => allPlaces(lang), [lang]);
  const [query, setQuery] = useState("");
  const [now, setNow] = useState(() => Date.now());
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const show = () => {
      const rows = list.current;
      const mine = rows?.querySelector<HTMLElement>("[aria-current]");
      if (rows && mine) rows.scrollTop += mine.getBoundingClientRect().top - rows.getBoundingClientRect().top - rows.clientHeight / 3;
      // On a phone the keyboard would cover the list, so it opens only when the student taps the field.
      if (window.matchMedia("(pointer: fine)").matches) input.current?.focus();
    };
    const frame = requestAnimationFrame(show);
    const timer = setInterval(() => setNow(Date.now()), 10_000);
    return () => { cancelAnimationFrame(frame); clearInterval(timer); };
  }, []);

  const words = plain(query);
  const shown = !words
    ? places.map((place) => ({ ...place, at: 0, found: undefined }))
    : places
        .map((place) => {
          const [byCountry, byCity] = [rank(place.words, words), rank(place.cities, words)];
          return { ...place, at: byCountry < 0 ? byCity : byCity < 0 ? byCountry : Math.min(byCountry, byCity), found: byCity < 0 ? undefined : place.cities.find((name) => rank([name], words) === byCity) };
        })
        .filter(({ at }) => at >= 0)
        .sort((a, b) => a.at - b.at);

  const pick = ({ zone, code, cities, found }: (typeof shown)[number]) => onPick({ zone, code, city: found ?? cities[0] });
  const move = (event: React.KeyboardEvent) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    const buttons = [...(list.current?.querySelectorAll("button") ?? [])];
    const next = buttons.indexOf(document.activeElement as HTMLButtonElement) + (event.key === "ArrowDown" ? 1 : -1);
    if (next < 0) input.current?.focus();
    else buttons[next]?.focus();
  };

  return (
    <PortalDialog title="Your country and time" onClose={onClose}>
      <form onKeyDown={move} onSubmit={(event) => { event.preventDefault(); if (words && shown[0]) pick(shown[0]); }}>
        <input ref={input} type="search" value={query} onChange={(event) => { setQuery(event.target.value); list.current?.scrollTo({ top: 0 }); }} aria-label="Search for a country or city" placeholder="Search for a country or city" autoComplete="off" enterKeyHint="search" className="min-h-12 w-full rounded-lg border border-[var(--jp-border)] bg-[var(--jp-bg)] px-3 text-base text-[var(--jp-ink)]" />
        <ul ref={list} aria-label="Countries" className="mt-3 h-[min(60dvh,30rem)] divide-y divide-[var(--jp-border)] overflow-y-auto overscroll-contain">
          {shown.map((place) => {
            const { time, utc } = clockNow(place.clock, now);
            const mine = place.code === code && place.cities.includes(city);
            return (
              <li key={place.key} data-no-translate>
                <button type="button" aria-current={mine || undefined} onClick={() => pick(place)} className={`flex min-h-14 w-full cursor-pointer items-center justify-between gap-4 px-3 py-2 text-left ${mine ? "bg-[var(--jp-accent)] text-[var(--jp-on-accent)]" : "text-[var(--jp-ink)] hover:bg-[var(--jp-surface-soft)]"}`}>
                  <span className="min-w-0">
                    <span className="block text-base">{place.country}</span>
                    <span className={`block text-sm ${mine ? "" : "text-[var(--jp-muted)]"}`}>{place.found && place.found !== place.cities[0] ? `${place.found}, ${place.cities[0]}` : place.cities[0]}</span>
                  </span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className="block text-base">{time}</span>
                    <span className={`block text-sm ${mine ? "" : "text-[var(--jp-muted)]"}`}>{utc}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {!shown.length && <li className="px-3 py-5 text-base leading-7 text-[var(--jp-ink)]">Nothing found. Try your country, or a big city near you.</li>}
        </ul>
      </form>
    </PortalDialog>
  );
}
