export type Role = {
  title: string;
  org: string;
  place: string;
  dates: string;
  points: string[];
  /** Short name for the road sign in Play mode. */
  short: string;
};

/** From Shin's resume. Newest first. */
export const experience: Role[] = [
  {
    title: "Technical Lead & Partner Liaison",
    org: "Fung Fellowship, UC Berkeley",
    place: "Berkeley, CA",
    dates: "Aug – Dec 2026",
    short: "Fung Fellowship",
    points: [
      "Partnered with Kaiser Permanente to build the Member Success Navigator, an AI-agent support dashboard for member representatives.",
      "Served as Technical Lead and Partner Liaison, coordinating stakeholders and leading system design and deployment.",
      "Ran market research, 25+ user interviews, and 6+ prototype usability tests.",
    ],
  },
  {
    title: "Software Engineer Intern",
    org: "NASA Jet Propulsion Laboratory",
    place: "La Cañada Flintridge, CA",
    dates: "Sep – Dec 2025",
    short: "NASA JPL",
    points: [
      "Developed a full-stack web interface to streamline spacecraft TTC initiation and automate Deep Space Network service configuration workflows, reducing manual setup.",
      "Collaborated with JPL engineers and mission stakeholders to translate operational requirements into user-focused software workflows.",
      "Built and iterated features using Svelte, JavaScript, MongoDB, and GitHub in an Agile environment.",
    ],
  },
  {
    title: "Co-Founder & President",
    org: "Artificial Intelligence Club, Pasadena City College",
    place: "Pasadena, CA",
    dates: "Aug 2024 – Jun 2026",
    short: "PCC AI Club",
    points: [
      "Co-founded and grew a 250+ member community offering AI/ML workshops, technical projects, and industry networking events.",
      "Led and organized the AI Horizons Convention twice, each with 150+ attendees and speakers from Microsoft, Caltech, Meta, NASA JPL, and more.",
      "Delivered weekly presentations and hands-on workshops on AI/ML and deep learning.",
    ],
  },
  {
    title: "Software Engineer",
    org: "MATE ROV Competition",
    place: "Pasadena, CA",
    dates: "Jan – Jun 2025",
    short: "MATE ROV",
    points: [
      "Developed underwater robotics software in Arduino, C++, and Python to improve ROV and float maneuvering.",
      "Integrated mechanical, electrical, and software components with a multidisciplinary team.",
    ],
  },
];

export const skills = [
  { label: "Languages", items: "Python, C++, C, Java, R, Assembly, HTML/CSS/JS" },
  { label: "Tools", items: "Git, GitHub, VS Code, Arduino IDE, Node.js" },
  {
    label: "AI/ML and data",
    items: "NumPy, Pandas, scikit-learn, PyTorch, TensorFlow, LLMs, NLP, computer vision",
  },
];
