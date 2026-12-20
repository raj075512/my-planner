import "server-only";
import fs from "node:fs";
import path from "node:path";

/**
 * LOCAL DEMO MODE — never on Netlify.
 * Turned on with DEMO=1 in .env.local. Replaces Supabase with an in-memory
 * store that understands the handful of query-builder calls this app makes,
 * so the UI can be seen before a database exists. Reels, hooks and captions
 * come from supabase/seed.sql; analytics numbers are SAMPLE data and the
 * page says so in a banner.
 */
export const isDemo = () => process.env.DEMO === "1" && !process.env.NETLIFY;

type Row = Record<string, unknown>;
type Store = Record<string, Row[]>;
const g = globalThis as unknown as { __demo?: Store };

const KEYS: Record<string, string[]> = {
  content_options: ["content_id", "kind", "idx"], media_insights: ["media_id", "day"],
  account_insights: ["account_id", "day"], account_secrets: ["account_id"], owners: ["email"],
};
const uuid = () => crypto.randomUUID();

/* ── seed.sql → hooks/captions ─────────────────────────────── */
function parseSeed() {
  const sql = fs.readFileSync(path.join(process.cwd(), "supabase/seed.sql"), "utf8");
  const tail = "\n\nfree on the App Store · first 7 scans free · pocketcalorie.com\n\n#caloriecounter #calorietracking #mealtracker #foodtracking #pocketcalorie";
  // Tokenise a SQL array body: 'a' || E'\n\n' || 'b', 'c'  →  ["a\n\nb", "c"]
  const elems = (body: string) => {
    const out: string[] = []; let cur = "";
    for (const m of body.matchAll(/E'((?:[^']|'')*)'|'((?:[^']|'')*)'|(,)/g)) {
      if (m[3]) { out.push(cur); cur = ""; continue; }
      cur += m[1] !== undefined ? m[1].replace(/\\n/g, "\n") : m[2]!.replace(/''/g, "'");
    }
    if (cur) out.push(cur);
    return out;
  };
  const rows: { pos: number; title: string; file: string; hooks: string[]; caps: string[] }[] = [];
  const re = /\((\d), '((?:[^']|'')*)', '((?:[^']|'')*)',\s*array\[([\s\S]*?)\],\s*array\[([\s\S]*?)\]\)/g;
  for (const m of sql.matchAll(re)) {
    rows.push({ pos: +m[1]!, title: m[2]!.replace(/''/g, "'"), file: m[3]!, hooks: elems(m[4]!), caps: elems(m[5]!).map((c) => c + tail) });
  }
  return rows;
}

// Same six accounts as the real database (migration "language_accounts").
const LANG_ACCOUNTS: [string, string, string][] = [
  ["pocketcalorie.uk", "en", "Asia/Kolkata"], ["pocketcalorie.es", "es", "Asia/Kolkata"], ["pocketcalorie.fr", "fr", "Asia/Kolkata"],
  ["pocketcalorie.de", "de", "Asia/Kolkata"], ["pocketcalorie.jp", "ja", "Asia/Kolkata"], ["pocketcalorie.br", "pt", "Asia/Kolkata"],
];
const DEFAULT_SLOTS = [["reel", "00:00:00"], ["reel", "06:00:00"], ["reel", "12:00:00"], ["reel", "18:00:00"], ["carousel", "11:00:00"], ["carousel", "19:00:00"], ["slideshow", "13:00:00"], ["slideshow", "21:00:00"]];

function seed(): Store {
  const acc = uuid();
  const now = Date.now();
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();
  const s: Store = {
    owners: [], account_secrets: [], sync_runs: [],
    accounts: LANG_ACCOUNTS.map(([username, language, timezone], i) => ({ id: i ? uuid() : acc, platform: "instagram", ig_user_id: null, username,
      display_name: `PocketCalorie ${username.split(".")[1]!.toUpperCase()}`, language, timezone, active: true,
      last_synced_at: i ? null : iso(3 * 3600e3), last_sync_error: null, created_at: iso(864e5 * 30 - i * 1000) })),
    schedule_slots: [],
    content_items: [], content_options: [], ig_media: [], media_insights: [], account_insights: [], ig_comments: [],
  };
  for (const a of s.accounts!) for (const [post_type, time_of_day] of DEFAULT_SLOTS)
    s.schedule_slots!.push({ id: uuid(), account_id: a.id, post_type, time_of_day });
  const item = (o: Row) => ({ id: uuid(), account_id: acc, stage: "idea", queue_position: 0, media_paths: [], cover_path: null, selected_hook: null, selected_caption: null,
    song_added: false, scheduled_for: null, posted_at: null, ig_media_id: null, permalink: null, notes: null, created_at: iso(864e5), ...o });

  for (const r of parseSeed()) {
    const it = item({ post_type: "reel", title: r.title, stage: "ready", queue_position: r.pos, media_paths: [`reels/${path.basename(r.file)}`], selected_hook: 1, selected_caption: 1 });
    s.content_items!.push(it);
    r.hooks.forEach((body, i) => s.content_options!.push({ id: uuid(), content_id: it.id, kind: "hook", idx: i + 1, body, media_path: null }));
    r.caps.forEach((body, i) => s.content_options!.push({ id: uuid(), content_id: it.id, kind: "caption", idx: i + 1, body, media_path: null }));
  }
  // Sample pipeline items (no media) so every column of the board shows something.
  const extra: [string, string, string, number][] = [
    ["carousel", "Burger 804: Calorie Breakdown", "ready", 1], ["carousel", "Protein Basics", "script", 2], ["carousel", "Calorie Myths", "idea", 3],
    ["slideshow", "3 Meal Prep Shortcuts", "production", 1], ["slideshow", "High-Protein Breakfasts", "idea", 2],
    ["reel", "Grocery Log Tips", "script", 9], ["reel", "Plate Before & After", "idea", 10],
  ];
  for (const [post_type, title, stage, q] of extra) {
    const it = item({ post_type, title, stage, queue_position: q, selected_hook: 1, selected_caption: 1 });
    s.content_items!.push(it);
    s.content_options!.push({ id: uuid(), content_id: it.id, kind: "hook", idx: 1, body: `${title} — hook draft`, media_path: null },
      { id: uuid(), content_id: it.id, kind: "caption", idx: 1, body: `${title} — caption draft`, media_path: null });
  }

  // SAMPLE analytics: 28 days of posts at the slot times with made-up insights.
  let seedN = 7;
  const rnd = () => ((seedN = (seedN * 16807) % 2147483647) / 2147483647);
  const ist = (daysAgo: number, hh: number) => { const d = new Date(now - daysAgo * 864e5); const k = d.toISOString().slice(0, 10); return new Date(`${k}T${String(hh).padStart(2, "0")}:00:00+05:30`); };
  const sampleCaps = ["log dinner without typing a thing", "no food scale needed", "eating out and still tracking", "things nobody tells you about calories", "11pm and you can't remember lunch", "protein basics in one photo", "what 500 calories looks like"];
  for (let d = 27; d >= 1; d--) {
    s.account_insights!.push({ account_id: acc, day: ist(d, 12).toISOString().slice(0, 10), reach: Math.round(900 + d * -20 + rnd() * 900 + (27 - d) * 70), follower_count: 120 + (27 - d) * 3 });
    for (const [t, hours] of [["reel", [0, 6, 12, 18]], ["carousel", [11, 19]], ["slideshow", [13, 21]]] as const) {
      for (const h of hours) {
        if (rnd() < 0.35) continue;
        const when = ist(d, h); if (when.getTime() > now) continue;
        const id = `demo_${t}_${d}_${h}`;
        const reach = Math.round((t === "reel" ? 1400 : 600) * (0.4 + rnd() * 1.6) * (h === 12 ? 1.4 : 1));
        s.ig_media!.push({ id, account_id: acc, post_type: t, media_type: t === "carousel" ? "CAROUSEL_ALBUM" : "VIDEO", caption: `${sampleCaps[Math.floor(rnd() * sampleCaps.length)]} (sample)`,
          permalink: null, thumbnail_url: null, posted_at: when.toISOString(), content_id: null });
        s.media_insights!.push({ media_id: id, day: ist(0, 12).toISOString().slice(0, 10), reach, views: Math.round(reach * (1.3 + rnd())), likes: Math.round(reach * (0.03 + rnd() * 0.05)),
          comments: Math.round(reach * 0.004 * rnd() * 3), shares: Math.round(reach * 0.01 * rnd()), saves: Math.round(reach * 0.012 * rnd()),
          total_watch_time_ms: t === "reel" ? Math.round(reach * 6500 * (0.6 + rnd())) : null, avg_watch_time_ms: t === "reel" ? Math.round(4500 + rnd() * 5000) : null });
        if (rnd() < 0.5) {
          const texts = [["Does it work for Indian food?", "neutral", true], ["This is so useful 🙌", "positive", false], ["How accurate is it?", "neutral", true], ["love the idea", "positive", false], ["didn't work on my thali", "negative", true]] as const;
          const [body, sentiment, needs] = texts[Math.floor(rnd() * texts.length)]!;
          s.ig_comments!.push({ id: `${id}_c`, media_id: id, account_id: acc, username: `sample_user_${Math.floor(rnd() * 90 + 10)}`, body, commented_at: new Date(when.getTime() + 3600e3).toISOString(), like_count: 0, sentiment, needs_reply: needs, replied: false });
        }
      }
    }
  }
  return s;
}
const store = () => (g.__demo ??= seed());

/* ── query builder ─────────────────────────────────────────── */
function get(row: Row, key: string): unknown {
  return key.split(".").reduce<unknown>((v, k) => (v && typeof v === "object" ? (v as Row)[k] : undefined), row);
}
class Q implements PromiseLike<{ data: unknown; error: null }> {
  private filters: ((r: Row) => boolean)[] = [];
  private sorts: [string, boolean][] = [];
  private lim?: number;
  private mode: "select" | "insert" | "update" | "delete" | "upsert" = "select";
  private payload: Row[] = [];
  private patch: Row = {};
  private single_: "one" | "maybe" | null = null;
  private join = false;
  private conflict?: string[];
  constructor(private table: string) {}
  select(cols = "*") { this.join = cols.includes("ig_media!inner"); return this; }
  eq(k: string, v: unknown) { this.filters.push((r) => get(r, k) === v); return this; }
  neq(k: string, v: unknown) { this.filters.push((r) => get(r, k) !== v); return this; }
  gt(k: string, v: unknown) { this.filters.push((r) => (get(r, k) as number) > (v as number)); return this; }
  gte(k: string, v: string) { this.filters.push((r) => String(get(r, k)) >= v); return this; }
  lt(k: string, v: string) { this.filters.push((r) => String(get(r, k)) < v); return this; }
  in(k: string, vs: unknown[]) { this.filters.push((r) => vs.includes(get(r, k))); return this; }
  overlaps(k: string, vs: unknown[]) { this.filters.push((r) => ((get(r, k) as unknown[]) ?? []).some((x) => vs.includes(x))); return this; }
  order(k: string, o?: { ascending?: boolean }) { this.sorts.push([k, o?.ascending !== false]); return this; }
  limit(n: number) { this.lim = n; return this; }
  single() { this.single_ = "one"; return this; }
  maybeSingle() { this.single_ = "maybe"; return this; }
  insert(rows: Row | Row[]) { this.mode = "insert"; this.payload = [rows].flat(); return this; }
  upsert(rows: Row | Row[], o?: { onConflict?: string }) { this.mode = "upsert"; this.payload = [rows].flat(); this.conflict = o?.onConflict?.split(","); return this; }
  update(p: Row) { this.mode = "update"; this.patch = p; return this; }
  delete() { this.mode = "delete"; return this; }
  private run() {
    const s = store(); const t = (s[this.table] ??= []);
    const match = (r: Row) => this.filters.every((f) => f(r));
    let out: Row[] = [];
    if (this.mode === "insert" || this.mode === "upsert") {
      const keys = this.conflict ?? KEYS[this.table] ?? ["id"];
      for (const p of this.payload) {
        const row: Row = { id: uuid(), created_at: new Date().toISOString(), ...p };
        const i = this.mode === "upsert" ? t.findIndex((r) => keys.every((k) => r[k] === row[k])) : -1;
        if (i >= 0) t[i] = { ...t[i], ...p }; else t.push(row);
        out.push(i >= 0 ? t[i]! : row);
      }
    } else if (this.mode === "update") {
      for (const r of t) if (match(r)) { Object.assign(r, this.patch); out.push(r); }
    } else if (this.mode === "delete") {
      out = t.filter(match); s[this.table] = t.filter((r) => !match(r));
    } else {
      const rows = this.join ? t.map((r) => ({ ...r, ig_media: s.ig_media!.find((m) => m.id === r.media_id) })) : t;
      out = rows.filter(match);
      for (const [k, asc] of [...this.sorts].reverse()) out = [...out].sort((a, b) => { const x = get(a, k) as never, y = get(b, k) as never; return (x > y ? 1 : x < y ? -1 : 0) * (asc ? 1 : -1); });
      if (this.lim) out = out.slice(0, this.lim);
    }
    const data = this.single_ ? (out[0] ?? null) : out;
    return { data: JSON.parse(JSON.stringify(data)), error: null as null };
  }
  then<A, B>(ok?: ((v: { data: unknown; error: null }) => A | PromiseLike<A>) | null, bad?: ((e: unknown) => B | PromiseLike<B>) | null) {
    return Promise.resolve().then(() => this.run()).then(ok, bad);
  }
}

export const DEMO_EMAIL = "owner@demo.local";
export function demoClient() {
  return {
    from: (t: string) => new Q(t),
    auth: {
      getUser: async () => ({ data: { user: { id: "demo", email: DEMO_EMAIL } }, error: null }),
      signOut: async () => ({ error: null }),
      signInWithOtp: async () => ({ error: null }),
      exchangeCodeForSession: async () => ({ error: null }),
    },
    storage: {
      from: () => ({
        createSignedUrls: async (paths: string[], _s: number, o?: { download?: boolean }) =>
          ({ data: paths.map((p) => ({ path: p, signedUrl: `/demo-media/${p}${o?.download ? "?download=1" : ""}` })), error: null }),
        createSignedUrl: async (p: string, _s: number, o?: { download?: string | boolean }) =>
          ({ data: { signedUrl: `/demo-media/${p}${o?.download ? `?download=${encodeURIComponent(String(o.download))}` : ""}` }, error: null }),
        download: async (p: string) => {
          const file = path.resolve(DEMO_MEDIA_DIR, p);
          if (!file.startsWith(DEMO_MEDIA_DIR + path.sep) || !fs.existsSync(file)) return { data: null, error: { message: "not found" } };
          return { data: new Blob([fs.readFileSync(file)]), error: null };
        },
        remove: async () => ({ data: null, error: null }),
        list: async () => ({ data: [], error: null }),
      }),
    },
  } as never;
}
export const DEMO_MEDIA_DIR = "/Users/user/Documents/market-team/reel-planner";
