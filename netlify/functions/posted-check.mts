import type { Config } from "@netlify/functions";

// Every 15 minutes: tick Live whatever the accounts have posted on Instagram.
export default async () => {
  const res = await fetch(`${process.env.URL}/api/cron/posted`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  console.log("posted-check", res.status, await res.text());
};

export const config: Config = { schedule: "*/15 * * * *" };
