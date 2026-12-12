import { Copy } from "@/components/copy";
import { ContactLinks } from "@/components/contact-links";
import { MoreLink } from "@/components/more-link";
import { ProjectList } from "@/components/project-list";
import { Reveal } from "@/components/reveal";
import { Section } from "@/components/section";
import { StarfieldBackground } from "@/components/background/starfield-background";
import { about, site } from "@/content/site";
import { experience } from "@/content/experience";
import { projects } from "@/content/projects";

export default function Home() {
  return (
    <>
      <section
        id="intro"
        aria-label="Intro"
        className="relative flex min-h-[88svh] flex-col justify-center pt-24"
      >
        <StarfieldBackground />
        <Reveal>
          <h1 className="display lift text-[clamp(3.5rem,13vw,7.5rem)] leading-[0.95] tracking-[-0.035em]">
            {site.name}
          </h1>
          <p className="lift-soft mt-6 max-w-[34ch] text-lg text-muted sm:text-xl">
            <Copy text={site.tagline} />
          </p>
          {/* small, quiet contact links under the tagline */}
          <div className="lift-soft mt-12 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-sm text-muted">
            <span className="opacity-75">
              Connect with me <span aria-hidden>→</span>
            </span>
            <ul className="flex flex-wrap gap-x-5 gap-y-2 font-medium">
              {[
                { label: site.email, href: `mailto:${site.email}` },
                { label: "GitHub", href: site.links.github },
                { label: "LinkedIn", href: site.links.linkedin },
              ].map(({ label, href }) => (
                <li key={label}>
                  <a
                    href={href}
                    {...(href.startsWith("http")
                      ? { target: "_blank", rel: "noopener noreferrer" }
                      : {})}
                    className="transition-colors duration-300 hover:text-text"
                  >
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      <Section id="about" title="About">
        <div className="grid max-w-[60ch] gap-5 text-lg leading-relaxed">
          {about.body.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </div>
      </Section>

      <Section id="projects" title="Projects" nav="/projects">
        <ProjectList projects={projects} />
        <MoreLink href="/projects">All projects</MoreLink>
      </Section>

      <Section id="experience" title="Experience" nav="/experience">
        <ul className="grid gap-6">
          {experience.map((r) => (
            <li
              key={r.org}
              className="grid gap-1 sm:grid-cols-[1fr_auto] sm:gap-6"
            >
              <span>
                <span className="font-medium">{r.title}</span>
                <span className="text-muted"> · {r.org}</span>
              </span>
              <span className="text-sm text-muted tabular-nums sm:text-[0.9375rem]">
                {r.dates}
              </span>
            </li>
          ))}
        </ul>
        <MoreLink href="/experience">Full experience</MoreLink>
      </Section>

      <Section id="contact" title="Contact" nav="/contact">
        <ContactLinks />
      </Section>
    </>
  );
}
