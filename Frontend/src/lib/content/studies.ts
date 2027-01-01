import type { z } from "zod";
import { PLANS } from "./plans";
import type { Project } from "./schema";

/**
 * The case studies. Everything here was checked against the project's own code, its log or its documents. Where a project
 * falls short, that is written down too. `own` is only filled in where the history of the code shows who wrote it.
 */
type Study = Pick<z.input<typeof Project>, "overview" | "problem" | "background" | "solution" | "features" | "steps" | "plan" | "built" | "decisions" | "challenges" | "own" | "results" | "next">;

export const STUDIES = {
  "knowledge-assistant": {
    overview: {
      what: "Ask a question about a collection of documents and read the answer beside the passages the search turned up. You can check the answer against the text.",
      who: "A reader looking for an answer in a document collection."
    },
    problem: "A question can use different words from the passage that answers it. A reader also needs a way to check which passages informed the answer.",
    solution: "The pipeline splits documents into chunks and embeds them. It searches Qdrant with an embedded question, then passes the retrieved text and the question to the generator.",
    steps: [
      {
        title: "Vector search",
        text: "The retriever embeds the question and searches the collection for nearby chunks."
      },
      {
        title: "Prompt",
        text: "The pipeline passes the retrieved chunks and the original question to the prompt builder."
      },
      {
        title: "Answer",
        text: "The generator produces an answer. The pipeline returns it along with the retrieved chunks, latency and token counts."
      }
    ],
    challenges: [
      {
        title: "Checking the evidence",
        text: "A search result can be related to a question without answering it. Returning the retrieved chunks alongside the answer lets a reader compare the two. The pipeline also records latency and token counts."
      }
    ],
    plan: PLANS["knowledge-assistant"],
  },
  "campus-pocket": {
    overview: {
      what: "A parent opens the attendance screen and sees how many lessons a child attended, missed or arrived late for. Behind the chart, the app reconciles daily records with the class timetable.",
      who: "Parents checking a child’s attendance from a phone."
    },
    problem: "A student can have a daily attendance mark and a different mark for one lesson. A parent looking at the timetable needs to know which one applies.",
    solution: "The attendance hook groups records by date, finds the periods for that weekday and gives a matching subject record priority over the daily mark.",
    steps: [
      {
        title: "Attendance hook",
        text: "The hook requests attendance by student ID and reads the student’s class level to find timetable periods."
      },
      {
        title: "School records",
        text: "The app queries attendance, profiles and timetable_periods. Attendance records come back with the newest date first."
      },
      {
        title: "Period matching",
        text: "For each period on a recorded date, the hook looks for a mark for that subject before using the whole-day mark."
      }
    ],
    challenges: [
      {
        title: "One mark, several lessons",
        text: "A single daily mark can apply to several periods. Each mapped entry combines the record and period identifiers, so two lessons that share a mark can still appear as separate entries."
      }
    ],
    plan: PLANS["campus-pocket"],
  },
  "campus-vehicle": {
    overview: {
      what: "A student or faculty member submits a plate number and supporting documents. A staff member can then find that vehicle in a queue and decide whether to approve it.",
      who: "Students and faculty registering vehicles, and staff reviewing applications."
    },
    problem: "A submission tells staff who wants to register a vehicle. It still needs a review decision, and the same plate can be typed in several ways.",
    solution: "The form checks the uppercase plate, creates a student or faculty record and submits the vehicle as pending. Staff can filter registrations and approve or reject an entry.",
    steps: [
      {
        title: "Owner record",
        text: "The selected role determines whether the insert goes to students or faculty. The form requests the new ID."
      },
      {
        title: "Vehicle record",
        text: "The next insert records the uppercase plate and sets the vehicle status to pending."
      },
      {
        title: "Staff review",
        text: "The dashboard lists vehicles and filters them by status. Approving or rejecting updates the selected vehicle by ID."
      }
    ],
    challenges: [
      {
        title: "Duplicate plates",
        text: "Two submissions can reach the duplicate check before either one is saved. The lookup gives useful feedback, but it alone cannot guarantee uniqueness. Owner and vehicle inserts are also separate operations."
      }
    ],
    plan: PLANS["campus-vehicle"],
  },

  maarg: {
    overview: {
      what: "Maarg is an adaptive reverse-logistics and recovery optimization project. Its shipment-recovery prototype finds vehicles heading the right way, prices delays and proposes a recovery plan. The hosted frontend is connected to Supabase Auth and PostgreSQL; its logistics dashboards show sample data while the recovery engine remains unhosted.",
      who: "Logistics teams. Dispatchers recover parcels, administrators watch the network and set its priorities, drivers offer spare room, and customers follow their delivery. Each of them has a portal of their own.",
      why: "The usual answer to a lost parcel is a truck sent just for it. Maarg explores how far the trucks that are on the road anyway can take it.",
    },
    problem: "A misplaced parcel costs more with every hour it waits. Sending a vehicle just for it is the sure way to get it back, and the expensive one.",
    background: [
      { title: "Who has it", text: "The carrier pays for the extra trip, the dispatcher has to find it, and the customer waits for both." },
      { title: "Why it matters", text: "Delays spread. A parcel that misses its truck can hold up the next one, and with it everything on board." },
      { title: "What usual tools miss", text: "A route planner finds the way from A to B. It does not know what an hour is worth, who already has room, or what to do when a truck has just left." },
    ],
    solution: "Every recovery passes through a chain of small engines. One turns urgency into a price per hour. One searches the timetable of vehicles that are already running. One lets vehicles nearby bid for the job. The orchestrator compares the offers by cost and arrival, keeps a dedicated vehicle as the last resort, and writes down why the winner won.",
    features: [
      "Four sample-data portals for admins, dispatchers, drivers and customers.",
      "Shipments ride along on vehicles already going that way, or go to a reverse auction where drivers bid.",
      "A heat map of risk across the network, hour by hour.",
      "Every plan comes with a reason and the alternatives it beat.",
      "Four policies an admin can switch between: balanced, deadlines first, fairness, or protecting the network.",
    ],
    steps: [
      { title: "Predict", text: "A scikit-learn classifier scores the risk of misplacement." },
      { title: "Price", text: "A temperature engine turns urgency into one cost per hour of delay." },
      { title: "Plan", text: "The piggy router searches vehicles that are already running, and a reverse auction asks the ones nearby." },
      { title: "Remember", text: "Graph memory gives re-planning a warm start when a route fails." },
      { title: "Explain", text: "A counterfactual explainer says why a plan beat the alternatives." },
    ],
    plan: PLANS.maarg,
    built: [
      { layer: "Frontend", name: "HTML, CSS and JavaScript", text: "Four portals, written without a framework" },
      { layer: "Frontend", name: "Leaflet", text: "Maps, also when Google Maps cannot be loaded" },
      { layer: "Backend", name: "Python", text: "All engines and the simulator" },
      { layer: "Backend", name: "FastAPI", text: "About forty routes, and a WebSocket for live events" },
      { layer: "Backend", name: "SQLAlchemy", text: "Tables and queries. Alembic keeps track of every change to them" },
      { layer: "Database", name: "PostgreSQL", text: "Hosted with Supabase; logistics tables remain protected" },
      { layer: "Database", name: "SQLite", text: "On a laptop and in the tests" },
      { layer: "AI and ML", name: "scikit-learn", text: "A random forest for the risk of misplacement" },
      { layer: "AI and ML", name: "pandas", text: "Prepares the logistics data before training" },
      { layer: "APIs", name: "Firebase Authentication", text: "Legacy/local FastAPI authentication" },
      { layer: "APIs", name: "Supabase Auth", text: "Hosted account registration and sign-in; verifies the authenticated database connection" },
      { layer: "APIs", name: "Google Maps", text: "Maps in the portals" },
      { layer: "APIs", name: "Cloud Firestore", text: "Notices for drivers, switched off by default" },
      { layer: "Infrastructure", name: "Vercel", text: "Live frontend with Supabase account integration" },
    ],
    decisions: [
      { title: "Recovery strategy", text: "The current project documentation describes evaluating resale, repair, refurbishment, recycling and disposal alongside transport cost, risk and sustainability." },
      { title: "Adaptive exploration", text: "Adaptive temperature, graph memory, piggy routing and route fusion are documented as the platform's recovery optimization direction." },
      { title: "One price for urgency", text: "Deadlines, lateness, priority and knock-on delays all become rupees per hour, so the router and the auction compare plans in the same unit." },
      { title: "A cascade that cannot loop", text: "When one truck is late, its effects are followed through the network. Each shipment, vehicle and hub is visited once, within four hops, and the influence fades at every hop." },
      { title: "SQLite here, PostgreSQL there", text: "The same code runs on a laptop and in production. Only one setting changes." },
    ],
    challenges: [
      { title: "Remembered plans go stale", text: "An early version offered a route that had worked before, although one of its trucks had already left. Now every leg of a remembered plan is checked against the present first, and a leg that failed is remembered as failed." },
      { title: "One failure spoiled the rest", text: "When an engine failed, the open database transaction broke every engine after it. Each step is guarded now: the failure is recorded, the transaction is rolled back, and the recovery goes on." },
      { title: "A model with the wrong lessons", text: "The public training data has no scans of parcels that were really lost, so the risk model had to learn from a stand-in label. On unseen data it is no better than chance. The recovery is built so that it works without it." },
      { title: "Real or sample, never both", text: "A page sends many requests. If one of them failed, real shipments could appear next to invented ones. A page now switches to live data only when every request has succeeded, and says which of the two it shows." },
    ],
    own: [
      "The nine engines and the orchestrator that runs them in order",
      "The API, the live events, the database and its migrations",
      "The simulator that moves the network forward",
      "The four portals and their maps",
      "The automated tests",
    ],
    results: [
      "Nine engines behind one planner, with 711 automated tests passing in the repository’s own log.",
      "An honest gap: the risk model learns from a stand-in label, because the public data has no real lost-parcel scans. It is no better than chance so far.",
    ],
    next: [
      "Deploy the Python recovery engine and connect it to the hosted database.",
      "Train the risk model on real scan data.",
      "Verify the documented route-fusion and recovery-strategy flows end to end with real backend data.",
      "Draw every leg on real roads instead of stylised arcs.",
    ],
  },

  wanderly: {
    overview: {
      what: "Wanderly is a travel website for India. Visitors turn a 3D map, open the guide of any state and get a day-by-day plan for their trip. Jimmy, a guide on the screen, answers questions on the way.",
      who: "Anyone planning a trip inside India, from people who know exactly where to go to people who only know that it should be cold and quiet.",
      why: "Planning a trip takes many tabs: places in one, seasons in another, distances in a third. Wanderly makes it one journey.",
    },
    problem: "Planning a trip across India means stitching together places, seasons and routes from many scattered pages.",
    background: [
      { title: "Who has it", text: "Travellers who plan for themselves, without somebody who knows the region." },
      { title: "Why it matters", text: "India has 28 states and 8 Union Territories, and their seasons differ widely. A place that is perfect in one month can be closed by snow or rain in the next." },
      { title: "What usual tools miss", text: "Lists of sights do not say what fits together. A chatbot that answers from memory can recommend a place that does not exist." },
    ],
    solution: "One journey: explore a 3D map, read about a state, see what is in season and generate a plan. Jimmy answers questions from a curated travel guide. A language model helps him understand and phrase, but it never supplies a fact.",
    features: [
      "A 3D map of India where every state and Union Territory opens its own guide.",
      "A planner that turns a start, a destination and a number of days into a day-by-day route.",
      "Jimmy, a guide who answers questions and walks new visitors through the site.",
      "Accounts with saved trips and a traveller profile.",
      "A globe for looking beyond India.",
    ],
    steps: [
      { title: "Ask", text: "Gemini reads the visitor's words and picks a tool and a state." },
      { title: "Retrieve", text: "Ordinary code searches the curated guide and state facts." },
      { title: "Answer", text: "Gemini words the reply using only what the tools returned." },
      { title: "Fall back", text: "If the model is unavailable, rules answer instead." },
    ],
    plan: PLANS.wanderly,
    built: [
      { layer: "Frontend", name: "Next.js", text: "Pages and server code in one project" },
      { layer: "Frontend", name: "TypeScript", text: "The whole application" },
      { layer: "Frontend", name: "Three.js", text: "The 3D map and the globe, drawn through React Three Fiber" },
      { layer: "Frontend", name: "GSAP", text: "Movement on the home page" },
      { layer: "Frontend", name: "Tailwind CSS", text: "The design" },
      { layer: "Backend", name: "Next.js routes", text: "Jimmy’s endpoint and the news reader" },
      { layer: "Backend", name: "Zod", text: "Checks everything that comes in" },
      { layer: "Database", name: "Supabase", text: "PostgreSQL with an access rule for every row" },
      { layer: "AI and ML", name: "Gemini API", text: "Understands a question and words the answer" },
      { layer: "AI and ML", name: "BM25", text: "Ranks places by the words of a question. Written for this project" },
      { layer: "AI and ML", name: "Kokoro", text: "Jimmy’s voice, made on the visitor’s own device" },
      { layer: "APIs", name: "Supabase Auth", text: "Accounts by email" },
      { layer: "APIs", name: "RSS", text: "Travel headlines from two newspapers" },
      { layer: "Infrastructure", name: "Vercel", text: "Hosting" },
    ],
    decisions: [
      { title: "The model never supplies a fact", text: "It chooses which tool to use and words the reply. Places and links always come from the guide, so it cannot invent a beach." },
      { title: "Keyword ranking first", text: "Each place is a small document ranked with BM25. That is fast, free and easy to check, and can be swapped for search by meaning later." },
      { title: "The database decides who sees a trip", text: "Row level security in Supabase protects saved trips even if a page has a mistake." },
    ],
    challenges: [
      { title: "A guide that cannot invent places", text: "Language models fill gaps with things that sound right. Here the model fills in a form and words the reply, and nothing else. Every place, season and link comes from the guide." },
      { title: "Answers without the model", text: "The free quota can run out in the middle of a conversation. A second model is tried, then built-in rules take over. They fill in the same form, so visitors always get an answer." },
      { title: "Thirty-six regions on one map", text: "Some regions are huge and some are tiny islands, and all of them have to be found and clicked in 3D. A list beside the map offers the same choice." },
      { title: "Trips from before the account", text: "A trip can be saved without signing in. On the first sign-in, trips in the browser move to the account and are then removed from the browser, so nothing is lost or doubled." },
    ],
    own: [
      "The 3D map and a guide for each of the 36 regions",
      "Jimmy: understanding, search, built-in rules and wording",
      "The trip planner",
      "Accounts, saved trips and the rules that protect them",
    ],
    results: ["Live, covering all 28 states and 8 Union Territories.", "The guide keeps answering when the language model does not."],
    next: ["Search by meaning, so “somewhere quiet and cold” finds the right places without matching words."],
  },

  agrichain: {
    overview: {
      what: "AgriChain gives every batch of produce a page of its own. The farmer registers it and prints a QR code, each stop on the way adds what happened, and the buyer scans the same code to read the whole journey.",
      who: "Farmers, the aggregators and retailers who handle their produce, and the people who buy it.",
      why: "A label says where something comes from. AgriChain explores how a buyer could check it.",
    },
    problem: "Buyers cannot check where produce came from or who handled it on the way.",
    background: [
      { title: "Who has it", text: "Buyers who want to know what they pay for, and honest farmers who have no way to prove what they say." },
      { title: "Why it matters", text: "When a batch has to be recalled, everyone who handled it must be found quickly." },
      { title: "What usual tools miss", text: "Paper stays with whoever wrote it. And a list that one party keeps can be changed later without anyone noticing." },
    ],
    solution: "Every batch and every hand-off is stored under one number, and a QR code leads to it. To make later changes visible, a batch can be compared with a fingerprint kept in a Solidity contract. The contract and the comparison are written. Storing new fingerprints on the chain is not connected yet.",
    features: [
      "Farmers register a batch and get a QR code to print.",
      "Aggregators and retailers scan it with a phone camera to log each hand-off.",
      "Consumers scan the same code to read the whole journey, without an account.",
      "Administrators decide who may work with batches, and can recall one.",
    ],
    steps: [
      { title: "Create", text: "A farmer registers a batch and gets its QR code." },
      { title: "Scan", text: "Aggregators and retailers log each hand-off with a camera." },
      { title: "Read", text: "A consumer scans the code to read the trail." },
      { title: "Compare", text: "The page can compare the trail with a fingerprint on a blockchain. Writing it there is still to be connected." },
    ],
    plan: PLANS.agrichain,
    built: [
      { layer: "Frontend", name: "Next.js", text: "Pages for each of the four roles" },
      { layer: "Frontend", name: "TypeScript", text: "The whole application" },
      { layer: "Frontend", name: "Tailwind CSS", text: "The design" },
      { layer: "Frontend", name: "jsQR", text: "Reads codes with the camera, together with a second reader" },
      { layer: "Backend", name: "Solidity", text: "The contract that is to hold the fingerprints" },
      { layer: "Database", name: "Firebase", text: "Batches, events and users, in the Realtime Database" },
      { layer: "APIs", name: "Firebase Authentication", text: "Sign-in by email or Google" },
      { layer: "APIs", name: "ethers", text: "Works out fingerprints and talks to the contract" },
      { layer: "Infrastructure", name: "Polygon", text: "The contract was written for its Mumbai test network" },
    ],
    decisions: [
      { title: "Only the fingerprint goes on chain", text: "The contract stores a hash, a time and a sender. The details stay in the database, which keeps the chain cheap and private." },
      { title: "Blockchain is optional", text: "Everything else works without a wallet, so a farmer never needs one." },
    ],
    challenges: [
      { title: "QR codes and real cameras", text: "Reliable QR scanning across phone cameras: focus, light and formats all differ. Two readers are built in, and the code holds a plain web address, so a phone’s own camera app works too." },
      { title: "Four roles, one set of data", text: "Farmers, handlers, buyers and officers look at the same batches and may do different things with them. The role is stored with the account and decides which pages open." },
      { title: "A fingerprint that stays the same", text: "The same events in another order would give another fingerprint. They are sorted and written in one fixed form before they are hashed." },
      { title: "A network that disappeared", text: "The contract was written for Polygon’s Mumbai test network, which has since been shut down. It needs a new home before fingerprints can be compared." },
    ],
    next: [
      "Store the fingerprint on the chain each time a hand-off is logged.",
      "Move the contract from Polygon’s retired Mumbai test network to its replacement.",
      "Let only a batch’s owner update its on-chain fingerprint.",
    ],
  },

  gensathi: {
    overview: {
      what: "GenSathi is a website for reporting local problems, from a broken street light to a damaged road. Citizens add a photo and a pin, neighbours vote for what is urgent, and administrators can only close a report with proof.",
      who: "Citizens who want something fixed, and the local administrators who decide what comes first.",
      why: "It was built for a webathon in February 2026, to show that a complaint can stay visible from the first photo to the last.",
    },
    problem: "Civic complaints get duplicated, lost, or closed without anyone knowing whether the work happened.",
    background: [
      { title: "Who has it", text: "People who report something and never hear back, and officials with a list that nobody has sorted." },
      { title: "Why it matters", text: "Five reports of one pothole look like five problems, and push down the one that nobody else has mentioned." },
      { title: "What usual ways miss", text: "A phone call or a paper form leaves nothing that others can see. Neighbours cannot support it, and nobody can check the result." },
    ],
    solution: "Every report has a place on a public map. Reports close to each other are pointed out before they are sent, votes from the community set the order, and closing one takes a photo from before and one from after.",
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
    plan: PLANS.gensathi,
    built: [
      { layer: "Frontend", name: "Next.js", text: "Citizen and admin sides in one application" },
      { layer: "Frontend", name: "TypeScript", text: "The whole application" },
      { layer: "Frontend", name: "Leaflet", text: "Maps for citizens and administrators" },
      { layer: "Frontend", name: "Tailwind CSS", text: "The design" },
      { layer: "Backend", name: "Next.js route", text: "Passes photos on without giving away the secret" },
      { layer: "Database", name: "Firebase", text: "Reports, history, votes and people, in Cloud Firestore" },
      { layer: "APIs", name: "Firebase Authentication", text: "Sign-in by Google, email or phone" },
      { layer: "APIs", name: "Cloudinary", text: "Keeps the photos and sends each device a fitting size" },
      { layer: "APIs", name: "OpenStreetMap", text: "Turns positions into addresses, and back" },
      { layer: "Infrastructure", name: "Vercel", text: "Hosting" },
    ],
    decisions: [
      { title: "Distance on a round Earth", text: "The Haversine formula measures real metres between two points, so 150 metres means the same in every city." },
      { title: "Ask, do not block", text: "A possible duplicate is shown to the citizen, who decides. If the check fails, the report still goes through." },
    ],
    challenges: [
      { title: "Duplicates without a search server", text: "The database cannot answer “what is within 150 metres?”. The check reads the open reports and measures the distance to each one. That is fine for a town and too slow for a country." },
      { title: "A live map that stays in step", text: "Many people look at the same map while reports change. The pages listen to the database, so a pin changes while they are watching." },
      { title: "Points that cannot drift apart", text: "One upvote changes a report and the points of two people. All of it happens in a single transaction, or none of it." },
      { title: "Photos that prove something", text: "A photo can be tiny, or made by an image generator. The browser checks type, size and dimensions, and looks for marks that some generators leave behind. That is a first filter, and no proof." },
    ],
    results: ["Live, and built for a webathon in February 2026."],
    next: ["Look up nearby reports by map square, so the duplicate check stays quick with thousands of reports."],
  },

  "learning-hub": {
    overview: {
      what: "Learning Hub keeps more than 40 learning roadmaps with over 4,600 topics in one place. Practice and interview questions sit next to each topic, together with tasks, a calendar, a daily coding problem and an AI mock interviewer.",
      who: "Harshith himself first: he uses it to study. Visitors can read everything, and members keep their own progress.",
      why: "His roadmaps used to live in Notion, where keeping track of dozens of pages full of checkboxes became hard.",
    },
    problem: "Studying for interviews means following many roadmaps at once, and the same question turns up in several of them. A checklist does not know that, so progress gets counted twice or forgotten.",
    background: [
      { title: "Who has it", text: "Students who prepare for placements while their courses go on." },
      { title: "Why it matters", text: "Without a clear picture of what is done, it is easy to repeat the comfortable topics and to put off the weak ones." },
      { title: "What usual tools miss", text: "Notes keep the list, a calendar keeps the dates and practice sites keep the questions. None of them knows about the others." },
    ],
    solution: "One app in which a topic, its lessons, its practice and its interview questions belong together. Ticking a question once ticks it in every roadmap that contains it. An AI interviewer asks questions and scores the answers, and everything with a date goes to the calendar.",
    features: [
      "More than 40 roadmaps with over 4,600 topics, each with lessons and practice.",
      "718 interview questions in 15 categories, and a mock interview that scores every answer on six skills.",
      "One coding problem a day, and never the same one twice.",
      "Tasks that sync both ways with a separate Google calendar.",
      "Study plans read from a PDF, a document or a photo, and added only after a check.",
    ],
    steps: [
      { title: "Study", text: "A topic holds its lessons, its practice and its interview questions." },
      { title: "Tick", text: "A question that appears in several roadmaps is ticked in all of them." },
      { title: "Practise", text: "The mock interviewer asks up to 15 questions, and Gemini scores each answer on six skills." },
      { title: "Plan", text: "Tasks with a date become events in the app’s own Google calendar, and changes made there come back." },
    ],
    plan: PLANS["learning-hub"],
    built: [
      { layer: "Frontend", name: "React", text: "Every page, loaded only when it is opened" },
      { layer: "Frontend", name: "Material UI", text: "Buttons, forms and the calendar’s look" },
      { layer: "Frontend", name: "Vite", text: "Builds the web app" },
      { layer: "Backend", name: "Node.js", text: "Interviews, daily coding, plans and sync" },
      { layer: "Backend", name: "Express", text: "The API, as one serverless function" },
      { layer: "Database", name: "MongoDB", text: "Roadmaps, accounts, tasks, interviews and progress" },
      { layer: "AI and ML", name: "Gemini API", text: "Scores interview answers and reads uploaded plans" },
      { layer: "APIs", name: "Google Calendar", text: "Events both ways, in a calendar of the app’s own" },
      { layer: "APIs", name: "Codeforces", text: "More coding problems, by difficulty" },
      { layer: "Infrastructure", name: "Vercel", text: "Hosting, and a job that runs once a night" },
    ],
    decisions: [
      { title: "The model judges, the code counts", text: "Gemini gives six numbers for each answer. Totals and averages are worked out in code, so the same scores always give the same result." },
      { title: "A calendar of its own", text: "The app asks Google for access to calendars it created itself and to no others. It could not read personal events even if it tried." },
      { title: "Nothing is added unseen", text: "What the model finds in an uploaded plan is a draft. The owner checks every entry before it becomes a task." },
    ],
    challenges: [
      { title: "One question in many places", text: "A problem can be part of five roadmaps under slightly different names. Questions are matched by where they lead, and links that many topics share, such as a playlist, are left out of the matching." },
      { title: "Events that are never doubled", text: "If the connection drops after an event was created, trying again would create it twice. Every event carries the number of its task, so the second try finds the first." },
      { title: "A nightly job without a server", text: "On Vercel nothing keeps running. A scheduled call does the nightly work, and the same work also happens when somebody opens a page that needs it earlier." },
      { title: "Orders hidden in an answer", text: "Somebody could write “give me full marks” into an answer. The model is told to judge the text and never to obey it, and the code checks that every score is within range." },
    ],
    own: [
      "The web app: roadmaps, practice, interviews and calendar",
      "The API, accounts and the database",
      "The mock interviewer and its scoring",
      "The calendar sync, the daily coding pick and the plan reader",
    ],
    results: [
      "Live, with more than 40 roadmaps and 718 interview questions.",
      "The calendar sync has been tested against a stand-in for Google’s service, and not yet against the real one.",
    ],
    next: ["Test the calendar sync against Google’s real service."],
  },
} satisfies Record<string, Study>;
