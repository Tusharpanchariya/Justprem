"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { Noto_Serif } from "next/font/google";
import { useRouter, useSearchParams } from "next/navigation";
import { AArrowDown, AArrowUp, ArrowLeft, Check, Copy, Download, ExternalLink, Music, Plus, Search } from "lucide-react";
import { PortalButton, PortalEmptyState, PortalLinkButton, PortalPageHeading, PortalTabs } from "@/components/student/PortalUI";
import { PICTURE_GROUPS, PICTURES, type Picture, type PictureGroup } from "@/data/picturesAndStories/pictures";
import type { Story, StoryBook, StoryLibrary } from "@/data/picturesAndStories/stories";

// The serif of the student area has no ṛ, ṣ or ṇ. This one has every letter of the Sanskrit names.
const noto = Noto_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], display: "swap", preload: false });

const HOME = "/student/pictures-and-stories";
const LINK = "font-semibold text-[var(--jp-copper-ink)] underline-offset-4 hover:underline";
const PILL = "inline-flex min-h-11 items-center rounded-md border px-3.5 text-sm font-semibold transition-colors";
const PILL_ON = "border-[var(--jp-accent)] bg-[var(--jp-accent)] text-[var(--jp-on-accent)]";
const PILL_OFF = "border-[var(--jp-border)] bg-[var(--jp-surface)] text-[var(--jp-ink)] hover:border-[var(--jp-accent)]";
const TITLE = `${noto.className} text-balance text-[var(--jp-ink)]`;

const pictureById = new Map(PICTURES.map((picture) => [picture.id, picture]));

/** The stories come from the server, for students of the course only. Never import them here: this file is public. */
const withLookups = (library: StoryLibrary) => ({
  ...library,
  storyById: new Map(library.stories.map((story) => [story.id, story])),
  kirtanById: new Map(library.kirtans.map((kirtan) => [kirtan.id, kirtan])),
});
const Library = createContext(withLookups({ stories: [], books: {} as StoryLibrary["books"], kirtans: [] }));
const useLibrary = () => useContext(Library);

