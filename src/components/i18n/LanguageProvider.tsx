"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { isLanguage, LANGUAGES_ENABLED, languageTag, type LanguageId } from "@/lib/i18n/languages";
import { translate, type Dictionary } from "@/lib/i18n/translate";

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
const STORE = "jp-language";
const ATTRIBUTES = ["aria-label", "title", "placeholder", "alt"];
/** What people wrote themselves is never translated, and neither is the menu with the language names. */
const SKIP = "script, style, textarea, [data-no-translate], [contenteditable]";

const LanguageContext = createContext<{ language: LanguageId; setLanguage: (id: LanguageId) => void }>({
  language: "en",
  setLanguage: () => {},
});
export const useLanguage = () => useContext(LanguageContext);

/** Puts the words of `dictionary` in place of the English ones, now and whenever the page changes. Returns the way back. */
function translatePage(dictionary: Dictionary) {
  const texts = new Map<Text, { en: string; shown: string }>();
  const attributes = new Map<Element, Map<string, { en: string; shown: string }>>();

  const text = (node: Text) => {
    const known = texts.get(node);
    const now = node.nodeValue ?? "";
    if (known?.shown === now || node.parentElement?.closest(SKIP)) return;
    const shown = translate(now, dictionary);
    if (shown === null || shown === now) return void texts.delete(node);
    texts.set(node, { en: now, shown });
    node.nodeValue = shown;
  };
  const attribute = (element: Element, name: string) => {
    const now = element.getAttribute(name);
    if (!now || attributes.get(element)?.get(name)?.shown === now || element.closest(SKIP)) return;
    const shown = translate(now, dictionary);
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

  useEffect(() => {
    if (!LANGUAGES_ENABLED) return;
    // A link can open the page in a language: ?lang=es
    const asked = new URLSearchParams(window.location.search).get("lang") ?? window.localStorage.getItem(STORE);
    // The server always sends English; the choice of this visitor is only known here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (isLanguage(asked)) show(asked);
  }, []);

  useEffect(() => {
    document.documentElement.lang = languageTag(language);
    if (language === "en") return;
    let undo = () => {};
    let left = false;
    LOAD[language]()
      .then((file) => {
        if (!left) undo = translatePage(file.default as Dictionary);
      })
      .catch(() => {});
    return () => {
      left = true;
      undo();
    };
  }, [language]);

  const setLanguage = useCallback((id: LanguageId) => {
    window.localStorage.setItem(STORE, id);
    show(id);
  }, []);
  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
