import Link from "next/link";
import { Copy } from "./copy";
import type { Project } from "@/content/projects";

export function Tags({ tags }: { tags: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5" aria-label="Tags">
      {tags.map((t) => (
        <li key={t} className="rounded-full border border-hairline px-2.5 py-0.5 text-[0.8125rem] text-muted">
          {t}
        </li>
      ))}
    </ul>
  );
}

export function ProjectList({ projects }: { projects: Project[] }) {
  return (
    <ul className="-mx-4">
      {projects.map((p) => (
        <li key={p.slug}>
          <Link
            href={`/projects#${p.slug}`}
            className="group grid gap-2 rounded-xl px-4 py-5 transition-colors hover:bg-white/[0.025]"
          >
            <span className="flex items-baseline justify-between gap-4">
              <span className="text-[1.0625rem] font-medium">{p.title}</span>
              <span
                aria-hidden
                className="text-muted transition-transform duration-300 group-hover:translate-x-1 group-hover:text-text"
              >
                →
              </span>
            </span>
            <span className="text-muted">
              <Copy text={p.summary} />
            </span>
            <Tags tags={p.tags} />
          </Link>
        </li>
      ))}
    </ul>
  );
}
