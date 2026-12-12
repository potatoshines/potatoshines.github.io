import type { Text } from "@/lib/placeholder";

export type Project = {
  slug: string;
  title: string;
  /** One line for the home page list. */
  summary: Text;
  tags: string[];
  context: string;
  dates: string;
  role?: string;
  /** Facts from the resume. The Projects page lists these. */
  highlights: string[];
  /** Longer write-up for the Projects page, when there is one. */
  story?: string;
  links?: { label: string; href: string }[];
};

export const projects: Project[] = [
  {
    slug: "kaiser-navigator",
    title: "Member Success Navigator",
    summary:
      "An AI-powered healthcare dashboard that helps Kaiser Permanente representatives find and share resources with members during calls.",
    tags: ["JavaScript", "FastAPI", "Gemini on Vertex AI", "Semantic search"],
    context: "Fung Fellowship at UC Berkeley, with Kaiser Permanente",
    dates: "Aug – Dec 2026",
    role: "Technical Lead and Partner Liaison",
    highlights: [
      "Built with JavaScript, Python (FastAPI), Gemini on Vertex AI, and semantic search.",
      "Ran market research, 25+ user interviews, and 6+ prototype usability tests.",
      "Coordinated stakeholders and led system design and deployment on Google Cloud Run.",
    ],
  },
  {
    slug: "jpl-dsn-interface",
    title: "TTC Spacecraft Initiation",
    summary:
      "A full-stack web interface at NASA JPL that turns spacecraft TTC initiation into a guided workflow and automates Deep Space Network service configuration.",
    tags: ["Svelte", "JavaScript", "MongoDB"],
    context: "NASA Jet Propulsion Laboratory",
    dates: "Sep – Dec 2025",
    role: "Software Engineer Intern",
    highlights: [
      "Converted manual DSA review steps into a structured, guided workflow.",
      "Established a foundation for automating TTC workflow generation in future iterations.",
      "Delivered a scalable framework that future teams can keep extending and refining.",
    ],
    story:
      "Spacecraft TTC Initiation is the entry point where missions provide key information about their spacecraft and specify the Deep Space Network services they intend to use. The system gathers the required mission-specific details, validates them, and generates a complete end-to-end workflow for TTC operations. Today the process relies on missions submitting DSAs that engineers review by hand; this project makes it more structured, efficient, and less error-prone. It gives JPL a structured TTC Initiation framework, reduces manual DSA review, lays a foundation for future automation, and shows how modernized workflows can streamline mission support across NASA.",
  },
  {
    slug: "canvas-wrapped",
    title: "Canvas Wrapped",
    summary:
      "A Spotify Wrapped-inspired web app that turns students' Canvas data into a personalized recap.",
    tags: ["API routes", "Canvas LMS", "K2 Think v2"],
    context: "Hacktech at Caltech",
    dates: "Apr 2026",
    role: "Team lead (team of four)",
    highlights: [
      "Led a team of four to build the app during the hackathon.",
      "Wrote server-side API routes joining Canvas LMS data with custom analytics.",
      "Used K2 Think v2 for AI-generated personalized insights.",
    ],
  },
  {
    slug: "mate-rov",
    title: "MATE ROV",
    summary:
      "Software for an underwater robot and float, for precise maneuvering in complex aquatic environments.",
    tags: ["Arduino", "C++", "Python"],
    context: "MATE ROV Competition, Pasadena",
    dates: "Jan – Jun 2025",
    role: "Software Engineer",
    highlights: [
      "Developed ROV and float software in Arduino, C++, and Python.",
      "Worked with a multidisciplinary team to integrate mechanical, electrical, and software components.",
    ],
  },
];

