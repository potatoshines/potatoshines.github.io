import { site } from "@/content/site";

export function ContactLinks() {
  return (
    <ul className="flex flex-wrap gap-x-7 gap-y-3 font-medium">
      <li>
        <a className="link" href={`mailto:${site.email}`}>
          {site.email}
        </a>
      </li>
      <li>
        <a className="link" href={site.links.github} target="_blank" rel="noopener noreferrer">
          GitHub
        </a>
      </li>
      <li>
        <a className="link" href={site.links.linkedin} target="_blank" rel="noopener noreferrer">
          LinkedIn
        </a>
      </li>
    </ul>
  );
}
