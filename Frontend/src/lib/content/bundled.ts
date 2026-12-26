import type { z } from "zod";
import { Content } from "./schema";

/**
 * The content that ships with the site. It is used until something is published from the Studio, and after that for
 * whatever the published content does not have yet. Claims about projects are limited to what their repositories contain.
 */
const GH = "https://github.com/harshith-kumar4452";

export const BUNDLED: z.input<typeof Content> = {
  profile: {
    name: "Harshith Kumar",
    fullName: "Kakkirala Harshith Kumar",
    headline: "Hey, I’m Harshith Kumar.",
    intro: "I’m a Computer Science student specialising in Data Science. I build intelligent applications, explore AI, and develop software products that solve real-world problems.",
    description: "Harshith Kumar is a Computer Science student in Hyderabad, specialising in Data Science, who builds AI and full-stack products such as Maarg and Wanderly.",
    roles: ["Software Engineer", "AI & ML Developer", "Full-Stack Developer"],
    location: "Hyderabad, India",
    email: "harshithkumar4452@gmail.com",
    github: GH,
    linkedin: "https://linkedin.com/in/kakkirala-harshithkumar",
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
    { id: "contact", label: "Contact", title: "Have an idea?", accent: "Let’s build it.", shown: true, menu: true },
  ],

  projects: [
    {
      id: "maarg",
      colour: "#b8651b",
      name: "Maarg",
      aliases: ["marg", "mark", "marga", "maargh", "logistics project"],
      say: "Maarg finds misplaced shipments and sends them home on vehicles already heading that way.",
      featured: true,
      tags: ["AI", "Logistics", "Full stack"],
      summary: "Finds misplaced shipments and sends them home on vehicles already heading that way.",
      problem: "A misplaced parcel costs more every hour it waits, and sending a dedicated vehicle to recover it is slow and expensive.",
      solution: "Predict where shipments are likely to go missing, price each hour of delay in rupees, then use spare capacity on existing runs to bring them back, with a reason attached to every plan.",
      role: "Repository owner and sole committer.",
      features: [
        "Four portals for admins, dispatchers, drivers and customers, over one live network.",
        "Shipments ride along on vehicles already going that way, or go to a reverse auction where drivers bid.",
        "A heat map of risk across the network, hour by hour.",
        "Every plan comes with a reason and the alternatives it beat.",
        "Four policies an admin can switch between: balanced, deadlines first, fairness, or protecting the network.",
      ],
      steps: [
        { title: "Predict", text: "A scikit-learn classifier scores the risk of misplacement." },
        { title: "Price", text: "A temperature engine turns urgency into one cost per hour of delay." },
        { title: "Plan", text: "A piggy router and route fusion search existing vehicle runs, alongside a reverse auction." },
        { title: "Remember", text: "Graph memory gives re-planning a warm start when a route fails." },
        { title: "Explain", text: "A counterfactual explainer says why a plan beat the alternatives." },
      ],
      decisions: [
        { title: "One price for urgency", text: "Deadlines, lateness, priority and knock-on delays all become rupees per hour, so the router and the auction compare plans in the same unit." },
        { title: "A cascade that cannot loop", text: "When one truck is late, its effects are followed through the network. Each shipment, vehicle and hub is visited once, within four hops, and the influence fades at every hop." },
        { title: "SQLite here, PostgreSQL there", text: "The same code runs on a laptop and in production. Only one setting changes." },
      ],
      challenges: [
        "Re-planning when conditions change by reusing what the graph has already explored.",
        "Keeping nine engines behind one orchestrator, with tests for each.",
        "Giving admins, dispatchers, drivers and customers different views of one network.",
      ],
      results: [
        "Nine engines behind one planner, with 711 automated tests passing in the repository’s own log.",
        "An honest gap: the public training data has no real lost-parcel scans, so the risk model learns from a stand-in label and is a weak predictor so far.",
      ],
      next: [
        "Train the risk model on real scan data.",
        "Draw every leg on real roads instead of stylised arcs.",
      ],
      stack: ["Python", "FastAPI", "scikit-learn", "pandas", "PostgreSQL", "SQLite", "Firebase", "Leaflet", "JavaScript"],
      shots: [
        { src: "/work/maarg-dispatch.jpg", alt: "Maarg dispatcher console: a queue of misplaced shipments beside a recovery plan" },
        { src: "/work/maarg-network.jpg", alt: "Maarg heat map of the logistics network across India" },
        { src: "/work/maarg-home.jpg", alt: "Maarg landing page with an illustrated truck" },
      ],
      note: "A prototype. The dashboards are shown with its built-in demo data.",
      demo: "delay",
      code: `${GH}/Maarg`,
    },
    {
      id: "wanderly",
      colour: "#1b7390",
      name: "Wanderly",
      aliases: ["wander lee", "wonderly", "travel project", "trip planner"],
      say: "Wanderly lets you explore every state of India on a 3D map, then turns one into a day-by-day plan.",
      featured: true,
      tags: ["AI", "Travel", "Full stack"],
      summary: "Explore India's 28 states and 8 Union Territories, then turn one into a day-by-day plan.",
      problem: "Planning a trip across India means stitching together places, seasons and routes from many scattered pages.",
      solution: "One journey: explore a 3D map, read about a state, see what is in season and generate a plan. Jimmy, an on-screen guide, answers questions from a curated travel guide.",
      role: "Repository owner and sole committer.",
      features: [
        "A 3D map of India where every state and Union Territory opens its own guide.",
        "A planner that turns a start, a destination and a number of days into a day-by-day route.",
        "Jimmy, a guide who answers questions and walks new visitors through the site.",
        "Accounts with saved trips and a traveller profile.",
      ],
      steps: [
        { title: "Ask", text: "Gemini reads the visitor's words and picks a tool and a state." },
        { title: "Retrieve", text: "Ordinary code searches the curated guide and state facts." },
        { title: "Answer", text: "Gemini words the reply using only what the tools returned." },
        { title: "Fall back", text: "If the model is unavailable, rules answer instead." },
      ],
      decisions: [
        { title: "The model never supplies a fact", text: "It chooses which tool to use and words the reply. Places and links always come from the guide, so it cannot invent a beach." },
        { title: "Keyword ranking first", text: "Each place is a small document ranked with BM25. That is fast, free and easy to check, and can be swapped for search by meaning later." },
        { title: "The database decides who sees a trip", text: "Row level security in Supabase protects saved trips even if a page has a mistake." },
      ],
      challenges: [
        "Stopping the guide from inventing places: the model never supplies a fact or a link.",
        "Staying useful when the model's quota runs out.",
        "Making a 3D map of 36 regions clickable and readable.",
      ],
      results: ["Live, covering all 28 states and 8 Union Territories.", "The guide keeps answering when the language model does not."],
      next: ["Search by meaning, so “somewhere quiet and cold” finds the right places without matching words."],
      stack: ["Next.js", "React", "TypeScript", "Three.js", "Supabase", "Gemini API", "Tailwind CSS"],
      shots: [
        { src: "/work/wanderly-home.jpg", alt: "Wanderly home page with Jimmy, the travel guide, in a winter landscape" },
        { src: "/work/wanderly-map.jpg", alt: "Wanderly's 3D map of India beside a list of states" },
        { src: "/work/wanderly-plan.jpg", alt: "Wanderly trip planner asking for a start, a destination and a number of days" },
      ],
      demo: "intent",
      live: "https://wanderly-nine-mu.vercel.app/",
    },
    {
      id: "agrichain",
      colour: "#4d7f2a",
      name: "AgriChain",
      aliases: ["agree chain", "agri chain", "farming project", "blockchain project"],
      say: "AgriChain follows a batch of produce from the farmer to the shelf, with a QR code and a record anyone can check.",
      featured: true,
      tags: ["Blockchain", "Supply chain", "Full stack"],
      summary: "Follows a batch of produce from farmer to shelf with QR codes and a verifiable record.",
      problem: "Buyers cannot check where produce came from or who handled it on the way.",
      solution: "Farmers create batches with QR codes. Each hand-off is scanned and logged, and records can be anchored on chain with a Solidity contract.",
      features: [
        "Farmers register a batch and get a QR code to print.",
        "Aggregators and retailers scan it with a phone camera to log each hand-off.",
        "Consumers scan the same code to read the whole journey.",
        "An optional blockchain fingerprint shows whether a record was changed later.",
      ],
      steps: [
        { title: "Create", text: "A farmer registers a batch and gets its QR code." },
        { title: "Scan", text: "Aggregators and retailers log each hand-off with a camera." },
        { title: "Anchor", text: "An optional Solidity contract on a Polygon testnet records integrity." },
        { title: "Verify", text: "A consumer scans the code to read the trail." },
      ],
      decisions: [
        { title: "Only the fingerprint goes on chain", text: "The contract stores a hash, a time and a sender. The details stay in the database, which keeps the chain cheap and private." },
        { title: "Blockchain is optional", text: "Everything else works without a wallet, so a farmer never needs one." },
      ],
      challenges: ["Reliable QR scanning across phone cameras.", "Four roles with different permissions over one data model."],
      next: ["Move the contract from Polygon’s retired Mumbai test network to its replacement.", "Let only a batch’s owner update its on-chain fingerprint."],
      stack: ["Next.js", "React", "TypeScript", "Firebase", "Solidity", "Tailwind CSS"],
      demo: "tamper",
      code: `${GH}/Agrichain`,
    },
    {
      id: "gensathi",
      colour: "#c2452f",
      name: "GenSathi",
      aliases: ["spirit", "jan sathi", "gen saathi", "civic project"],
      say: "GenSathi lets citizens report local problems with a photo and a pin, and administrators close them with proof.",
      featured: true,
      tags: ["Civic tech", "Full stack"],
      summary: "Citizens report local problems with a photo and a pin. Administrators close them with proof.",
      problem: "Civic complaints get duplicated, lost, or closed without anyone knowing whether the work happened.",
      solution: "Geotagged reports with duplicate detection, community upvotes to set priority, and before-and-after photos to resolve.",
      features: [
        "A five-step report: category, photo, location, description, confirm.",
        "A warning when the same problem is already open within 150 metres.",
        "Upvotes that move urgent issues up the admin queue.",
        "Before-and-after photos are needed to close a report.",
        "Points and a leaderboard for people who report and verify.",
      ],
      steps: [
        { title: "Report", text: "Photo, location and description from a phone." },
        { title: "De-duplicate", text: "Distance checks flag similar reports within 150 metres." },
        { title: "Prioritise", text: "Upvotes move urgent issues up the admin queue." },
        { title: "Resolve", text: "Firestore listeners update the map when proof is uploaded." },
      ],
      decisions: [
        { title: "Distance on a round Earth", text: "The Haversine formula measures real metres between two points, so 150 metres means the same in every city." },
        { title: "Ask, do not block", text: "A possible duplicate is shown to the citizen, who decides. If the check fails, the report still goes through." },
      ],
      challenges: ["Detecting duplicates without a search server.", "Keeping a live map in step with status changes."],
      results: ["Live, and built for a webathon in February 2026."],
      next: ["Look up nearby reports by map square, so the duplicate check stays quick with thousands of reports."],
      stack: ["Next.js", "React", "TypeScript", "Firebase", "Leaflet", "Tailwind CSS"],
      shots: [{ src: "/work/gensathi.jpg", alt: "GenSathi landing page inviting citizens to report civic issues" }],
      note: "Built for a webathon in February 2026.",
      demo: "nearby",
      code: `${GH}/Spirit`,
      live: "https://spirit-rho.vercel.app/",
    },
    {
      id: "learning-hub",
      name: "Learning Hub",
      aliases: ["roadmap tracker", "roadmaps tracker", "mock interviewer"],
      say: "Learning Hub puts learning roadmaps, daily coding picks and an AI mock interviewer in one place.",
      featured: false,
      tags: ["AI", "Education", "Full stack"],
      summary: "Learning roadmaps, daily coding picks and an AI mock interviewer in one place.",
      stack: ["React", "Express", "Node.js", "JavaScript", "MongoDB", "Gemini API"],
      shots: [{ src: "/work/learning-hub.jpg", alt: "Learning Hub home page with study topics and a two-week practice routine" }],
      code: `${GH}/roadmap-tracker`,
      live: "https://roadmaps-tracker.vercel.app/",
    },
    {
      id: "knowledge-assistant",
      name: "Knowledge Assistant",
      aliases: ["build with rag", "rag assistant", "rag project", "document assistant"],
      say: "Knowledge Assistant answers questions from a company’s own documents and says where each answer came from.",
      featured: false,
      tags: ["AI", "Data"],
      summary: "Answers questions from a company’s own documents and cites where each answer came from.",
      stack: ["Python", "LangChain", "PyTorch", "RAG"],
      code: `${GH}/Build-with-Rag`,
    },
    {
      id: "campus-pocket",
      name: "Campus Pocket",
      aliases: ["campus app", "parent portal"],
      say: "Campus Pocket is a mobile academic portal for parents and students.",
      featured: false,
      tags: ["Mobile", "Education"],
      summary: "An academic portal app for parents and students.",
      stack: ["React Native", "TypeScript", "Supabase"],
      code: `${GH}/CampusPocket`,
    },
    {
      id: "campus-vehicle",
      name: "Campus Vehicle",
      aliases: ["campus vehicles", "parking project", "vehicle registration"],
      say: "Campus Vehicle registers vehicles on a university campus and tracks parking and speeding violations.",
      featured: false,
      tags: ["Full stack", "Education"],
      summary: "Registers vehicles on a university campus and tracks parking and speeding violations.",
      stack: ["React", "TypeScript", "Supabase", "Tailwind CSS"],
      code: `${GH}/Campus-Vehicle`,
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
    { id: "java", name: "Java", group: "Languages", about: "Strict and dependable, and a common choice for large systems and data structures.", related: ["cpp"] },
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
      { project: "maarg", how: "The API and live updates behind all four portals" },
    ] },
    { id: "rest-apis", name: "REST APIs", aliases: ["rest api", "restful", "apis"], group: "Backend", about: "A common language for pages and servers to talk to each other.", related: ["fastapi", "express"], used: [
      { project: "maarg", how: "Shipments, hubs, auctions and maps" },
      { project: "learning-hub", how: "Progress, tasks and interviews" },
    ] },

    { id: "postgresql", name: "PostgreSQL", aliases: ["postgres", "postgre"], group: "Databases", about: "A dependable database that keeps related data correct.", related: ["sql", "supabase", "sqlite"], used: [
      { project: "maarg", how: "The production database" },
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
      { project: "maarg", how: "Sign-in" },
    ] },
    { id: "supabase", name: "Supabase", aliases: ["superbase", "supa base"], group: "Databases", about: "PostgreSQL with sign-in and storage around it.", related: ["postgresql", "sql"], used: [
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
    { role: "Vice Chair", org: "CSI SBC, VNR VJIET", text: "Leadership, event coordination and technical community engagement." },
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
        question: "Does he have experience in cloud computing?",
        also: ["Has he used AWS or Azure?", "Does he know Google Cloud?", "What cloud platforms does he know?", "Has he deployed anything to the cloud?"],
        answer: "No cloud platform such as AWS or Azure is listed here. The nearest are Vercel for hosting, and Firebase and Supabase as hosted back ends. All three are used in real projects.",
      },
      {
        question: "Is he available for an internship or a job?",
        also: ["Is he looking for work?", "Is he open to work?", "When can he start?", "What is his notice period?", "Does he do freelance work?", "Would he relocate?", "Can he work remotely?"],
        answer: "This site does not say, so please ask him. What it does say is that his B.Tech runs until 2028, so he is still studying. The contact form reaches him directly.",
      },
      {
        question: "How was this website built?",
        also: ["What is this site made with?", "What technology does this portfolio use?", "How was this portfolio made?", "Who made this website?"],
        answer: "It is a Next.js site written in TypeScript. The 3D scenes use Three.js, and I was modelled and animated in Blender. The cube, the skill balls and the project demos all run in your browser.",
      },
      {
        question: "How were you made?",
        also: ["Who made you?", "How were you animated?", "Are you a 3D model?"],
        answer: "I am a 3D model of Harshith, built and animated in Blender. Three.js draws me here. My play is chosen by a small set of rules, so it costs nothing.",
      },
      {
        question: "How do you know the answers?",
        also: ["How do you work?", "Where do your answers come from?", "Can you make things up?", "Are you ChatGPT?", "Which AI model are you?"],
        answer: "I answer from what Harshith has published on this site, and say so when something is not covered. I can also move around the page and show you things.",
      },
      {
        question: "Does he write tests?",
        also: ["Does he test his code?", "What about testing?", "Does he do unit testing?", "Testing"],
        answer: "Yes. Maarg’s own log shows 711 automated tests passing, and Learning Hub has a test suite too.",
      },
      {
        question: "Can I try Maarg online?",
        also: ["Is Maarg live?", "Where is the Maarg website?"],
        answer: "Maarg has no public link. Its code is on GitHub, and its case study has screenshots and a small working demo of how it prices delay.",
      },
    ],
    quickTour: [
      { section: "about", say: "This is Harshith Kumar, a Computer Science student in Hyderabad specialising in Data Science. He is working towards two degrees at once, and builds software alongside both." },
      { section: "work", project: "maarg", say: "Maarg is the project to start with. It finds misplaced shipments and sends them home on vehicles already heading that way. Every plan comes with a reason." },
      { section: "work", project: "wanderly", say: "Wanderly is live. You explore India on a 3D map, then get a day-by-day plan. Its guide can only name places from a curated travel guide, so it cannot invent one." },
      { section: "achievements", say: "Three results in five months: first place at CONVERGENCE 2K25, and second at two hackathons." },
      { section: "stack", say: "These are his tools. Pick any one to see which project used it. If there is no public project for it yet, it says so." },
      { section: "contact", say: "That is the short version. Write here and the message goes straight to Harshith. The résumé is one click away too." },
    ],
    fullTour: [
      { section: "about", say: "This is Harshith Kumar, a Computer Science student in Hyderabad specialising in Data Science. His projects start with a problem he can point at: lost parcels, trips that take twenty browser tabs, potholes nobody follows up on." },
      { section: "work", project: "maarg", say: "Maarg finds misplaced shipments and sends them home on vehicles already heading that way. It prices every hour of delay in rupees, so different plans can be compared fairly." },
      { section: "work", project: "wanderly", say: "Wanderly is live. You explore India on a 3D map, then get a day-by-day plan. Its guide can only name places from a curated travel guide, so it cannot invent one." },
      { section: "work", project: "agrichain", say: "AgriChain follows a batch of produce from the farmer to the shelf. Each hand-off is scanned from a QR code, and an optional blockchain fingerprint shows if a record was changed later." },
      { section: "work", project: "gensathi", say: "GenSathi lets citizens report local problems with a photo and a pin. It warns when the same problem is already open within 150 metres, and before-and-after photos are needed to close a report." },
      { section: "leadership", say: "Away from the code, he is Vice Chair of CSI SBC at VNR VJIET, designs for VJ DataQuesters, and helped organise the orientation for juniors." },
      { section: "achievements", say: "Three results in five months: first place at CONVERGENCE 2K25, and second at two hackathons." },
      { section: "stack", say: "These are his tools. Pick any one to see which project used it. If there is no public project for it yet, it says so." },
      { section: "education", say: "Two degrees at once: a B.Tech in Computer Science at VNR VJIET, where his CGPA is 9.1, and an online B.S. in Data Science with IIT Madras." },
      { section: "contact", say: "That is everything. Write here and the message goes straight to Harshith. His résumé, GitHub and LinkedIn are here too." },
    ],
  },
};

export const bundled = Content.parse(BUNDLED);
