"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Globe } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LANGUAGES_ENABLED, languageTag, OFFERED } from "@/lib/i18n/languages";

/** The button is styled by the page it stands on; the list has the colours of the website. */
export function LanguageMenu({ className = "", icon = false, up = false }: { className?: string; icon?: boolean; up?: boolean }) {
  const { language, setLanguage } = useLanguage();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent ? event.key === "Escape" : !box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", close);
    };
  }, [open]);

  if (!LANGUAGES_ENABLED) return null;
  const current = OFFERED.find((item) => item.id === language)!;

  return (
    <div ref={box} className="relative" data-no-translate>
      <button type="button" aria-label={`Language: ${current.name}`} aria-expanded={open} onClick={() => setOpen(!open)} className={className}>
        {icon && <Globe aria-hidden="true" className="h-4 w-4" />}
        <span className={icon ? "hidden text-xs font-semibold sm:inline" : ""}>{current.code}</span>
      </button>
      {open && (
        <ul
          className={`absolute z-50 min-w-48 border border-[#E5E8E2] bg-white py-1.5 text-[#252B28] shadow-xl ${icon ? "rounded-xl" : ""} ${
            up ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2"
          }`}
        >
          {OFFERED.map((item) => (
            <li key={item.id}>
              <button
                type="button"
                lang={languageTag(item.id)}
                aria-pressed={item.id === language}
                onClick={() => {
                  setLanguage(item.id);
                  setOpen(false);
                }}
                className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-6 px-4 text-left text-sm normal-case tracking-normal transition-colors hover:bg-[#EAEFEA] ${
                  item.id === language ? "font-semibold text-[#31594D]" : ""
                }`}
              >
                {item.name}
                {item.id === language && <Check aria-hidden="true" className="h-4 w-4" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
