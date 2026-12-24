// All portfolio content. Claims about projects are limited to what their repositories contain.
const GH = "https://github.com/harshith-kumar4452";

export type Project = {
  slug: string;
  name: string;
  category: string;
  summary: string;
  problem: string;
  solution: string;
  architecture: [string, string][];
  challenges: string[];
  stack: string[];
  role?: string;
  shots: { src: string; alt: string }[];
  note?: string;
  code?: string;
  live?: string;
};

export const PROJECTS: Project[] = [
  {
    slug: "maarg",
    name: "Maarg",
    category: "AI · Logistics · Full stack",
    summary: "Finds misplaced shipments and sends them home on vehicles already heading that way.",
    problem: "A misplaced parcel costs more every hour it waits, and sending a dedicated vehicle to recover it is slow and expensive.",
    solution: "Predict where shipments are likely to go missing, price each hour of delay in rupees, then use spare capacity on existing runs to bring them back, with a reason attached to every plan.",
    architecture: [
      ["Predict", "A scikit-learn classifier scores the risk of misplacement."],
      ["Price", "A temperature engine turns urgency into one cost per hour of delay."],
      ["Plan", "A piggy router and route fusion search existing vehicle runs, alongside a reverse auction."],
      ["Remember", "Graph memory gives re-planning a warm start when a route fails."],
      ["Explain", "A counterfactual explainer says why a plan beat the alternatives."],
    ],
    challenges: [
      "Re-planning when conditions change by reusing what the graph has already explored.",
      "Keeping nine engines behind one orchestrator, with tests for each.",
      "Giving admins, dispatchers, drivers and customers different views of one network.",
    ],
    stack: ["Python", "FastAPI", "scikit-learn", "PostgreSQL", "Firebase Auth", "Leaflet", "Google Maps", "JavaScript"],
    role: "Repository owner and sole committer.",
    shots: [
      { src: "/work/maarg-dispatch.jpg", alt: "Maarg dispatcher console: a queue of misplaced shipments beside a recovery plan" },
      { src: "/work/maarg-network.jpg", alt: "Maarg heat map of the logistics network across India" },
      { src: "/work/maarg-home.jpg", alt: "Maarg landing page with an illustrated truck" },
    ],
    note: "A prototype. The dashboards are shown with its built-in demo data.",
    code: `${GH}/Maarg`,
  },
  {
    slug: "wanderly",
    name: "Wanderly",
    category: "AI · Travel · Product",
    summary: "Explore India's 28 states and 8 Union Territories, then turn one into a day-by-day plan.",
    problem: "Planning a trip across India means stitching together places, seasons and routes from many scattered pages.",
    solution: "One journey: explore a 3D map, read about a state, see what is in season and generate a plan. Jimmy, an on-screen guide, answers questions from a curated travel guide.",
    architecture: [
      ["Ask", "Gemini reads the visitor's words and picks a tool and a state."],
      ["Retrieve", "Ordinary code searches the curated guide and state facts."],
      ["Answer", "Gemini words the reply using only what the tools returned."],
      ["Fall back", "If the model is unavailable, rules answer instead."],
    ],
    challenges: [
      "Stopping the guide from inventing places: the model never supplies a fact or a link.",
      "Staying useful when the model's quota runs out.",
      "Making a 3D map of 36 regions clickable and readable.",
    ],
    stack: ["Next.js", "TypeScript", "Three.js", "React Three Fiber", "Supabase", "Gemini API"],
    role: "Repository owner and sole committer.",
    shots: [
      { src: "/work/wanderly-home.jpg", alt: "Wanderly home page with Jimmy, the travel guide, in a winter landscape" },
      { src: "/work/wanderly-map.jpg", alt: "Wanderly's 3D map of India beside a list of states" },
      { src: "/work/wanderly-plan.jpg", alt: "Wanderly trip planner asking for a start, a destination and a number of days" },
    ],
    live: "https://wanderly-nine-mu.vercel.app/",
  },
  {
    slug: "agrichain",
    name: "AgriChain",
    category: "Blockchain · Supply chain",
    summary: "Follows a batch of produce from farmer to shelf with QR codes and a verifiable record.",
    problem: "Buyers cannot check where produce came from or who handled it on the way.",
    solution: "Farmers create batches with QR codes. Each hand-off is scanned and logged, and records can be anchored on chain with a Solidity contract.",
    architecture: [
      ["Create", "A farmer registers a batch and gets its QR code."],
      ["Scan", "Aggregators and retailers log each hand-off with a camera."],
      ["Anchor", "An optional Solidity contract on a Polygon testnet records integrity."],
      ["Verify", "A consumer scans the code to read the trail."],
    ],
    challenges: ["Reliable QR scanning across phone cameras.", "Four roles with different permissions over one data model."],
    stack: ["Next.js", "TypeScript", "Firebase", "Solidity", "ethers.js", "Tailwind CSS"],
    shots: [],
    code: `${GH}/Agrichain`,
  },
  {
    slug: "gensathi",
    name: "GenSathi",
    category: "Civic tech · Web application",
    summary: "Citizens report local problems with a photo and a pin. Administrators close them with proof.",
    problem: "Civic complaints get duplicated, lost, or closed without anyone knowing whether the work happened.",
    solution: "Geotagged reports with duplicate detection, community upvotes to set priority, and before-and-after photos to resolve.",
    architecture: [
      ["Report", "Photo, location and description from a phone."],
      ["De-duplicate", "Distance checks flag similar reports within 150 metres."],
      ["Prioritise", "Upvotes move urgent issues up the admin queue."],
      ["Resolve", "Firestore listeners update the map when proof is uploaded."],
    ],
    challenges: ["Detecting duplicates without a search server.", "Keeping a live map in step with status changes."],
    stack: ["Next.js", "TypeScript", "Firebase", "Leaflet", "Tailwind CSS"],
    shots: [{ src: "/work/gensathi.jpg", alt: "GenSathi landing page inviting citizens to report civic issues" }],
    note: "Built for a webathon in February 2026.",
    code: `${GH}/Spirit`,
    live: "https://spirit-rho.vercel.app/",
  },
];

