import type { Config } from "@netlify/functions";

// Every day at 00:30 UTC (06:00 IST): pull reach, post insights and comments.
export default async () => {
  const site = process.env.URL;
  const res = await fetch(`${site}/api/cron/sync`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  console.log("daily-sync", res.status, await res.text());
};

export const config: Config = { schedule: "30 0 * * *" };
