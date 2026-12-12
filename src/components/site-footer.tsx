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

export function SiteFooter() {
  // The year of the last deploy (the site is static, built once per push).
  const year = new Date(updated ?? 0).getUTCFullYear();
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
