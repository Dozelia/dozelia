import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const plRules = new Intl.PluralRules("pl-PL");

/** Picks the Polish noun form for a count: 1 -> one, 2-4 (not 12-14) -> few, otherwise many. */
export function plPlural(count: number, forms: { one: string; few: string; many: string }): string {
  const category = plRules.select(count);
  if (category === "one") return forms.one;
  if (category === "few") return forms.few;
  return forms.many;
}
