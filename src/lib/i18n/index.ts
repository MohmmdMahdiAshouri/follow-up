import { fa, type Dictionary } from "./fa";
import { en } from "./en";
import type { Direction, Locale } from "@/types/domain";

export const dictionaries: Record<Locale, Dictionary> = { fa, en };

export function getDictionary(locale: Locale): Dictionary {
  return dictionaries[locale] ?? fa;
}

export function getDirection(locale: Locale): Direction {
  return locale === "en" ? "ltr" : "rtl";
}

export type { Dictionary };
