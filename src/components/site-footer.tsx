import { cacheLife } from "next/cache";
import { site } from "@/content/site";

/** Set at build time in next.config.ts, so it is the time of the last deploy. */
const updated = process.env.LAST_UPDATED;

// Shown in Pacific time so it reads the same for every visitor.
const fmt = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  timeZoneName: "short",
});

async function currentYear() {
  "use cache";
  cacheLife("days");
  return new Date().getFullYear();
}

export async function SiteFooter() {
  const year = await currentYear();
  return (
    <footer className="mx-auto mt-40 w-full max-w-3xl px-6 pb-10 text-sm text-muted sm:px-8">
      <p>
        {site.name} · {year}
      </p>
      {updated && (
        <p className="mt-1.5 text-xs text-muted/70">
          Last updated <time dateTime={updated}>{fmt.format(new Date(updated))}</time>
        </p>
      )}
    </footer>
  );
}
