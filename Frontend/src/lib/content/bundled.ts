import type { z } from "zod";
import spoken from "./lines.json";
import { Content } from "./schema";
import { STUDIES } from "./studies";

/**
 * The content that ships with the site. It is used until something is published from the Studio, and after that for
 * whatever the published content does not have yet. Claims about projects are limited to what their repositories contain.
 */
const GH = "https://github.com/harshith-kumar4452";

export const BUNDLED: z.input<typeof Content> = {
  contentRevision: 1,
  profile: {
    name: "Harshith Kumar",
    fullName: "Kakkirala Harshith Kumar",
    headline: "Hey, I’m Harshith Kumar.",
    intro: "I’m a Computer Science student specialising in Data Science. I build AI tools for everyday problems, from missing parcels to planning a trip. I served as Vice Chair of CSI SBC at VNR VJIET.",
    description: "Harshith Kumar is a Computer Science student in Hyderabad, specialising in Data Science, who builds AI and full-stack products such as Maarg and Wanderly.",
    roles: ["Software Engineer", "AI & ML Developer", "Full-Stack Developer"],
    location: "Hyderabad, India",
    email: "harshithkumar4452@gmail.com",
    github: GH,
    linkedin: "https://www.linkedin.com/in/harshith-kumar-kakkirala-56311532b/",
    leetcode: "https://leetcode.com/u/harshith_1510_/",
    resume: "/assets/Harshith_Resume.pdf",
    aboutTitle: "I learn by shipping the thing.",
    aboutLead: "I build intelligent applications and digital products that solve real-world problems.",
    about: [
      "Lost parcels, trips that take twenty browser tabs to plan, potholes nobody follows up on. My projects start with a problem I can point at, then I work out which parts need a model and which parts need plain, dependable code.",
      "I’m studying for a B.Tech at VNR VJIET and a B.S. in Data Science with IIT Madras at the same time, and I build alongside both.",
    ],
  },

  // In the order of the walk through the room. Leadership carries the menu's "Experience" until there is work experience to show.
  sections: [
    { id: "about", label: "About", title: "About", shown: true, menu: true },
    { id: "stack", label: "Skills", title: "What I build with", shown: true, menu: false },
    { id: "education", label: "Education", title: "Two degrees, one timetable", shown: true, menu: false },
    { id: "experience", label: "Work experience", title: "Experience", shown: false, menu: false },
    { id: "leadership", label: "Experience", title: "Leading, designing, organising", shown: true, menu: true },
    { id: "achievements", label: "Achievements", title: "Hackathons and contests", shown: true, menu: true },
    { id: "certifications", label: "Certificates", title: "Certifications", shown: false, menu: false },
    { id: "work", label: "Projects", title: "Selected work", shown: true, menu: true },
    { id: "questions", label: "Questions", title: "Got a question?", accent: "Drop it in the jar.", shown: true, menu: false },
    { id: "contact", label: "Contact", title: "Have an idea?", accent: "Let’s build it.", shown: true, menu: true },
  ],

  projects: [
    {
      id: "maarg",
      colour: "#b8651b",
      name: "Maarg",
      aliases: ["marg", "mark", "marga", "maargh", "logistics project"],
      say: "Maarg finds misplaced shipments and explores adaptive reverse-logistics routes and recovery outcomes.",
      talk: "Maarg started with misplaced shipments and now explores adaptive reverse logistics, graph memory and recovery decisions. The Vercel frontend is live with Supabase account sign-in; logistics portals use sample data.",
      featured: true,
      tags: ["AI", "Logistics", "Full stack"],
      summary: "Adaptive reverse-logistics and shipment recovery optimizer using graph memory, piggy routing and recovery scoring.",
      ...STUDIES.maarg,
      role: "Repository owner and sole committer.",
      stack: ["Python", "FastAPI", "scikit-learn", "pandas", "PostgreSQL", "SQLite", "Supabase", "Firebase", "Leaflet", "JavaScript"],
      shots: [
        { src: "/work/maarg-dispatch.webp", alt: "Maarg dispatcher console: a queue of misplaced shipments beside a recovery plan" },
        { src: "/work/maarg-network.webp", alt: "Maarg heat map of the logistics network across India" },
        { src: "/work/maarg-home.webp", alt: "Maarg landing page with an illustrated truck" },
      ],
      note: "Live Vercel frontend with Supabase Auth and a verified database connection. Role portals use sample data; the Python recovery engine is not hosted.",
      demo: "delay",
      code: `${GH}/Maarg`,
      live: "https://maarg-umber.vercel.app/",
    },
    {
      id: "wanderly",
      colour: "#1b7390",
      name: "Wanderly",
      aliases: ["wander lee", "wonderly", "travel project", "trip planner"],
      say: "Wanderly lets you explore every state of India on a 3D map, then turns one into a day-by-day plan.",
      talk: spoken.projects.wanderly,
      featured: true,
      tags: ["AI", "Travel", "Full stack"],
      summary: "Explore India's 28 states and 8 Union Territories, then turn one into a day-by-day plan.",
      ...STUDIES.wanderly,
      role: "Repository owner and sole committer.",
      stack: ["Next.js", "React", "TypeScript", "Three.js", "Supabase", "Gemini API", "Tailwind CSS"],
      shots: [
        { src: "/work/wanderly-home.webp", alt: "Wanderly home page with Jimmy, the travel guide, in a winter landscape" },
        { src: "/work/wanderly-map.webp", alt: "Wanderly's 3D map of India beside a list of states" },
        { src: "/work/wanderly-plan.webp", alt: "Wanderly trip planner asking for a start, a destination and a number of days" },
      ],
      demo: "intent",
      live: "https://wanderly-nine-mu.vercel.app/",
    },
    {
      id: "agrichain",
      colour: "#4d7f2a",
      name: "AgriChain",
      aliases: ["agree chain", "agri chain", "farming project", "blockchain project"],
      say: "AgriChain follows a batch of produce from the farmer to the shelf, and its QR code opens the whole journey for anyone.",
      talk: spoken.projects.agrichain,
      featured: true,
      tags: ["Blockchain", "Supply chain", "Full stack"],
      summary: "Follows a batch of produce from farmer to shelf. Its QR code opens the whole journey.",
      ...STUDIES.agrichain,
      stack: ["Next.js", "React", "TypeScript", "Firebase", "Solidity", "Tailwind CSS"],
      shots: [{ src: "/work/agrichain.webp", alt: "AgriChain start page, where farmers, officers, aggregators, retailers and administrators choose their role" }],
      demo: "tamper",
      code: `${GH}/Agrichain`,
    },
    {
      id: "gensathi",
      colour: "#c2452f",
      name: "GenSathi",
      aliases: ["spirit", "jan sathi", "gen saathi", "civic project"],
      say: "GenSathi lets citizens report local problems with a photo and a pin, and administrators close them with proof.",
      talk: spoken.projects.gensathi,
      featured: true,
      tags: ["Civic tech", "Full stack"],
      summary: "Citizens report local problems with a photo and a pin. Administrators close them with proof.",
      ...STUDIES.gensathi,
      stack: ["Next.js", "React", "TypeScript", "Firebase", "Leaflet", "Tailwind CSS"],
      shots: [{ src: "/work/gensathi.webp", alt: "GenSathi landing page inviting citizens to report civic issues" }],
      note: "Built for a webathon in February 2026.",
      demo: "nearby",
      code: `${GH}/Spirit`,
      live: "https://spirit-rho.vercel.app/",
    },
    {
      id: "learning-hub",
      colour: "#128067",
      name: "Learning Hub",
      aliases: ["roadmap tracker", "roadmaps tracker", "mock interviewer"],
      say: "Learning Hub puts learning roadmaps, daily coding picks and an AI mock interviewer in one place.",
      talk: spoken.projects["learning-hub"],
      featured: true,
      tags: ["AI", "Education", "Full stack"],
      summary: "40 roadmaps, 4,600+ topics, 718 interview questions, daily coding, AI mock interviews and Google Calendar sync.",
      ...STUDIES["learning-hub"],
      role: "Repository owner and sole committer.",
      stack: ["React", "Material UI", "Vite", "Express", "Node.js", "JavaScript", "MongoDB", "Gemini API", "Google Calendar API"],
      shots: [{ src: "/work/learning-hub.webp", alt: "Learning Hub home page with study topics and a two-week practice routine" }],
      code: `${GH}/roadmap-tracker`,
      live: "https://roadmaps-tracker.vercel.app/",
    },
    {
      id: "knowledge-assistant",
      standalone: true,
      ...STUDIES["knowledge-assistant"],
      name: "Knowledge Assistant",
      aliases: ["build with rag", "rag assistant", "rag project", "document assistant"],
      say: "Knowledge Assistant answers questions from a company’s own documents and returns the passages it retrieved.",
      featured: false,
      tags: ["AI", "Data"],
      summary: "Answers questions from a company’s own documents and returns the passages it retrieved.",
      stack: ["Python", "LangChain", "PyTorch", "RAG"],
      archived: true,
      note: "Historical project; its repository is not publicly accessible.",
    },
    {
      id: "campus-pocket",
      standalone: true,
      ...STUDIES["campus-pocket"],
      name: "Campus Pocket",
      aliases: ["campus app", "parent portal"],
      say: "Campus Pocket is a mobile academic portal for parents and students.",
      featured: false,
      tags: ["Mobile", "Education"],
      summary: "An academic portal app for parents and students.",
      stack: ["React Native", "TypeScript", "Supabase"],
      archived: true,
      note: "Historical project; its repository is not publicly accessible.",
    },
    {
      id: "campus-vehicle",
      standalone: true,
      ...STUDIES["campus-vehicle"],
      name: "Campus Vehicle",
      aliases: ["campus vehicles", "parking project", "vehicle registration"],
      say: "Campus Vehicle lets students and faculty register vehicles for staff review.",
      featured: false,
      tags: ["Full stack", "Education"],
      summary: "Staff review vehicle applications from students and faculty.",
      stack: ["React", "TypeScript", "Supabase", "Tailwind CSS"],
      archived: true,
      note: "Historical project; its repository is not publicly accessible.",
    },
    {
      id: "trevia",
      name: "Trevia",
      aliases: ["trevia-master", "india travel companion"],
      featured: false,
      tags: ["AI", "Travel", "Full stack"],
      summary: "An India travel companion with itinerary planning, destination discovery, budgeting and regional safety guides.",
      stack: ["Next.js", "React", "TypeScript", "Tailwind CSS"],
      code: `${GH}/trevia-master`,
      live: "https://trevia-master.vercel.app/",
    },
    {
      id: "tadka",
      name: "Tadka",
      aliases: ["WT", "food delivery"],
      featured: false,
      tags: ["Full stack", "Databases"],
      summary: "Three-role food delivery demo with restaurant workflows, customer orders, rider tracking and polyglot persistence.",
      stack: ["Java", "Servlets", "JSP", "Hibernate", "PostgreSQL", "pgvector", "Redis", "MongoDB", "Elasticsearch", "Cassandra", "Docker", "Leaflet"],
      code: `${GH}/WT`,
      note: "Local demo; payments are simulated.",
    },
    {
      id: "developer-toolkit",
      name: "Developer Toolkit",
      aliases: ["developerkit", "database diagram"],
      featured: false,
      tags: ["Developer tools", "Databases"],
      summary: "Reusable architecture templates and an interactive, dependency-free ER diagram visualizer with search, pan, zoom and guided tours.",
      stack: ["HTML", "CSS", "JavaScript", "SVG"],
      code: `${GH}/developerkit`,
    },
    {
      id: "resources",
      name: "Developer Resources",
      aliases: ["knowledge base", "resources"],
      featured: false,
      tags: ["Education", "Developer tools"],
      summary: "Organized study resources for SQL, DSA, database schemas, programming, web development, cheatsheets and starters.",
      stack: ["SQL", "Markdown"],
      code: `${GH}/Resources`,
    },
  ],

  skills: [
    { id: "python", name: "Python", group: "Languages", about: "The language behind the data and AI work: planning engines, model training and APIs.", related: ["fastapi", "pandas", "scikit-learn"], used: [
      { project: "maarg", how: "All nine engines, the API and their tests" },
      { project: "knowledge-assistant", how: "The whole pipeline, from reading documents to cited answers" },
    ] },
    { id: "javascript", name: "JavaScript", aliases: ["js"], group: "Languages", about: "Runs in every browser, and on servers through Node.js.", related: ["typescript", "nodejs", "react"], used: [
      { project: "maarg", how: "Four portals and live maps, written without a framework" },
      { project: "learning-hub", how: "Both the pages and the server" },
    ] },
    { id: "typescript", name: "TypeScript", aliases: ["ts"], group: "Languages", about: "JavaScript with types, so mistakes show up before visitors meet them.", related: ["javascript", "react", "nextjs"], used: [
      { project: "wanderly", how: "The whole application" },
      { project: "gensathi", how: "The whole application" },
      { project: "agrichain", how: "The whole application" },
      { project: "campus-pocket", how: "The whole mobile app" },
    ] },
    { id: "java", name: "Java", group: "Languages", about: "Strict and dependable, and a common choice for large systems and data structures.", related: ["cpp"], used: [{ project: "tadka", how: "Servlets, JSP and Hibernate power the food delivery workflows" }] },
    { id: "c", name: "C", aliases: ["c language", "c programming"], group: "Languages", about: "Close to the machine. Good for learning how memory really works.", related: ["cpp"] },
    { id: "cpp", name: "C++", aliases: ["cpp", "c plus plus"], group: "Languages", about: "Fast, and a favourite for algorithms and contest problems.", related: ["c"] },
    { id: "sql", name: "SQL", aliases: ["sequel"], group: "Languages", about: "Asks a database precise questions and sets rules for its data.", related: ["postgresql", "supabase", "mysql"], used: [
      { project: "wanderly", how: "Tables for profiles, trips and sign-ups, with rules about who may read them" },
      { project: "campus-vehicle", how: "Registration tables and access rules" },
    ] },

    { id: "scikit-learn", name: "scikit-learn", aliases: ["sklearn", "scikit"], group: "AI and data", about: "Classic machine learning: classification, regression and honest evaluation.", related: ["pandas", "numpy", "python"], used: [
      { project: "maarg", how: "A random forest that scores each leg’s risk of misplacement" },
    ] },
    { id: "xgboost", name: "XGBoost", aliases: ["extreme gradient boosting"], group: "AI and data", about: "Boosted decision trees, strong on tables of data.", related: ["lightgbm", "scikit-learn"] },
    { id: "lightgbm", name: "LightGBM", aliases: ["light gradient boosting"], group: "AI and data", about: "Boosted trees that train quickly on large tables.", related: ["xgboost", "scikit-learn"] },
    { id: "pytorch", name: "PyTorch", aliases: ["torch"], group: "AI and data", about: "Builds and runs neural networks.", related: ["python", "rag"], used: [
      { project: "knowledge-assistant", how: "Runs the model that turns passages into vectors" },
    ] },
    { id: "tensorflow", name: "TensorFlow", aliases: ["tensor flow"], group: "AI and data", about: "Google’s library for building and training neural networks.", related: ["pytorch", "scikit-learn"] },
    { id: "langchain", name: "LangChain", group: "AI and data", about: "Building blocks for applications around language models.", related: ["rag", "python"], used: [
      { project: "knowledge-assistant", how: "Splits long documents into overlapping passages" },
    ] },
    { id: "rag", name: "RAG", aliases: ["retrieval augmented generation"], group: "AI and data", about: "Retrieval-augmented generation: find the right passages first, then answer only from them.", related: ["langchain", "gemini-api"], used: [
      { project: "knowledge-assistant", how: "Finds the passages that matter, then answers with citations" },
      { project: "wanderly", how: "Jimmy answers only with places found in the travel guide" },
    ] },
    { id: "gemini-api", name: "Gemini API", aliases: ["gemini", "google gemini"], group: "AI and data", about: "Google’s language models, called from a server.", related: ["rag"], used: [
      { project: "wanderly", how: "Reads a visitor’s words and picks the right tool" },
      { project: "learning-hub", how: "Runs and scores mock interviews" },
    ] },
    { id: "pandas", name: "pandas", group: "AI and data", about: "Cleans, joins and reshapes tables of data.", related: ["numpy", "python"], used: [
      { project: "maarg", how: "Prepares the logistics data before training" },
    ] },
    { id: "numpy", name: "NumPy", group: "AI and data", about: "Fast maths on large arrays of numbers.", related: ["pandas", "python"], used: [
      { project: "maarg", how: "The numerical work in the training pipeline" },
    ] },

    { id: "react", name: "React", aliases: ["reactjs"], group: "Frontend", about: "Builds interfaces from small parts that keep themselves up to date.", related: ["nextjs", "typescript", "react-native"], used: [
      { project: "wanderly", how: "Every page, including the 3D map" },
      { project: "learning-hub", how: "Roadmaps, calendar and the mock interviewer" },
      { project: "gensathi", how: "The report form, live maps and admin queue" },
      { project: "campus-vehicle", how: "Registration and admin pages" },
    ] },
    { id: "nextjs", name: "Next.js", group: "Frontend", about: "React with pages, server code and fast loading built in.", related: ["react", "typescript", "vercel"], used: [
      { project: "wanderly", how: "Pages, server code and the guide’s endpoint" },
      { project: "gensathi", how: "Citizen and admin sides in one application" },
      { project: "agrichain", how: "Four role-based dashboards" },
    ] },
    { id: "react-native", name: "React Native", group: "Frontend", about: "One codebase for Android and iPhone apps.", related: ["react", "typescript"], used: [
      { project: "campus-pocket", how: "The parent, student and teacher app" },
    ] },
    { id: "tailwind-css", name: "Tailwind CSS", aliases: ["tailwind"], group: "Frontend", about: "Styling written next to the markup, which keeps a design consistent.", related: ["css", "react"], used: [
      { project: "wanderly", how: "The whole design" },
      { project: "gensathi", how: "The whole design" },
      { project: "agrichain", how: "The whole design" },
    ] },
    { id: "threejs", name: "Three.js", aliases: ["webgl"], group: "Frontend", about: "Real 3D in the browser.", related: ["javascript", "react"], used: [
      { project: "wanderly", how: "A 3D map of India you can turn and click" },
    ] },
    { id: "html", name: "HTML", aliases: ["html5"], group: "Frontend", about: "The structure of every page, and most of its accessibility.", related: ["css", "javascript"], used: [
      { project: "maarg", how: "Every portal page, written by hand" },
    ] },
    { id: "css", name: "CSS", aliases: ["css3"], group: "Frontend", about: "Layout, colour and motion.", related: ["html", "tailwind-css"], used: [
      { project: "maarg", how: "The portals’ look, written by hand" },
    ] },

    { id: "nodejs", name: "Node.js", aliases: ["node"], group: "Backend", about: "JavaScript on the server.", related: ["express", "javascript"], used: [
      { project: "learning-hub", how: "The server and its tests" },
    ] },
    { id: "express", name: "Express", aliases: ["express.js"], group: "Backend", about: "A small, well-known way to build web servers.", related: ["nodejs", "rest-apis", "mongodb"], used: [
      { project: "learning-hub", how: "Sign-in, roadmaps, interviews and calendar sync" },
    ] },
    { id: "fastapi", name: "FastAPI", aliases: ["fast api"], group: "Backend", about: "Python APIs that check their own inputs.", related: ["python", "rest-apis", "postgresql"], used: [
      { project: "maarg", how: "The local recovery API and live-event implementation" },
    ] },
    { id: "rest-apis", name: "REST APIs", aliases: ["rest api", "restful", "apis"], group: "Backend", about: "A common language for pages and servers to talk to each other.", related: ["fastapi", "express"], used: [
      { project: "maarg", how: "Shipments, hubs, auctions and maps" },
      { project: "learning-hub", how: "Progress, tasks and interviews" },
    ] },

    { id: "postgresql", name: "PostgreSQL", aliases: ["postgres", "postgre"], group: "Databases", about: "A dependable database that keeps related data correct.", related: ["sql", "supabase", "sqlite"], used: [
      { project: "maarg", how: "The hosted Supabase PostgreSQL schema; the recovery engine is not deployed" },
    ] },
    { id: "mongodb", name: "MongoDB", aliases: ["mongo"], group: "Databases", about: "Stores flexible documents instead of fixed tables.", related: ["express", "nodejs"], used: [
      { project: "learning-hub", how: "Progress, tasks and interview history" },
    ] },
    { id: "mysql", name: "MySQL", aliases: ["my sequel"], group: "Databases", about: "One of the most widely used relational databases.", related: ["sql"] },
    { id: "sqlite", name: "SQLite", aliases: ["sequel lite"], group: "Databases", about: "A whole database in one file. Handy for development.", related: ["sql", "postgresql"], used: [
      { project: "maarg", how: "The development database, swapped for PostgreSQL with one setting" },
    ] },
    { id: "firebase", name: "Firebase", group: "Databases", about: "Sign-in, live data and file storage from Google.", related: ["supabase"], used: [
      { project: "gensathi", how: "Sign-in, live reports and photos" },
      { project: "agrichain", how: "Sign-in and live batch records" },
      { project: "maarg", how: "Legacy FastAPI authentication" },
    ] },
    { id: "supabase", name: "Supabase", aliases: ["superbase", "supa base"], group: "Databases", about: "PostgreSQL with sign-in and storage around it.", related: ["postgresql", "sql"], used: [
      { project: "maarg", how: "Hosted email/password accounts and authenticated database verification" },
      { project: "wanderly", how: "Accounts, saved trips and access rules" },
      { project: "campus-pocket", how: "The school’s records" },
      { project: "campus-vehicle", how: "Registrations and uploaded documents" },
    ] },

    { id: "git", name: "Git", aliases: ["version control"], group: "Tools", about: "Keeps the full history of a project, so any change can be read, compared or undone.", related: ["github"], used: [
      { project: "maarg", how: "Every change to the platform, one commit at a time" },
      { project: "knowledge-assistant", how: "Every change to the pipeline" },
    ] },
    { id: "github", name: "GitHub", group: "Tools", about: "Shares code and its history with anyone who wants to read it.", related: ["git", "vercel"], used: [
      { project: "maarg", how: "Public code, documents and tests" },
      { project: "learning-hub", how: "Public code, published to the live site from there" },
      { project: "gensathi", how: "Public code" },
      { project: "agrichain", how: "Public code" },
    ] },
    { id: "docker", name: "Docker", group: "Tools", about: "Packs an application with everything it needs to run.", related: ["postgresql"] },
    { id: "jupyter", name: "Jupyter", aliases: ["jupyter notebook", "jupiter notebook"], group: "Tools", about: "Notebooks that mix code, results and notes.", related: ["python", "pandas"], used: [
      { project: "maarg", how: "The training notebook for the risk model" },
    ] },
    { id: "vercel", name: "Vercel", group: "Tools", about: "Puts a website online each time its code changes.", related: ["nextjs", "github"], used: [
      { project: "wanderly", how: "Hosting" },
      { project: "gensathi", how: "Hosting" },
      { project: "learning-hub", how: "Hosting" },
    ] },
  ],

  leadership: [
    { role: "Former Vice Chair", org: "CSI SBC, VNR VJIET", text: "Leadership, event coordination and technical community engagement." },
    { role: "Design Team Member", org: "VJ DataQuesters", text: "Design for the college's Data Science community." },
    { role: "Organiser", org: "Navigator", text: "Helped organise the orientation event for juniors." },
  ],

  achievements: [
    { date: "Feb 2026", place: "2nd place", title: "SynthVision Hackathon", text: "AI Week, organised by Krithomedh at VNRVJIET." },
    { date: "Nov 2025", place: "1st place", title: "CONVERGENCE 2K25", text: "Project Contest (Software) at a national technical symposium, VNRVJIET." },
    { date: "Oct 2025", place: "1st runner-up", title: "VJ Hackathon: Smart Innovations", text: "National-level hackathon at VNRVJIET." },
  ],

  education: [
    { when: "2024 — 2028", school: "VNR Vignana Jyothi Institute of Engineering & Technology", degree: "B.Tech in Computer Science and Engineering (Honors), Data Science", extra: "Hyderabad · CGPA 9.1" },
    { when: "In progress", school: "IIT Madras", degree: "Online B.S. in Data Science and Applications", extra: "Alongside the B.Tech" },
  ],

  // Hidden until there is something real to show.
  certifications: [],
  experience: [],

  guide: {
    greeting: "Hi! I’m Mini Harshith, the AI guide to Harshith’s portfolio. Ask me anything about his work, or take the quick tour.",
    tone: "Friendly, quick and plain, like a good host showing a guest around. Short sentences, the point first. A light touch of humour is fine. No sales talk, no superlatives, no exclamation marks in a row.",
    suggestions: ["Show me his best AI projects", "Give me the quick tour", "What has he won?", "How can I contact him?"],
    facts: [
      {
        question: "How was this website built?",
        also: ["What is this site made with?", "What technology does this portfolio use?", "How was this portfolio made?", "Who made this website?"],
        answer: "It is a Next.js site written in TypeScript. The 3D scenes use Three.js, and I was modelled and animated in Blender. The room, the cube and the project demos all run in your browser.",
      },
      {
        question: "Does he write tests?",
        also: ["Does he test his code?", "What about testing?", "Does he do unit testing?", "Testing"],
        answer: "Yes. Maarg’s own log shows 711 automated tests passing, and Learning Hub has a test suite too.",
      },
      {
        question: "Can I try Maarg online?",
        also: ["Is Maarg live?", "Where is the Maarg website?"],
        answer: "Try Maarg at https://maarg-umber.vercel.app/. Create an account or sign in through Supabase; the four role portals currently show sample data. The Python recovery engine is not hosted yet.",
      },
      {
        question: "How were you made?",
        also: ["Who made you?", "How were you animated?", "Are you a 3D model?"],
        answer: "I am a 3D model of Harshith, built and animated in Blender. Three.js draws me here. My play is chosen by a small set of rules, so it costs nothing.",
      },
      {
        question: "Is he available for an internship or a job?",
        also: ["Is he looking for work?", "Is he open to work?", "When can he start?", "What is his notice period?", "Does he do freelance work?", "Would he relocate?", "Can he work remotely?"],
        answer: "This site does not say, so please ask him. What it does say is that his B.Tech runs until 2028, so he is still studying. The contact form reaches him directly.",
      },
      {
        question: "How do you know the answers?",
        also: ["How do you work?", "Where do your answers come from?", "Can you make things up?", "Are you ChatGPT?", "Which AI model are you?"],
        answer: "I answer from what Harshith has published on this site, and say so when something is not covered. I can also move around the page and show you things.",
      },
      {
        question: "Does he have experience in cloud computing?",
        also: ["Has he used AWS or Azure?", "Does he know Google Cloud?", "What cloud platforms does he know?", "Has he deployed anything to the cloud?"],
        answer: "No cloud platform such as AWS or Azure is listed here. The nearest are Vercel for hosting, and Firebase and Supabase as hosted back ends. All three are used in real projects.",
      },
    ],
    quickTour: [
      { section: "about", say: "This is Harshith Kumar, a Computer Science student in Hyderabad specialising in Data Science. He is working towards two degrees at once, and builds software alongside both." },
      { section: "work", project: "maarg", say: "Maarg is an adaptive reverse-logistics optimizer that explores shipment recovery routes and better recovery outcomes." },
      { section: "work", project: "wanderly", say: "Wanderly is live. You explore India on a 3D map, then get a day-by-day plan. Its guide can only name places from a curated travel guide, so it cannot invent one." },
      { section: "achievements", say: "Three results in five months: first place at CONVERGENCE 2K25, and second at two hackathons." },
      { section: "stack", say: "These are his tools. Pick any one to see which project used it. If there is no public project for it yet, it says so." },
      { section: "contact", say: "That is the short version. Write here and the message goes straight to Harshith. The résumé is one click away too." },
    ],
    fullTour: [
      { section: "about", say: "This is Harshith Kumar, a Computer Science student in Hyderabad specialising in Data Science. His projects start with a problem he can point at: lost parcels, trips that take twenty browser tabs, potholes nobody follows up on." },
      { section: "work", project: "maarg", say: "Maarg combines adaptive exploration, graph memory and shipment consolidation to compare recovery decisions." },
      { section: "work", project: "wanderly", say: "Wanderly is live. You explore India on a 3D map, then get a day-by-day plan. Its guide can only name places from a curated travel guide, so it cannot invent one." },
      { section: "work", project: "agrichain", say: "AgriChain follows a batch of produce from the farmer to the shelf. Each hand-off is scanned from a QR code, and anyone with that code can read the whole journey." },
      { section: "work", project: "gensathi", say: "GenSathi lets citizens report local problems with a photo and a pin. It warns when the same problem is already open within 150 metres, and before-and-after photos are needed to close a report." },
      { section: "work", project: "learning-hub", say: "Learning Hub is what he studies with himself: more than 40 roadmaps, a coding problem a day, and a mock interviewer that scores every answer on six skills." },
      { section: "leadership", say: "Away from the code, he served as Vice Chair of CSI SBC at VNR VJIET, designs for VJ DataQuesters, and helped organise the orientation for juniors." },
      { section: "achievements", say: "Three results in five months: first place at CONVERGENCE 2K25, and second at two hackathons." },
      { section: "stack", say: "These are his tools. Pick any one to see which project used it. If there is no public project for it yet, it says so." },
      { section: "education", say: "Two degrees at once: a B.Tech in Computer Science at VNR VJIET, where his CGPA is 9.1, and an online B.S. in Data Science with IIT Madras." },
      { section: "contact", say: "That is everything. Write here and the message goes straight to Harshith. His résumé, GitHub and LinkedIn are here too." },
    ],
  },
};

export const bundled = Content.parse(BUNDLED);
