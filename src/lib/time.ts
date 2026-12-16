// All schedule maths is done in the account's timezone (default IST), whatever
// timezone the server or the browser happens to be in.
export const TZ = "Asia/Kolkata";

export function dayKey(d: Date, tz = TZ) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}
/** UTC offset of tz at date d, in minutes (e.g. +330 for IST). */
export function tzOffset(d: Date, tz = TZ) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
    .formatToParts(d).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year!, +p.month! - 1, +p.day!, +p.hour!, +p.minute!, +p.second!);
  return Math.round((asUtc - d.getTime()) / 60000);
}
/** "2026-12-16" + "07:00" in tz → Date */
export function at(key: string, hhmm: string, tz = TZ) {
  const guess = new Date(`${key}T${hhmm.slice(0, 5)}:00Z`);
  return new Date(guess.getTime() - tzOffset(guess, tz) * 60000);
}
export function addDays(key: string, n: number) {
  const d = new Date(`${key}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const fmtTime = (d: Date, tz = TZ) => d.toLocaleTimeString("en-IN", { timeZone: tz, hour: "numeric", minute: "2-digit" }).replace(" ", " ").toUpperCase();
export const fmtDay = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", day: "numeric", month: "short" });
export const fmtWeekday = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-IN", { timeZone: "UTC", weekday: "short" });
export function relDay(key: string, tz = TZ) {
  const today = dayKey(new Date(), tz);
  if (key === today) return "Today";
  if (key === addDays(today, 1)) return "Tomorrow";
  return `${fmtWeekday(key)}, ${fmtDay(key)}`;
}
export function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${m}m ago`;
  if (m < 60 * 24) return `${Math.round(m / 60)}h ago`;
  return `${Math.round(m / 1440)}d ago`;
}
/** The same moment in IST, for accounts that post on another country's clock ("" when the account is already on IST). */
export const istAlso = (d: Date, tz: string) => (tz === TZ ? "" : `${fmtTime(d, TZ)} IST`);
/** Short city label for a timezone: "Europe/London" → "London". */
export const tzCity = (tz: string) => (tz.split("/").pop() ?? tz).replace(/_/g, " ");
