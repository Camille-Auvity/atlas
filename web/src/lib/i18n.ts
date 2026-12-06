// The language of the site: French or English, chosen once per page load.
//
// Text is written where it is shown, as a pair: `tr("le texte français", "the English text")`.
// The language is read when the page loads and never changes under a mounted page: choosing the
// other language stores the choice and reloads, so a pair can sit in a constant at the top of a
// module as safely as in a component. A text with no English yet is simply written in French.

export type Lang = "fr" | "en";

const KEY = "atlas-lang";

/** The visitor's choice if there is one, otherwise the first language the browser asks for: French stays French, any other gets English. */
export function detect(stored: string | null, preferred: readonly (string | undefined)[]): Lang {
  if (stored === "fr" || stored === "en") return stored;
  const first = preferred.find(Boolean);
  return first && !first.toLowerCase().startsWith("fr") ? "en" : "fr";
}

// The few things of the browser this file touches. They are named here, and read from `globalThis`, because
// vite.config.ts imports the catalogue (and so this file) in Node, where there is no page at all.
type Browser = {
  localStorage?: { getItem(key: string): string | null; setItem(key: string, value: string): void };
  navigator?: { languages?: readonly string[]; language?: string };
  document?: { documentElement: { lang: string } };
  location?: { reload(): void };
};
const browser = globalThis as unknown as Browser;

function startLang(): Lang {
  let stored: string | null = null;
  try {
    // Only a page has a storage worth reading: Node (the build reading the catalogue) has none, and says so loudly.
    if (browser.document) stored = browser.localStorage?.getItem(KEY) ?? null;
  } catch {
    // storage refused: the browser's language decides
  }
  const asked = browser.navigator;
  return detect(stored, asked?.languages?.length ? asked.languages : [asked?.language]);
}

export const LANG: Lang = startLang();

if (browser.document) browser.document.documentElement.lang = LANG;

/** The locale numbers are written in: a decimal comma and thin spaces in French, a point and commas in English. */
export const LOCALE = LANG === "en" ? "en-US" : "fr-FR";

/** One text in the language of the page. Works for strings and for JSX alike. */
export const tr = <T>(fr: T, en: T): T => (LANG === "en" ? en : fr);

/** What a page reloads through, so that a test can stand in for it. */
export const page = { reload: () => browser.location?.reload() };

/** Keeps the choice for the next visit, and reloads so that every text is written again in the new language. */
export function chooseLang(next: Lang): void {
  if (next === LANG) return;
  try {
    browser.localStorage?.setItem(KEY, next);
  } catch {
    // storage refused: the choice lasts until the next visit
  }
  page.reload();
}
