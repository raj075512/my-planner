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

/** The post's own name: the part of the title after "·" (titles start with the language and type). */
export const topicOf = (title: string) => (title.includes("·") ? title.split("·").slice(1).join("·") : title).trim();

const slug = (t: string, max = 48) =>
  t.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max).replace(/-+$/, "");

/**
 * Download name: time-date-name-type-language, e.g. 1930-IST_2026-12-21_burger-night-with-friends_reel_German-DE.mp4
 * (slides add _slide-01). Time and date are India time, the clock you schedule on.
 */
export function fileName(o: { when: Date; title: string; type: string; username: string; lang: string; ext: string; slide?: number }) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(o.when).map((x) => [x.type, x.value]),
  );
  const name = slug(topicOf(o.title)) || "post";
  const lang = accountLabel(o.username, o.lang).replace(/[()]/g, "").replace(/\s+/g, "-");
  const part = o.slide ? `_slide-${String(o.slide).padStart(2, "0")}` : "";
  return `${p.hour}${p.minute}-IST_${p.year}-${p.month}-${p.day}_${name}_${o.type}_${lang}${part}.${o.ext}`;
}
