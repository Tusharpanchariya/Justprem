"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { isLanguage, LANGUAGES_FOR_ALL, LANGUAGES_FOR_SOME, languageTag, type LanguageId } from "@/lib/i18n/languages";
import { translate, type Dictionary } from "@/lib/i18n/translate";
import { VOICES_FOR_ALL } from "@/lib/i18n/voices";

const LOAD: Record<Exclude<LanguageId, "en">, () => Promise<{ default: unknown }>> = {
  es: () => import("@/lib/i18n/dictionaries/es.json"),
  fr: () => import("@/lib/i18n/dictionaries/fr.json"),
  it: () => import("@/lib/i18n/dictionaries/it.json"),
  de: () => import("@/lib/i18n/dictionaries/de.json"),
  pt: () => import("@/lib/i18n/dictionaries/pt.json"),
  ja: () => import("@/lib/i18n/dictionaries/ja.json"),
  ru: () => import("@/lib/i18n/dictionaries/ru.json"),
  hi: () => import("@/lib/i18n/dictionaries/hi.json"),
  zh: () => import("@/lib/i18n/dictionaries/zh.json"),
  "zh-Hant": () => import("@/lib/i18n/dictionaries/zh-Hant.json"),
};
/**
 * The words of the lesson stories, their questions and the kirtans. The server gives them only to students of the course,
 * so they never go into the files that every visitor can read. Kept while the page is open.
 */
const studentWords = new Map<LanguageId, Promise<Dictionary["text"]>>();
function loadStudentWords(language: LanguageId) {
  const known = studentWords.get(language);
  if (known) return known;
  const words = fetch(`/api/student/words/${language}`, { cache: "no-store" }).then((response) =>
    response.ok ? (response.json() as Promise<Dictionary["text"]>) : Promise.reject(),
  );
  studentWords.set(language, words);
  words.catch(() => studentWords.delete(language));
  return words;
}
const STORE = "jp-language";
/** The last answer of the server for this browser, so that the page does not wait for it every time. */
const OPEN_STORE = "jp-languages-open";
const signedIn = () => /(?:^|;\s*)sb-[^=]*-auth-token(?:\.\d+)?=./.test(document.cookie);
const ATTRIBUTES = ["aria-label", "title", "placeholder", "alt"];
/** What people wrote themselves is never translated, and neither is the menu with the language names. */
const SKIP = "script, style, textarea, [data-no-translate], [contenteditable]";
/** "Close" is the last part of a kirtan. On a button it means something else, and has its own line in the word lists. */
const meant = (value: string, element: Element | null) =>
  value.trim() === "Close" && element?.closest("button") ? value.replace("Close", "Close the window") : value;

type Languages = {
  language: LanguageId;
  setLanguage: (id: LanguageId) => void;
  /** The languages are there for this visitor. */
  open: boolean;
  /** The spoken lessons too. */
  voices: boolean;
};
const LanguageContext = createContext<Languages>({ language: "en", setLanguage: () => {}, open: false, voices: false });
export const useLanguage = () => useContext(LanguageContext);

/** Puts the words of `dictionary` in place of the English ones, now and whenever the page changes. Returns the way back. */
function translatePage(dictionary: Dictionary) {
  const texts = new Map<Text, { en: string; shown: string }>();
  const attributes = new Map<Element, Map<string, { en: string; shown: string }>>();

  const text = (node: Text) => {
    const known = texts.get(node);
    const now = node.nodeValue ?? "";
    if (known?.shown === now || node.parentElement?.closest(SKIP)) return;
    const shown = translate(meant(now, node.parentElement), dictionary);
    if (shown === null || shown === now) return void texts.delete(node);
    texts.set(node, { en: now, shown });
    node.nodeValue = shown;
  };
  const attribute = (element: Element, name: string) => {
    const now = element.getAttribute(name);
    if (!now || attributes.get(element)?.get(name)?.shown === now || element.closest(SKIP)) return;
    const shown = translate(meant(now, element), dictionary);
    if (shown === null || shown === now) return;
    if (!attributes.has(element)) attributes.set(element, new Map());
    attributes.get(element)!.set(name, { en: now, shown });
    element.setAttribute(name, shown);
  };
  const all = (root: Node) => {
    if (root instanceof Text) return text(root);
    if (!(root instanceof Element)) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) text(walker.currentNode as Text);
    for (const element of [root, ...root.querySelectorAll(ATTRIBUTES.map((name) => `[${name}]`).join())])
      for (const name of ATTRIBUTES) attribute(element, name);
  };

  const observer = new MutationObserver((changes) => {
    for (const { type, target, addedNodes, attributeName, removedNodes } of changes) {
      if (type === "characterData") text(target as Text);
      else if (type === "attributes") attribute(target as Element, attributeName!);
      else {
        addedNodes.forEach(all);
        removedNodes.forEach((node) => {
          if (node instanceof Text && !node.isConnected) texts.delete(node);
        });
      }
    }
  });
  all(document.body);
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });

  return () => {
    observer.disconnect();
    for (const [node, { en, shown }] of texts) if (node.nodeValue === shown) node.nodeValue = en;
    for (const [element, names] of attributes)
      for (const [name, { en, shown }] of names) if (element.getAttribute(name) === shown) element.setAttribute(name, en);
  };
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, show] = useState<LanguageId>("en");
  const [listed, setListed] = useState(false);
  const open = LANGUAGES_FOR_ALL || listed;
  const voices = LANGUAGES_FOR_ALL ? VOICES_FOR_ALL : listed;
  const pathname = usePathname();
  const inCourse = pathname.startsWith("/student");
  const asking = useRef(false);

  // While the languages are open for some accounts only, the server says whether this is one of them.
  // Visitors who are not signed in are never asked about, and see the website as it was.
  useEffect(() => {
    if (!LANGUAGES_FOR_SOME) return;
    const answer = (yes: boolean) => {
      setListed(yes);
      if (!yes) show("en");
      try {
        if (yes) window.localStorage.setItem(OPEN_STORE, "1");
        else window.localStorage.removeItem(OPEN_STORE);
      } catch {}
    };
    if (!signedIn()) {
      asking.current = false;
      return answer(false);
    }
    if (asking.current) return;
    asking.current = true;
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (window.localStorage.getItem(OPEN_STORE)) setListed(true);
    } catch {}
    fetch("/api/student/languages", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then((data: { open?: boolean }) => answer(data.open === true))
      .catch(() => {
        asking.current = false;
      });
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    // A link can open the page in a language: ?lang=es
    const asked = new URLSearchParams(window.location.search).get("lang") ?? window.localStorage.getItem(STORE);
    // The server always sends English; the choice of this visitor is only known here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isLanguage(asked)) show(asked);
  }, [open]);

  useEffect(() => {
    document.documentElement.lang = languageTag(language);
    if (language === "en") return;
    let undo = () => {};
    let left = false;
    LOAD[language]()
      .then(async (file) => {
        const dictionary = file.default as Dictionary;
        if (left) return;
        undo = translatePage(dictionary);
        if (!inCourse || !signedIn()) return;
        const words = await loadStudentWords(language);
        if (left) return;
        undo();
        undo = translatePage({ ...dictionary, text: { ...dictionary.text, ...words } });
      })
      .catch(() => {});
    return () => {
      left = true;
      undo();
    };
  }, [language, inCourse]);

  const setLanguage = useCallback((id: LanguageId) => {
    window.localStorage.setItem(STORE, id);
    show(id);
  }, []);
  const value = useMemo(() => ({ language, setLanguage, open, voices }), [language, setLanguage, open, voices]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