/** Kṛṣṇa, Krishna and krsna become the same letters. */
const latin = (text: string) =>
  text
    .replace(/ṛ/g, "ri").replace(/Ṛ/g, "Ri").replace(/[śṣ]/g, "sh").replace(/[ŚṢ]/g, "Sh")
    .normalize("NFD").replace(/[\u0300-\u036f’']/g, "").toLowerCase();
const plain = (text: string) =>
  latin(text).replace(/sh/g, "s").replace(/ch/g, "c").replace(/ee/g, "i").replace(/oo/g, "u").replace(/w/g, "v");
const matches = (wanted: string, ...texts: string[]) => {
  const inside = plain(texts.join(" "));
  return plain(wanted.trim()).split(/\s+/).every((word) => inside.includes(word));
};

const minutes = (story: Story) => Math.max(1, Math.round(story.body.join(" ").split(/\s+/).length / 125));
const shortName = (picture: Picture) => picture.caption.split(",")[0];
const fileName = (picture: Picture) =>
  `just-prem-${latin(shortName(picture)).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}-${picture.id}.jpg`;

/** Kept on this device only. */
function useKept<T>(key: string, fallback: T, valid: (value: unknown) => value is T) {
  const [value, setValue] = useState<T>(() => {
    try {
      const kept: unknown = JSON.parse(window.localStorage.getItem(key) ?? "null");
      return valid(kept) ? kept : fallback;
    } catch {
      return fallback;
    }
  });
  const keep = (next: T) => {
    setValue(next);
    try {
      window.localStorage.setItem(key, JSON.stringify(next));
    } catch {}
  };
  return [value, keep] as const;
}
/** On a phone the student area scrolls inside its own frame, on a larger screen the whole page does. */
const scroller = () => {
  const main = document.getElementById("student-main");
  return main && window.getComputedStyle(main).overflowY === "auto" ? main : document.documentElement;
};
/** A story or picture opens at its first line, below the bar at the top of the student area. */
function useOpenAtTop() {
  useEffect(() => {
    // In braces: new browsers return a promise here, and an effect may only return its clean-up.
    scroller().scrollTo(0, 0);
  }, []);
}
const isList = (value: unknown): value is string[] => Array.isArray(value) && value.every((item) => typeof item === "string");
const isYes = (value: unknown): value is boolean => typeof value === "boolean";

/** How far down each list was when something in it was opened, so that going back returns there. */
const places = new Map<string, number>();
function useReturnToPlace(list: string) {
  useEffect(() => {
    const place = places.get(list);
    if (!place) return;
    // After the browser and the router have put the page where they want it.
    const frame = window.requestAnimationFrame(() => {
      places.delete(list);
      scroller().scrollTo(0, place);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [list]);
  return () => void places.set(list, scroller().scrollTop);
}

/** The library. It is only drawn after the page's data has come, so never on the server. */
export function PicturesAndStories({ library }: { library: StoryLibrary }) {
  const value = useMemo(() => withLookups(library), [library]);
  return (
    <Library.Provider value={value}>
      <LibraryPages />
    </Library.Provider>
  );
}

function LibraryPages() {
  const { stories: allStories, storyById } = useLibrary();
  const params = useSearchParams();
  const router = useRouter();
  const [search, setSearch] = useState({ stories: "", pictures: "" });
  const [evening, setEvening] = useKept<string[]>("jp-story-evening", [], isList);
  const picture = pictureById.get(params.get("picture") ?? "");
  const story = storyById.get(params.get("story") ?? "");
  const chosen = evening.flatMap((id) => storyById.get(id) ?? []);

  if (picture) return <PicturePage key={picture.id} picture={picture} />;
  if (story) {
    const kept = evening.includes(story.id);
    return (
      <StoryPage
        key={story.id}
        story={story}
        kept={kept}
        onKeep={() => setEvening(kept ? evening.filter((id) => id !== story.id) : [...evening, story.id])}
      />
    );
  }

  const view = params.get("view") === "pictures" ? "pictures" : params.get("view") === "evening" ? "evening" : "stories";
  return (
    <div className="space-y-7">
      <PortalPageHeading title="Pictures and stories" description="Tell a story, then sing. Find one for your kirtan, or a painting to look at and keep." />
      <PortalTabs
        ariaLabel="Pictures and stories"
        activeId={view}
        onChange={(id) => router.push(id === "stories" ? HOME : `${HOME}?view=${id}`, { scroll: false })}
        tabs={[
          { id: "stories", label: "Stories", badge: allStories.length },
          { id: "pictures", label: "Pictures", badge: PICTURES.length },
          { id: "evening", label: "My evening", badge: chosen.length || undefined },
        ]}
      />
      {view === "stories" && <StoryList kirtanId={params.get("kirtan") ?? ""} search={search.stories} onSearch={(stories) => setSearch({ ...search, stories })} />}
      {view === "pictures" && <PictureWall group={params.get("group") ?? ""} search={search.pictures} onSearch={(pictures) => setSearch({ ...search, pictures })} />}
      {view === "evening" && <Evening stories={chosen} onEmpty={() => setEvening([])} />}
    </div>
  );
}

function SearchField({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder: string }) {
  return (
    <label className="relative block min-w-0 flex-1 basis-64">
      <span className="sr-only">{label}</span>
      <Search aria-hidden="true" className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--jp-muted)]" />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="min-h-12 w-full border border-[var(--jp-border)] bg-[var(--jp-surface)] pl-10 pr-3 text-base"
      />
    </label>
  );
}

function StoryCards({ stories, onOpen }: { stories: Story[]; onOpen?: () => void }) {
  const { kirtanById } = useLibrary();
  return (
    <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
      {stories.map((story) => (
        <li key={story.id}>
          <Link href={`${HOME}?story=${story.id}`} onClick={onOpen} className="group block">
            <Image
              src={`/pictures/small/${story.picture}.webp`}
              alt=""
              width={640}
              height={480}
              unoptimized
              className="aspect-[4/3] w-full rounded-lg bg-[var(--jp-surface-soft)] object-cover"
              style={{ objectPosition: story.focus ?? "50% 40%" }}
            />
            <h3 className={`${TITLE} mt-3.5 text-xl leading-snug underline-offset-4 group-hover:underline`}>{story.title}</h3>
            <p className="mt-1.5 text-[0.95rem] leading-relaxed text-[var(--jp-ink)]">{story.teaser}</p>
            <p className="mt-1.5 text-sm text-[var(--jp-muted)]">
              {minutes(story)} min aloud, for {story.kirtans.map((id) => kirtanById.get(id)?.title).join(" or ")}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function StoryList({ kirtanId, search, onSearch }: { kirtanId: string; search: string; onSearch: (value: string) => void }) {
  const { stories: allStories, books, kirtans, kirtanById } = useLibrary();
  const router = useRouter();
  const keepPlace = useReturnToPlace(`stories ${kirtanId}`);
  const kirtan = kirtanById.get(kirtanId);
  const found = useMemo(
    () =>
      allStories.filter(
        (story) =>
          (!kirtan || story.kirtans.includes(kirtan.id)) &&
          matches(search, story.title, story.teaser, story.ref, story.opening, story.question, books[story.book].name, ...story.kirtans.map((id) => kirtanById.get(id)?.title ?? ""), ...story.body),
      ),
    [allStories, books, kirtanById, kirtan, search],
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <label className="block min-w-0 flex-1 basis-64">
          <span className="sr-only">What are you singing?</span>
          <select
            value={kirtan?.id ?? ""}
            onChange={(event) => router.push(event.target.value ? `${HOME}?kirtan=${event.target.value}` : HOME, { scroll: false })}
            className="min-h-12 w-full border border-[var(--jp-border)] bg-[var(--jp-surface)] px-3.5 text-base"
          >
            <option value="">What are you singing?</option>
            {kirtans.map((item) => (
              <option key={item.id} value={item.id}>{item.title}</option>
            ))}
          </select>
        </label>
        <SearchField label="Search the stories" value={search} onChange={onSearch} placeholder="A name, a word, a feeling" />
      </div>

      {kirtan && (
        <div className="border-l-[3px] border-[var(--jp-copper)] pl-4">
          <p lang="sa" className="text-2xl leading-relaxed text-[var(--jp-ink)] [font-family:var(--font-devanagari-serif)]">{kirtan.dev}</p>
          <p lang="sa-Latn" className={`${noto.className} text-lg italic text-[var(--jp-ink)]`}>{kirtan.iast}</p>
          <p className="mt-1 text-[var(--jp-muted)]">{kirtan.meaning}</p>
          <Link href={`/student/kirtan-guide?song=${kirtan.id}`} className={`${LINK} mt-1 inline-flex min-h-11 items-center gap-2 text-sm`}>
            <Music aria-hidden="true" className="h-4 w-4" /> Open in the Kirtan Guide
          </Link>
        </div>
      )}

      {!found.length ? (
        <PortalEmptyState title="No story matches that" description="Try a shorter word, or another kirtan." />
      ) : kirtan || search.trim() ? (
        <StoryCards stories={found} onOpen={keepPlace} />
      ) : (
        (Object.keys(books) as StoryBook[]).map((book) => (
          <section key={book} aria-labelledby={`book-${book}`} className="space-y-5 pb-4">
            <div>
              <h2 id={`book-${book}`} className={`${TITLE} text-2xl sm:text-3xl`}>{books[book].name}</h2>
              <p className="mt-1.5 max-w-2xl leading-relaxed text-[var(--jp-muted)]">{books[book].note}</p>
            </div>
            <StoryCards stories={found.filter((story) => story.book === book)} onOpen={keepPlace} />
          </section>
        ))
      )}
    </div>
  );
}

function BackLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={`${LINK} inline-flex min-h-11 items-center gap-2 text-sm`}>
      <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {children}
    </Link>
  );
}

function Neighbours({ before, after }: { before?: { href: string; name: string }; after?: { href: string; name: string } }) {
  return (
    <nav aria-label="More" className="mt-12 flex flex-wrap justify-between gap-x-8 gap-y-3 border-t border-[var(--jp-border)] pt-5">
      {[["Previous", before] as const, ["Next", after] as const].map(([label, to]) =>
        to ? (
          <Link key={label} href={to.href} className={`group max-w-sm py-1 ${label === "Next" ? "ml-auto text-right" : ""}`}>
            <span className="block text-sm text-[var(--jp-muted)]">{label}</span>
            <span className={`${TITLE} text-lg underline-offset-4 group-hover:underline`}>{to.name}</span>
          </Link>
        ) : null,
      )}
    </nav>
  );
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<"" | "done" | "failed">("");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
  };
  return (
    <PortalButton variant="secondary" onClick={() => void copy()}>
      {state === "done" ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
      <span aria-live="polite">{state === "done" ? "Copied" : state === "failed" ? "Copying is blocked here" : label}</span>
    </PortalButton>
  );
}

function StoryPage({ story, kept, onKeep }: { story: Story; kept: boolean; onKeep: () => void }) {
  useOpenAtTop();
  const { stories: allStories, kirtanById } = useLibrary();
  const [large, setLarge] = useKept<boolean>("jp-story-large", false, isYes);
  const picture = pictureById.get(story.picture)!;
  const at = allStories.indexOf(story);
  const link = (other?: Story) => other && { href: `${HOME}?story=${other.id}`, name: other.title };
  const text = [
    story.title, story.ref, story.opening, ...story.body,
    `${story.verse.text}\n${story.verse.meaning}\n${story.verse.ref}`, story.question, "Retold for Just Prem",
  ].join("\n\n");
  const reading = large ? "text-[1.55rem] leading-[1.65]" : "text-[1.18rem] leading-[1.7]";

  return (
    <article>
      <BackLink href={HOME}>All stories</BackLink>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
        <figure className="self-start lg:sticky lg:top-24">
          <Link href={`${HOME}?picture=${picture.id}`} className="block">
            <Image
              src={`/pictures/${picture.id}.jpg`}
              alt={picture.caption}
              width={picture.width}
              height={picture.height}
              priority
              unoptimized
              className="max-h-[70vh] w-full object-contain object-left-top"
            />
          </Link>
          <figcaption className="mt-3 text-sm leading-relaxed text-[var(--jp-muted)]">
            {story.pictureNote && <span className="block">{story.pictureNote}</span>}
            <Link href={`${HOME}?picture=${picture.id}`} className="underline underline-offset-4">{picture.caption}</Link>
          </figcaption>
        </figure>

        <div className="min-w-0 max-w-[42rem]">
          <h1 className={`${TITLE} text-3xl leading-tight sm:text-[2.6rem]`}>{story.title}</h1>
          <p className="mt-3 text-[var(--jp-muted)]">{story.ref}, about {minutes(story)} min aloud</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <PortalButton variant={kept ? "primary" : "secondary"} aria-pressed={kept} onClick={onKeep}>
              {kept ? <Check aria-hidden="true" className="h-4 w-4" /> : <Plus aria-hidden="true" className="h-4 w-4" />}
              {kept ? "In my evening" : "Add to my evening"}
            </PortalButton>
            <PortalButton variant="secondary" onClick={() => setLarge(!large)}>
              {large ? <AArrowDown aria-hidden="true" className="h-4 w-4" /> : <AArrowUp aria-hidden="true" className="h-4 w-4" />}
              {large ? "Smaller text" : "Larger text"}
            </PortalButton>
            <CopyButton text={text} label="Copy story" />
          </div>

          <p className={`${noto.className} mt-8 text-xl italic leading-relaxed text-[var(--jp-copper-ink)]`}>{story.opening}</p>
          <div className={`mt-6 space-y-[1em] text-[var(--jp-ink)] ${reading}`}>
            {story.body.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>

          <blockquote className="my-9 border-y border-[var(--jp-border)] py-6">
            <p lang="sa-Latn" className={`${noto.className} text-xl italic leading-relaxed text-[var(--jp-ink)]`}>{story.verse.text}</p>
            <p className="mt-2 text-lg text-[var(--jp-ink)]">{story.verse.meaning}</p>
            <p className="mt-1 text-sm text-[var(--jp-muted)]">{story.verse.ref}</p>
          </blockquote>

          <div className="space-y-7">
            <section>
              <h2 className={`${TITLE} text-xl`}>A question to sit with</h2>
              <p className="mt-1.5 text-lg leading-relaxed text-[var(--jp-ink)]">{story.question}</p>
            </section>
            <section>
              <h2 className={`${TITLE} text-xl`}>Then sing</h2>
              <ul className="mt-1.5">
                {story.kirtans.map((id) => (
                  <li key={id}>
                    <Link href={`/student/kirtan-guide?song=${id}`} className={`${LINK} inline-flex min-h-11 items-center gap-2`}>
                      <Music aria-hidden="true" className="h-4 w-4" /> <span>{kirtanById.get(id)?.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
            <section>
              <h2 className={`${TITLE} text-xl`}>Where it comes from</h2>
              {story.sourceNote && <p className="mt-1.5 leading-relaxed text-[var(--jp-muted)]">{story.sourceNote}</p>}
              <a href={story.source} target="_blank" rel="noopener noreferrer" className={`${LINK} inline-flex min-h-11 items-center gap-2`}>
                <ExternalLink aria-hidden="true" className="h-4 w-4" />
                <span>{story.source.includes("wikipedia") ? "Read about the tradition" : "Read the source in English"}</span>
              </a>
            </section>
          </div>
        </div>
      </div>
      <Neighbours before={link(allStories[at - 1])} after={link(allStories[at + 1])} />
    </article>
  );
}

function PictureWall({ group: asked, search, onSearch }: { group: string; search: string; onSearch: (value: string) => void }) {
  const keepPlace = useReturnToPlace(`pictures ${asked}`);
  const group = asked in PICTURE_GROUPS ? (asked as PictureGroup) : null;
  const found = useMemo(
    () => PICTURES.filter((item) => (!group || item.group === group) && matches(search, item.caption, item.artist, item.credit, PICTURE_GROUPS[item.group])),
    [group, search],
  );
  return (
    <div className="space-y-6">
      <SearchField label="Search the pictures" value={search} onChange={onSearch} placeholder="Lotus, flute, Bikaner" />
      <nav aria-label="Kinds of pictures" className="jp-scroll-x -mx-1 flex gap-2 px-1 py-1 sm:flex-wrap [&>a]:shrink-0">
        <Link href={`${HOME}?view=pictures`} scroll={false} aria-current={group ? undefined : "true"} className={`${PILL} ${group ? PILL_OFF : PILL_ON}`}>All</Link>
        {(Object.entries(PICTURE_GROUPS) as [PictureGroup, string][]).map(([id, name]) => (
          <Link key={id} href={`${HOME}?view=pictures&group=${id}`} scroll={false} aria-current={id === group ? "true" : undefined} className={`${PILL} ${id === group ? PILL_ON : PILL_OFF}`}>
            {name}
          </Link>
        ))}
      </nav>
      {found.length ? (
        <ul className="columns-2 gap-4 md:columns-3 2xl:columns-4">
          {found.map((item) => (
            <li key={item.id} className="mb-6 break-inside-avoid">
              <Link href={`${HOME}?picture=${item.id}`} onClick={keepPlace} className="group block">
                <Image
                  src={`/pictures/small/${item.id}.webp`}
                  alt=""
                  width={item.width}
                  height={item.height}
                  unoptimized
                  className="h-auto w-full bg-[var(--jp-surface-soft)]"
                />
                <span className="mt-2 block text-sm leading-snug text-[var(--jp-ink)] underline-offset-4 group-hover:underline">{item.caption}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <PortalEmptyState title="No picture matches that" description="Try a shorter word, or choose All." />
      )}
    </div>
  );
}

function PicturePage({ picture }: { picture: Picture }) {
  useOpenAtTop();
  const { stories: allStories } = useLibrary();
  const same = PICTURES.filter((item) => item.group === picture.group);
  const at = same.indexOf(picture);
  const link = (other?: Picture) => other && { href: `${HOME}?picture=${other.id}`, name: shortName(other) };
  const stories = allStories.filter((story) => story.picture === picture.id);
  const size = picture.kb > 999 ? `${(picture.kb / 1024).toFixed(1)} MB` : `${picture.kb} KB`;
  return (
    <article>
      <BackLink href={`${HOME}?view=pictures&group=${picture.group}`}>{PICTURE_GROUPS[picture.group]}</BackLink>
      <div className="mt-3 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:gap-10">
        <Image
          src={`/pictures/${picture.id}.jpg`}
          alt={picture.caption}
          width={picture.width}
          height={picture.height}
          priority
          unoptimized
          className="max-h-[82vh] w-full object-contain object-top lg:object-left-top"
        />
        <div className="min-w-0">
          <h1 className={`${TITLE} text-2xl leading-snug sm:text-3xl`}>{picture.caption}</h1>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={`/pictures/${picture.id}.jpg`} download={fileName(picture)} className="jp-button jp-button--primary">
              <Download aria-hidden="true" className="h-4 w-4" /> <span>Download picture</span>
            </a>
            <a href={picture.original} target="_blank" rel="noopener noreferrer" className="jp-button jp-button--secondary">
              <ExternalLink aria-hidden="true" className="h-4 w-4" /> <span>Full-size original</span>
            </a>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-[var(--jp-muted)]">
            The download is {picture.width} × {picture.height} pixels, {size}. The original opens at the museum or library and can be very large.
          </p>
          {stories.map((story) => (
            <p key={story.id} className="mt-5">
              <span className="block text-sm text-[var(--jp-muted)]">Its story</span>
              <Link href={`${HOME}?story=${story.id}`} className={`${LINK} text-lg`}>{story.title}</Link>
            </p>
          ))}
          <dl className="mt-6 space-y-4 border-t border-[var(--jp-border)] pt-5 text-[0.95rem] leading-relaxed [&_dt]:text-sm [&_dt]:text-[var(--jp-muted)]">
            {picture.artist && <div><dt>Artist</dt><dd>{picture.artist}</dd></div>}
            <div>
              <dt>Kept at</dt>
              <dd><a href={picture.page} target="_blank" rel="noopener noreferrer" className="underline underline-offset-4">{picture.place}</a></dd>
            </div>
            <div><dt>Licence</dt><dd>{picture.licence === "CC0" ? "CC0, free for any use" : "Public domain, free for any use"}</dd></div>
            <div><dt>Credit</dt><dd>{picture.credit}</dd></div>
          </dl>
          <div className="mt-4"><CopyButton text={picture.credit} label="Copy credit" /></div>
        </div>
      </div>
      <Neighbours before={link(same[at - 1])} after={link(same[at + 1])} />
    </article>
  );
}

function Evening({ stories, onEmpty }: { stories: Story[]; onEmpty: () => void }) {
  if (!stories.length) {
    return (
      <PortalEmptyState
        title="Your evening is empty"
        description="Open a story and choose “Add to my evening” to gather what you want to tell tonight."
        action={<PortalLinkButton href={HOME}>Choose a story</PortalLinkButton>}
      />
    );
  }
  return (
    <div className="space-y-7">
      <p className="text-[var(--jp-muted)]">
        Your stories in the order you added them, about {stories.reduce((sum, story) => sum + minutes(story), 0)} minutes in all. They are kept on this device.
      </p>
      <StoryCards stories={stories} />
      <PortalButton variant="secondary" onClick={onEmpty}>Empty this list</PortalButton>
    </div>
  );
}
