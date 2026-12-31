"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Check, Globe } from "lucide-react";
import { useLanguage } from "@/components/i18n/LanguageProvider";
import { LANGUAGES_ENABLED, languageTag, OFFERED } from "@/lib/i18n/languages";
import { voiceFor, VOICES_ENABLED } from "@/lib/i18n/voices";

const SPOKEN = OFFERED.filter(({ id }) => id === "en" || voiceFor(id));
/** The languages the lessons are spoken in stand apart from the ones that only have the texts. */
const GROUPS = VOICES_ENABLED
  ? [
      { title: "Spoken lessons", items: SPOKEN },
      { title: "Text and subtitles", items: OFFERED.filter((item) => !SPOKEN.includes(item)) },
    ]
  : [{ title: "", items: OFFERED }];

/** The button is styled by the page it stands on; the list has the colours of the website. `request` is for signed-in students. */
export function LanguageMenu({ className = "", icon = false, up = false, request = false }: { className?: string; icon?: boolean; up?: boolean; request?: boolean }) {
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
    <div ref={box} className="relative">
      <button type="button" data-no-translate aria-label={`Language: ${current.name}`} aria-expanded={open} onClick={() => setOpen(!open)} className={className}>
        {icon && <Globe aria-hidden="true" className="h-4 w-4" />}
        <span className={icon ? "hidden text-xs font-semibold sm:inline" : ""}>{current.code}</span>
      </button>
      {open && (
        <div
          className={`absolute z-50 max-h-[min(42rem,78vh)] min-w-56 overflow-y-auto overscroll-contain border border-[#E5E8E2] bg-white py-1.5 text-[#252B28] shadow-xl ${icon ? "rounded-xl" : ""} ${
            up ? "bottom-full left-0 mb-2" : "right-0 top-full mt-2"
          }`}
        >
          {GROUPS.map(({ title, items }, index) => (
            <div key={title} className={index ? "mt-1.5 border-t border-[#E5E8E2] pt-1.5" : ""}>
              {title && <p className="px-4 pb-1 pt-2 text-xs normal-case tracking-normal text-[#5B665F]">{title}</p>}
              <ul data-no-translate>
                {items.map((item) => (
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
            </div>
          ))}
          {request && VOICES_ENABLED && (
            <div className="sticky -bottom-1.5 mt-1.5 border-t border-[#E5E8E2] bg-white py-1.5">
              <Link href="/student/help#language" onClick={() => setOpen(false)} className="flex min-h-11 items-center px-4 text-sm font-medium text-[#31594D] transition-colors hover:bg-[#EAEFEA]">
                Request another language
              </Link>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
