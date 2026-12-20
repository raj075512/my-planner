/** Language codes used by the accounts, with their full names. */
export const LANGS: Record<string, string> = {
  en: "English", es: "Spanish", fr: "French", de: "German", ja: "Japanese", pt: "Portuguese",
  it: "Italian", hi: "Hindi", ar: "Arabic", ko: "Korean", nl: "Dutch", tr: "Turkish",
};

/** "English" for "en"; the code itself if it isn't known. */
export const langName = (code: string) => LANGS[code] ?? code.toUpperCase();

/** "English (EN)": the full name with the short code. */
export const langLabel = (code: string) => (LANGS[code] ? `${LANGS[code]} (${code.toUpperCase()})` : code.toUpperCase());

/** "Portuguese (BR)": the language's full name with the account's own code (the part after the dot in its username). */
export function accountLabel(username: string, lang: string) {
  const code = username.includes(".") ? username.split(".").pop()! : lang;
  return `${langName(lang)} (${code.toUpperCase()})`;
}

/** Name for a saved file: day-time-type-language, e.g. 2026-12-21-1830-slideshow-english.mp4 (slides add -slide-01). */
export function saveName(when: Date, tz: string, type: string, lang: string, ext: string, slide?: number) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(when).map((x) => [x.type, x.value]),
  );
  const name = langName(lang).toLowerCase().replace(/[^a-z0-9]+/g, "-");
  const part = slide ? `-slide-${String(slide).padStart(2, "0")}` : "";
  return `${p.year}-${p.month}-${p.day}-${p.hour}${p.minute}-${type}-${name}${part}.${ext}`;
}
