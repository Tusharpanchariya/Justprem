"use client";

import { useLanguage } from "@/components/i18n/LanguageProvider";
import { languageTag, type LanguageId } from "@/lib/i18n/languages";

const euro = (amount: number) => `€${Number(amount).toLocaleString("en-GB")}`;
const at = (date: string) => new Date(`${date}T12:00:00Z`);
const day = (date: string, language: LanguageId) =>
  at(date).toLocaleDateString(language === "en" ? "en-GB" : languageTag(language), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** The date stands at another place in the sentence of each language, so the whole sentence is written here. */
const EARLY: Record<LanguageId, string> = {
  en: "{early} until {date}, then {price}",
  es: "{early} hasta el {date}, después {price}",
  fr: "{early} jusqu’au {date}, puis {price}",
  it: "{early} fino al {date}, poi {price}",
  de: "{early} bis {date}, danach {price}",
  pt: "{early} até {date}, depois {price}",
  ru: "{early} (последний день: {date}), затем {price}",
  hi: "{date} तक {early}, उसके बाद {price}",
  ja: "{date}まで {early}、その後 {price}",
  zh: "{date}前（含当天）{early}，之后 {price}",
  "zh-Hant": "{date}前（含當天）{early}，之後 {price}",
};

export function RetreatDays({ from, to }: { from: string; to: string }) {
  const { language } = useLanguage();
  const both = language === "en"
    ? `${day(from, language)} to ${day(to, language)}`
    : new Intl.DateTimeFormat(languageTag(language), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).formatRange(at(from), at(to));
  return <span data-no-translate>{both}</span>;
}

export function EarlyPrice({ early, until, price }: { early: number; until: string; price: number }) {
  const { language } = useLanguage();
  return <span data-no-translate>{EARLY[language].replace("{early}", euro(early)).replace("{date}", day(until, language)).replace("{price}", euro(price))}</span>;
}
