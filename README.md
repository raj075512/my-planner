# My-Planner

Private content planner for PocketCalorie's Instagram: plan reels, carousels and slideshows,
pick one of 5 hooks and 5 captions per post, post from your phone, and see daily reach,
post analytics and comments. **Owner-only**: only the emails in `OWNER_EMAILS` can sign in,
and every table is locked to owners by row level security.

Separate from the PocketCalorie app: its own repo, its own Supabase project and its own keys.
Nothing here talks to the iOS app's backend.

## Stack

| Part | What |
|---|---|
| Frontend | Next.js 15 (App Router) · React 19 · Tailwind 4 |
| Backend | Supabase (Postgres + RLS, Auth magic link, private Storage bucket `content`) |
| Hosting | Netlify (`@netlify/plugin-nextjs`) |
| Daily job | Netlify scheduled function `netlify/functions/daily-sync.mts` → `POST /api/cron/sync` at 06:00 IST |
| Data | Instagram Graph API v23.0 (per-account token stored server-side in `account_secrets`) |

## Pages

- **Dashboard**: Reels / Carousels / Slideshows tabs. Stats, 7-day posting tracker (green tick per slot posted), upcoming posts, workflow board (pre-production → current → live), 7-day comment summary, recommendations.
- **Planner**: every slot for the next 7/14/30 days across all types, with Song → Scheduled → Live ticks and copy-caption.
- **Content Library**: all content by type and stage; "New content" with media upload, 5 hooks, 5 captions.
- **Content page**: pick 1 of 5 hooks (a hook can carry its own video version) and 1 of 5 captions → *Ready to post* panel: preview, save video/slides, copy caption, open Instagram.
- **Comments**: synced comments, filter by needs-reply / sentiment, mark replied.
- **Analytics**: per type; KPIs vs the previous period, daily reach, best posting times heatmap, engagement split, comment sentiment, top posts; per-account or all accounts of a language.
- **Settings**: posting times per type (2–4 h gap check), accounts (username, IG user id, language, timezone, token), sync now.

## Default schedule (IST)

07:00 Reel · 11:00 Carousel · 13:00 Slideshow · 15:00 Reel · 19:00 Carousel · 21:00 Slideshow · 23:00 Reel
(3 reels, 2 carousels, 2 slideshows a day; every post 2–4 h from the next.)

## Setup

1. Create a Supabase project for this app only.
2. Run `supabase/migrations/0001_init.sql`, then `supabase/seed.sql` (adds @pocketcalorie, the schedule and the 5 existing reels with their hooks and captions).
3. Add the owner: `insert into public.owners (email) values ('<your email>');`
4. Supabase → Authentication → URL configuration: Site URL = the Netlify URL; add `<netlify url>/auth/callback` to redirect URLs.
5. Netlify → Add new site → Import from GitHub → `my-planner`, branch `main`. Set the environment variables from `.env.example`.
6. Open the site, sign in with the owner email, then Settings → paste the Instagram user ID and token → **Sync Instagram now**.
7. Upload each reel's video on its content page.

## Branches

- `main`: production (Netlify deploys it). Protected: changes come through pull requests.
- `dev`: day-to-day work; Netlify branch deploy for previews.
- `feature/*`: branch from `dev`, PR into `dev`, then `dev` → `main`.

## Local

```bash
cp .env.example .env.local   # fill in
npm install
npm run dev                  # http://localhost:3100
```
