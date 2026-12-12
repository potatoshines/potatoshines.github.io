import type { Metadata } from "next";
import { Copy } from "@/components/copy";
import { Tags } from "@/components/project-list";
import { Reveal } from "@/components/reveal";
import { projects } from "@/content/projects";

export const metadata: Metadata = { title: "Projects" };

export default function ProjectsPage() {
  return (
    <div className="pt-40">
      <Reveal>
        <h1 className="display text-5xl sm:text-6xl">Projects</h1>
      </Reveal>

      <ol className="mt-20 grid gap-20">
        {projects.map((p) => (
          <li key={p.slug} id={p.slug} className="scroll-mt-28">
            <Reveal>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className="display text-2xl font-medium">{p.title}</h2>
                <span className="text-sm text-muted tabular-nums">{p.dates}</span>
              </div>
              <p className="mt-1 text-muted">
                {p.role ? `${p.role} · ` : ""}
                {p.context}
              </p>
              <p className="mt-5 max-w-[64ch] leading-relaxed">
                <Copy text={p.summary} />
              </p>
              <ul className="mt-5 grid max-w-[64ch] list-disc gap-2.5 pl-5 marker:text-muted">
                {p.highlights.map((h) => (
                  <li key={h} className="leading-relaxed">
                    {h}
                  </li>
                ))}
              </ul>
              {p.story && <p className="mt-5 max-w-[64ch] leading-relaxed text-muted">{p.story}</p>}
              <div className="mt-5">
                <Tags tags={p.tags} />
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </div>
  );
}
