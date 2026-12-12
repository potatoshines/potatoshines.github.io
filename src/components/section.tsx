import type { ReactNode } from "react";
import { Reveal } from "./reveal";

/** A home section: spacing and type only. No background, box, or divider. */
export function Section({
  id,
  title,
  nav,
  children,
}: {
  id: string;
  title: string;
  /** Tab to brighten while this section is in view. */
  nav?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} data-nav={nav} aria-labelledby={`${id}-title`} className="mt-40 sm:mt-48">
      <Reveal>
        <h2 id={`${id}-title`} className="display mb-8 text-3xl font-medium sm:text-4xl">
          {title}
        </h2>
        {children}
      </Reveal>
    </section>
  );
}
