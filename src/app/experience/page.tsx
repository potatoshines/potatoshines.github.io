import type { Metadata } from "next";
import { Reveal } from "@/components/reveal";
import { education } from "@/content/site";
import { experience, skills } from "@/content/experience";

export const metadata: Metadata = { title: "Experience" };

export default function ExperiencePage() {
  return (
    <div className="pt-40">
      <Reveal>
        <h1 className="display text-5xl sm:text-6xl">Experience</h1>
      </Reveal>

      <ol className="mt-20 grid gap-20">
        {experience.map((r) => (
          <li key={r.org}>
            <Reveal>
              <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <h2 className="display text-2xl font-medium">{r.title}</h2>
                <span className="text-sm text-muted tabular-nums">{r.dates}</span>
              </div>
              <p className="mt-1 text-muted">
                {r.org} · {r.place}
              </p>
              <ul className="mt-5 grid max-w-[64ch] list-disc gap-2.5 pl-5 marker:text-muted">
                {r.points.map((p) => (
                  <li key={p} className="leading-relaxed">
                    {p}
                  </li>
                ))}
              </ul>
            </Reveal>
          </li>
        ))}
      </ol>

      <Reveal className="mt-40">
        <h2 className="display text-3xl font-medium">Education</h2>
        <p className="mt-6 font-medium">{education.school}</p>
        <p className="text-muted">
          {education.degree} · {education.dates}
        </p>
      </Reveal>

      <Reveal className="mt-40">
        <h2 className="display text-3xl font-medium">Skills</h2>
        <dl className="mt-6 grid gap-4">
          {skills.map((s) => (
            <div key={s.label} className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-6">
              <dt className="text-muted">{s.label}</dt>
              <dd>{s.items}</dd>
            </div>
          ))}
        </dl>
      </Reveal>
    </div>
  );
}