export const MORE_PROJECTS = [
  { name: "Learning Hub", text: "Learning roadmaps, daily coding picks and an AI mock interviewer in one place.", stack: "React · Express · MongoDB · Gemini", href: "https://roadmaps-tracker.vercel.app/" },
  { name: "Campus Pocket", text: "An academic portal app for parents and students.", stack: "React Native · Expo · Supabase", href: `${GH}/CampusPocket` },
];

export const LEADERSHIP = [
  { role: "Vice Chair", org: "CSI SBC, VNR VJIET", text: "Leadership, event coordination and technical community engagement." },
  { role: "Design Team Member", org: "VJ DataQuesters", text: "Design for the college's Data Science community." },
  { role: "Organiser", org: "Navigator", text: "Helped organise the orientation event for juniors." },
];

export const ACHIEVEMENTS = [
  { date: "Feb 2026", place: "2nd place", title: "SynthVision Hackathon", text: "AI Week, organised by Krithomedh at VNRVJIET." },
  { date: "Nov 2025", place: "1st place", title: "CONVERGENCE 2K25", text: "Project Contest (Software) at a national technical symposium, VNRVJIET." },
  { date: "Oct 2025", place: "1st runner-up", title: "VJ Hackathon: Smart Innovations", text: "National-level hackathon at VNRVJIET." },
];

export const STACK: [string, string[]][] = [
  ["Languages", ["Python", "JavaScript", "TypeScript", "Java", "C", "C++", "SQL"]],
  ["AI and data", ["scikit-learn", "XGBoost", "LightGBM", "PyTorch", "LangChain", "RAG", "Pandas", "NumPy"]],
  ["Frontend", ["React", "Next.js", "Tailwind CSS", "Three.js", "HTML", "CSS"]],
  ["Backend", ["Node.js", "Express", "FastAPI", "REST APIs"]],
  ["Databases", ["PostgreSQL", "MongoDB", "MySQL", "SQLite", "Firebase", "Supabase"]],
  ["Tools", ["Git", "GitHub", "Docker", "Jupyter", "Vercel"]],
];

export const EDUCATION = [
  { when: "2024 — 2028", school: "VNR Vignana Jyothi Institute of Engineering & Technology", degree: "B.Tech in Computer Science and Engineering (Honors), Data Science", extra: "Hyderabad · CGPA 9.1" },
  { when: "In progress", school: "IIT Madras", degree: "Online B.S. in Data Science and Applications", extra: "Alongside the B.Tech" },
];
