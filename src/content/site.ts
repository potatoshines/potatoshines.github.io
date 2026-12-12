/**
 * Site-wide facts. Everything here comes from Shin's resume or from decisions
 * made in planning. Anything not confirmed yet is wrapped in `placeholder()`
 * so it renders visibly marked on the page and is easy to grep for.
 */
export const site = {
  brand: "shinanigans",
  name: "Shin Aung",
  tagline: "Computer Science",
  url: "https://shinanigans.vercel.app", // TODO: final domain
  email: "shinaung.tech@gmail.com",
  links: {
    github: "https://github.com/potatoshines",
    linkedin: "https://www.linkedin.com/in/shin-htet",
  },
} as const;

export const about = {
  // Shin's own About text, word for word. One string per paragraph.
  body: [
    "CS student at UC Berkeley in his third year; both curiosity-driven and opportunity-oriented.",
    "Co-founded a 250+ student AI community at PCC, organized events that brought together industry speakers and 150+ attendees",
    "Contributed to full-stack development at NASA JPL; Built software for underwater robotics; Got a Machine Learning Specialization via Coursera; and led ML workshops/presentations for beginners as club activities.",
    "Currently exploring AI agents and healthcare innovation through the Fung Fellowship.",
    "I’m particularly interested in exploring the intersection of software engineering and machine learning; and I enjoy stepping into unfamiliar territory, learning new technologies, and turning idealistic ideas into practical products.",
    "I’m always ready to learn something new, adapt, and make it work.",
  ],
  // Optional photo: drop a file in /public and set the path, e.g. "/shin.jpg".
  photo: null as string | null,
};

export const education = {
  school: "University of California, Berkeley",
  degree: "B.A. in Computer Science",
  dates: "Expected May 2028",
};

export const nav = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/experience", label: "Experience" },
  { href: "/contact", label: "Contact" },
] as const;
