# Shinanigans

Shin Aung's portfolio site. Next.js (App Router) + TypeScript + Tailwind CSS 4 + Motion, deployed on Vercel.

## Run it

```bash
npm install
npm run dev        # http://localhost:3000
npm run build      # production build
npm run lint
```

## Where things live

| Path | What |
| --- | --- |
| `src/content/` | All copy: `site.ts` (name, links, about), `projects.ts`, `experience.ts`. Edit text here, not in components. |
| `src/app/` | Routes: `/`, `/experience`, `/contact`, `/projects/[slug]`. |
| `src/app/globals.css` | Palette tokens (`--bg`, `--text`, `--muted`, `--hairline`, `--accent`, `--glow`), dark first with a light set ready under `[data-theme="light"]`. |
| `src/components/site-header.tsx` | Fixed blurred top bar, "Shinanigans" wordmark, tabs that brighten for the current page or home section. |
| `src/components/background/` | "Blend grid" starfield. Settings in `config.ts`. |

## Placeholders

Copy that still needs writing is wrapped in `placeholder("...")` in `src/content/` and shows on the page with a dashed underline. Search for `placeholder(` to find them all.

## Tuning the background

Open any page with `?tune` (e.g. `http://localhost:3000/?tune`). Move the sliders, press **Copy config**, paste over the object in `src/components/background/config.ts`, and commit. The panel is only downloaded when `?tune` is in the URL. Values you try are kept in your browser until you press **Reset**.

## Deploy

Import the repo in Vercel; no settings needed.
