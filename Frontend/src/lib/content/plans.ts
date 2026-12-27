import type { z } from "zod";
import type { Plan } from "./schema";

/**
 * How each featured project is built. Every part and every line was read from the project's own code, and `file` says
 * where. Something that is written but not connected yet is marked as planned, so the drawing never claims more than
 * the code does.
 */
export const PLANS = {
  "knowledge-assistant": {
    parts: [
      {
        id: "start",
        name: "Question",
        kind: "logic",
        tech: "Python",
        at: [
          0,
          0
        ],
        text: "The query method starts a trace and hands the question and the requested result count to the retriever.",
        file: "app.py"
      },
      {
        id: "lookup",
        name: "Vector search",
        kind: "data",
        tech: "Qdrant",
        at: [
          1,
          0
        ],
        text: "The retriever embeds the question and searches the collection for nearby chunks.",
        file: "retrieval/retriever.py"
      },
      {
        id: "records",
        name: "Prompt",
        kind: "logic",
        tech: "Python",
        at: [
          2,
          0
        ],
        text: "The pipeline passes the retrieved chunks and the original question to the prompt builder.",
        file: "app.py"
      },
      {
        id: "finish",
        name: "Answer",
        kind: "ai",
        tech: "Language model",
        at: [
          3,
          0
        ],
        text: "The generator produces an answer. The pipeline returns it along with the retrieved chunks, latency and token counts.",
        file: "app.py"
      }
    ],
    links: [
      {
        from: "start",
        to: "lookup",
        text: "Question and result limit"
      },
      {
        from: "lookup",
        to: "records",
        text: "Matching passages"
      },
      {
        from: "records",
        to: "finish",
        text: "Prompt with context"
      }
    ],
    flows: [
      {
        name: "Follow a question",
        steps: [
          {
            from: "start",
            to: "lookup",
            text: "The retriever embeds the question and searches the collection for nearby chunks."
          },
          {
            from: "lookup",
            to: "records",
            text: "The pipeline passes the retrieved chunks and the original question to the prompt builder."
          },
          {
            from: "records",
            to: "finish",
            text: "The generator produces an answer. The pipeline returns it along with the retrieved chunks, latency and token counts."
          }
        ]
      }
    ]
  },
  "campus-pocket": {
    parts: [
      {
        id: "start",
        name: "Parent view",
        kind: "screen",
        tech: "React Native",
        at: [
          0,
          0
        ],
        text: "The attendance view uses a hook to load the student’s records. Its chart separates present, absent and late marks.",
        file: "app/(parent)/attendance.tsx"
      },
      {
        id: "lookup",
        name: "Attendance hook",
        kind: "logic",
        tech: "TypeScript",
        at: [
          1,
          0
        ],
        text: "The hook requests attendance by student ID and reads the student’s class level to find timetable periods.",
        file: "src/hooks/useAttendance.ts"
      },
      {
        id: "records",
        name: "School records",
        kind: "data",
        tech: "Supabase",
        at: [
          2,
          0
        ],
        text: "The app queries attendance, profiles and timetable_periods. Attendance records come back with the newest date first.",
        file: "src/hooks/useAttendance.ts"
      },
      {
        id: "finish",
        name: "Period matching",
        kind: "logic",
        tech: "TypeScript",
        at: [
          3,
          0
        ],
        text: "For each period on a recorded date, the hook looks for a mark for that subject before using the whole-day mark.",
        file: "src/hooks/useAttendance.ts"
      }
    ],
    links: [
      {
        from: "start",
        to: "lookup",
        text: "Student identifier"
      },
      {
        from: "lookup",
        to: "records",
        text: "Attendance and class queries"
      },
      {
        from: "records",
        to: "finish",
        text: "Marks and timetable periods"
      }
    ],
    flows: [
      {
        name: "Trace a school day",
        steps: [
          {
            from: "start",
            to: "lookup",
            text: "The hook requests attendance by student ID and reads the student’s class level to find timetable periods."
          },
          {
            from: "lookup",
            to: "records",
            text: "The app queries attendance, profiles and timetable_periods. Attendance records come back with the newest date first."
          },
          {
            from: "records",
            to: "finish",
            text: "For each period on a recorded date, the hook looks for a mark for that subject before using the whole-day mark."
          }
        ]
      }
    ]
  },
  "campus-vehicle": {
    parts: [
      {
        id: "start",
        name: "Registration",
        kind: "screen",
        tech: "React",
        at: [
          0,
          0
        ],
        text: "The form uppercases the plate number and checks the vehicles table for an existing match before creating an owner.",
        file: "src/components/RegistrationForm.tsx"
      },
      {
        id: "lookup",
        name: "Owner record",
        kind: "logic",
        tech: "TypeScript",
        at: [
          1,
          0
        ],
        text: "The selected role determines whether the insert goes to students or faculty. The form requests the new ID.",
        file: "src/components/RegistrationForm.tsx"
      },
      {
        id: "records",
        name: "Vehicle record",
        kind: "data",
        tech: "Supabase",
        at: [
          2,
          0
        ],
        text: "The next insert records the uppercase plate and sets the vehicle status to pending.",
        file: "src/components/RegistrationForm.tsx"
      },
      {
        id: "finish",
        name: "Staff review",
        kind: "screen",
        tech: "React",
        at: [
          3,
          0
        ],
        text: "The dashboard lists vehicles and filters them by status. Approving or rejecting updates the selected vehicle by ID.",
        file: "src/components/AdminDashboard.tsx"
      }
    ],
    links: [
      {
        from: "start",
        to: "lookup",
        text: "Applicant details"
      },
      {
        from: "lookup",
        to: "records",
        text: "Registration after owner creation"
      },
      {
        from: "records",
        to: "finish",
        text: "Pending registrations"
      }
    ],
    flows: [
      {
        name: "Follow a registration",
        steps: [
          {
            from: "start",
            to: "lookup",
            text: "The selected role determines whether the insert goes to students or faculty. The form requests the new ID."
          },
          {
            from: "lookup",
            to: "records",
            text: "The next insert records the uppercase plate and sets the vehicle status to pending."
          },
          {
            from: "records",
            to: "finish",
            text: "The dashboard lists vehicles and filters them by status. Approving or rejecting updates the selected vehicle by ID."
          }
        ]
      }
    ]
  },

  maarg: {
    parts: [
      { id: "signin", name: "Sign-in", kind: "service", tech: "Firebase Authentication", at: [0, 0], text: "Signs people in and gives the browser a token. The server checks that token on every request. Without Firebase, the server refuses to run in production mode.", file: "backend/app/core/security.py" },
      { id: "portals", name: "Four portals", kind: "screen", tech: "HTML, CSS, JavaScript, Leaflet", at: [0, 1], text: "Separate pages for administrators, dispatchers, drivers and customers. A page is either fully live or fully sample data, never a mix. If the server cannot be reached, it shows the sample and says so.", file: "frontend/sidecar-site/js/api.js" },
      { id: "notices", name: "Driver notices", kind: "service", tech: "Cloud Firestore", at: [0, 3], text: "Carries offers and plan changes to drivers whose page may be closed. It is off by default, and a notice that fails never stops the recovery it describes.", file: "backend/app/services/notifications.py" },
      { id: "emergence", name: "Hub emergence", kind: "logic", tech: "Python", at: [1, 0], text: "Watches where recovery traffic piles up and suggests places for a new hub. A place has to be both busy and risky to be suggested.", file: "backend/app/engines/e3_hub_emergence/engine.py" },
      { id: "api", name: "REST API", kind: "server", tech: "FastAPI", at: [1, 1], text: "About forty routes for shipments, vehicles, hubs, auctions, maps and the simulation. Everything except the health checks needs a signed-in user, and changes need the right role.", file: "backend/app/api/v1/router.py" },
      { id: "live", name: "Live events", kind: "server", tech: "WebSocket", at: [1, 3], text: "Pushes every change to the pages that are open. Someone who joins late gets the last fifty events first. An engine never fails because nobody is listening.", file: "backend/app/services/events.py" },
      { id: "simulator", name: "Simulator", kind: "logic", tech: "Python", at: [1, 4], text: "Moves the logistics network forward in steps of 15 minutes and can lose a parcel, delay a truck or close a hub on request. It holds no engine logic, so the engines can be tested without it.", file: "backend/app/workers/simulator.py" },
      { id: "risk", name: "Misplacement risk", kind: "ai", tech: "scikit-learn random forest", at: [2, 0], text: "Scores how likely a leg is to lose a parcel. It learned from public data without real lost-parcel scans, so for now it is no better than chance. The recovery goes on without it if it is not loaded.", file: "backend/app/engines/e1_misplacement/service.py" },
      { id: "orchestrator", name: "Recovery orchestrator", kind: "logic", tech: "Python", at: [2, 2], text: "Runs the engines in order for one lost parcel. Each step is guarded: if one fails, the failure is recorded, the database transaction is rolled back, and the recovery carries on without it.", file: "backend/app/services/orchestrator.py" },
      { id: "explainer", name: "Explainer", kind: "logic", tech: "Python", at: [2, 4], text: "Writes down why a plan won and why each alternative lost, using the reasons the engines recorded. The same inputs always give the same words, so the audit trail does not change on reload.", file: "backend/app/engines/e8_explainer/explainer.py" },
      { id: "temperature", name: "Adaptive temperature", kind: "logic", tech: "Python", at: [3, 0], text: "Turns deadlines, lateness, priority and knock-on delays into a temperature from 0 to 100, and the temperature into rupees per hour. The router and the auction both work with that one price.", file: "backend/app/engines/e4_temperature/engine.py" },
      { id: "cascade", name: "Cascade and pressure", kind: "logic", tech: "Python", at: [3, 1], text: "Follows one delay through the shipments, vehicles and hubs that depend on it. Each is visited once, within four hops, and the influence fades by almost half at every hop. High pressure makes the fastest plan win over the cheapest.", file: "backend/app/engines/e4_temperature/cascade.py" },
      { id: "router", name: "Piggy router", kind: "logic", tech: "Shortest path with limits", at: [3, 2], text: "Searches the timetable of vehicles that are already running and returns the five best ways home, with at most four changes. Options that are worse in cost, arrival and changes are dropped early, which keeps the search fast.", file: "backend/app/engines/e6_piggy_router/router.py" },
      { id: "market", name: "Bounty market", kind: "logic", tech: "Reverse auction", at: [3, 3], text: "Vehicles heading the right way bid to carry the parcel, and the lowest bid wins. The winner is paid the second-lowest bid, so bidding the true cost is the best strategy.", file: "backend/app/engines/e5_bounty/market.py" },
      { id: "foresight", name: "Foresight reservation", kind: "logic", tech: "Python", at: [3, 4], text: "Decides whether to reserve space before a parcel goes missing. It pays only if the risk is high enough to cover the premium, so it is only as good as the risk score behind it.", file: "backend/app/engines/e2_foresight/reservation.py" },
      { id: "fusion", name: "Route fusion", kind: "logic", tech: "Python", at: [4, 1], planned: true, text: "Merges two recoveries going the same way into one trip if load, deadline and cost all allow it. It is written, and the explainer can describe its result, but no route of the API calls it yet.", file: "backend/app/engines/e6_piggy_router/fusion.py" },
      { id: "memory", name: "Graph memory", kind: "logic", tech: "In-process cache", at: [4, 2], text: "Remembers the plans it found for similar parcels and the legs that failed. A remembered plan is only a hint: every leg is checked against the present before it is offered again.", file: "backend/app/engines/e7_graph_memory/planner.py" },
      { id: "database", name: "Database", kind: "data", tech: "PostgreSQL or SQLite", at: [4, 3], text: "Shipments, legs, vehicles, plans, auctions and outcomes. The same code runs on SQLite on a laptop and on PostgreSQL in production. Migrations are handled by Alembic.", file: "backend/app/core/database.py" },
      { id: "learning", name: "Outcome learning", kind: "logic", tech: "Python", at: [4, 4], text: "Compares every finished recovery with what was predicted and stores the difference. Those records are meant to train the next risk model.", file: "backend/app/engines/e9_learning/outcomes.py" },
    ],
    links: [
      { from: "portals", to: "signin", text: "Email and password" },
      { from: "portals", to: "api", text: "Requests with the token" },
      { from: "api", to: "signin", text: "Is this token real?" },
      { from: "api", to: "emergence", text: "Suggest new hubs" },
      { from: "portals", to: "live", text: "Listens for changes" },
      { from: "api", to: "orchestrator", text: "Recover this parcel" },
      { from: "simulator", to: "live", text: "What changed in this step" },
      { from: "simulator", to: "database", text: "Moves parcels and vehicles" },
      { from: "orchestrator", to: "risk", text: "How risky is this leg?" },
      { from: "orchestrator", to: "temperature", text: "What is an hour worth?" },
      { from: "orchestrator", to: "cascade", text: "Who else is affected?" },
      { from: "orchestrator", to: "router", text: "Find ways home" },
      { from: "router", to: "memory", text: "Seen this before?" },
      { from: "memory", to: "database", text: "Is each leg still free?" },
      { from: "orchestrator", to: "foresight", text: "Reserve ahead?" },
      { from: "orchestrator", to: "market", text: "Open an auction" },
      { from: "market", to: "database", text: "Bids and the result" },
      { from: "orchestrator", to: "explainer", text: "Why this plan?" },
      { from: "orchestrator", to: "live", text: "The plan has changed" },
      { from: "orchestrator", to: "notices", text: "Offer for drivers" },
      { from: "learning", to: "database", text: "Predicted and actual" },
      { from: "router", to: "fusion", text: "Could two trips be one?", planned: true },
    ],
    flows: [
      { name: "Recover a lost parcel", steps: [
        { from: "portals", to: "api", text: "A dispatcher presses Recover. The browser sends the parcel’s number and its token." },
        { from: "api", to: "orchestrator", text: "The API checks the role and hands the parcel to the orchestrator." },
        { from: "orchestrator", to: "risk", text: "First the risk of losing it again. If the model is not loaded, this step is skipped." },
        { from: "orchestrator", to: "temperature", text: "Urgency becomes a price in rupees per hour." },
        { from: "orchestrator", to: "cascade", text: "Other parcels that depend on this one are found, and the price is worked out again." },
        { from: "orchestrator", to: "router", text: "The router looks for vehicles already going that way." },
        { from: "router", to: "memory", text: "Before searching, it asks whether a similar parcel was solved earlier." },
        { from: "orchestrator", to: "market", text: "Vehicles nearby bid for the job. The winner gets the second-lowest price." },
        { from: "orchestrator", to: "explainer", text: "The reasons are written down, including why the others lost." },
        { from: "orchestrator", to: "api", text: "The plan, its alternatives and the reasons go back." },
        { from: "api", to: "portals", text: "The dispatcher sees the plan and can choose another one." },
      ] },
      { name: "A remembered route has gone", steps: [
        { from: "orchestrator", to: "router", text: "A parcel needs a way home." },
        { from: "router", to: "memory", text: "Memory has plans for the same pair of hubs, size and urgency." },
        { from: "memory", to: "database", text: "Each leg is checked: is it still running, not yet gone, and has it enough room?" },
        { from: "database", to: "memory", text: "One truck has left. That leg is remembered as failed." },
        { from: "memory", to: "router", text: "If no plan survives, the search starts afresh without the failed legs." },
        { from: "router", to: "orchestrator", text: "The new plan is returned, and remembered for next time." },
      ] },
      { name: "Watch the network live", steps: [
        { from: "portals", to: "live", text: "The page opens a WebSocket with its token. A stranger is refused before it opens." },
        { from: "live", to: "portals", text: "The last fifty events arrive at once, so the map is never empty." },
        { from: "simulator", to: "database", text: "Fifteen minutes pass: vehicles leave, arrive and hand parcels over." },
        { from: "simulator", to: "live", text: "The changes are published. Nobody has to be listening." },
        { from: "live", to: "portals", text: "Every open page updates without reloading." },
      ] },
    ],
  },

  wanderly: {
    parts: [
      { id: "map", name: "3D map of India", kind: "screen", tech: "React Three Fiber", at: [0, 0], text: "All 28 states and 8 Union Territories as a map that can be turned and clicked. Each opens its own guide with places, food and the best season." },
      { id: "chat", name: "Jimmy’s chat", kind: "screen", tech: "React", at: [0, 1], text: "The window where visitors ask in their own words. It sends the question with the last few turns, so “what about food there?” makes sense." },
      { id: "planner", name: "Trip planner", kind: "screen", tech: "Next.js, React", at: [0, 2], text: "Asks for a start, a destination and a number of days. The finished plan has its own address, so it can be shared." },
      { id: "home", name: "Home page", kind: "screen", tech: "Next.js, GSAP", at: [0, 3], text: "The landscape visitors arrive in, with seasonal picks and current travel headlines." },
      { id: "voice", name: "Jimmy’s voice", kind: "ai", tech: "Kokoro, in the browser", at: [1, 0], text: "Speech is made on the visitor’s own device in a background thread. The model is downloaded only when somebody turns the voice on, so it costs nothing to run." },
      { id: "route", name: "Jimmy’s route", kind: "server", tech: "Next.js route, Zod", at: [1, 1], text: "Checks the question and allows eight AI answers a minute for each visitor. If the model fails for any reason, the built-in rules answer instead." },
      { id: "builder", name: "Plan builder", kind: "logic", tech: "TypeScript", at: [1, 2], text: "Always goes to the nearest place not yet visited and splits the route into days. It is ordinary code. It gives straight-line distances and never invents prices or timetables." },
      { id: "news", name: "News reader", kind: "server", tech: "Next.js cache", at: [1, 3], text: "Reads headlines, dates and links on the server and keeps them for hours. No article text or pictures are copied." },
      { id: "gemini", name: "Gemini", kind: "service", tech: "Google Gemini API", at: [2, 0], text: "Used twice: once to turn a question into a form with fixed fields, and once to word the answer. In between it has no say. It is told to use only the facts it is given." },
      { id: "rules", name: "Built-in rules", kind: "logic", tech: "TypeScript", at: [2, 1], text: "Understands questions by keywords and state names. It fills in what the model missed, and takes over when the model is unavailable." },
      { id: "trips", name: "Saved trips", kind: "logic", tech: "React, Supabase client", at: [2, 2], text: "Signed out, trips stay in the browser. On the first sign-in they move to the account and are removed from the browser." },
      { id: "feeds", name: "Publishers’ feeds", kind: "service", tech: "RSS", at: [2, 3], text: "Public feeds of two newspapers. If they cannot be reached, the headlines are left out." },
      { id: "tools", name: "Guide tools", kind: "logic", tech: "BM25 ranking", at: [3, 1], text: "Finds places, seasons, food and trips in the guide. Every place is a small document, scored by how well its words match the question." },
      { id: "auth", name: "Sign-in", kind: "service", tech: "Supabase Auth", at: [3, 2], text: "Accounts by email, with a confirmation link." },
      { id: "guide", name: "Curated guide", kind: "data", tech: "Typed data files", at: [4, 1], text: "Places, seasons, food and coordinates for all 36 regions, written into the project. Everything Jimmy says about a place comes from here." },
      { id: "accounts", name: "Accounts and trips", kind: "data", tech: "Supabase PostgreSQL", at: [4, 2], text: "Profiles, trips, preferences, a bucket list and memories. Row level security lets only the owner read a row, even if a page has a mistake." },
    ],
    links: [
      { from: "chat", to: "route", text: "The question and the last turns" },
      { from: "chat", to: "voice", text: "Say this aloud" },
      { from: "route", to: "gemini", text: "Understand, then word it" },
      { from: "route", to: "rules", text: "When there is no model" },
      { from: "gemini", to: "tools", text: "A form, not an answer" },
      { from: "rules", to: "tools", text: "The same form" },
      { from: "tools", to: "guide", text: "Looks it up" },
      { from: "map", to: "guide", text: "Facts about a state" },
      { from: "planner", to: "builder", text: "From, to and days" },
      { from: "builder", to: "guide", text: "Places and distances" },
      { from: "planner", to: "trips", text: "Save this trip" },
      { from: "trips", to: "auth", text: "Who is this?" },
      { from: "trips", to: "accounts", text: "The owner’s trips" },
      { from: "auth", to: "accounts", text: "Creates a profile" },
      { from: "home", to: "news", text: "Headlines" },
      { from: "news", to: "feeds", text: "Every few hours" },
    ],
    flows: [
      { name: "Ask Jimmy a question", steps: [
        { from: "chat", to: "route", text: "“Somewhere cold for a weekend?” goes to the server with the last few turns." },
        { from: "route", to: "gemini", text: "Gemini fills in a form: what is wanted, search words, state, days. It does not answer yet." },
        { from: "gemini", to: "tools", text: "Ordinary code runs the tool the form asks for." },
        { from: "tools", to: "guide", text: "Places are ranked by how well their words match." },
        { from: "guide", to: "tools", text: "The best matches come back, with the reason for each." },
        { from: "tools", to: "gemini", text: "Gemini gets these facts and nothing else, and words a short reply." },
        { from: "route", to: "chat", text: "The reply arrives with cards for the places. The links come from the guide, never from the model." },
      ] },
      { name: "The model is unavailable", steps: [
        { from: "chat", to: "route", text: "A question arrives, but the free quota is used up." },
        { from: "route", to: "gemini", text: "A second model is tried. It gives up too." },
        { from: "route", to: "rules", text: "The built-in rules read the question instead." },
        { from: "rules", to: "tools", text: "They fill in the same form, so the tools do not notice any difference." },
        { from: "tools", to: "guide", text: "The facts come from the same guide." },
        { from: "route", to: "chat", text: "The visitor gets an answer, worded more plainly." },
      ] },
      { name: "Plan and keep a trip", steps: [
        { from: "planner", to: "builder", text: "Kerala to Goa in five days." },
        { from: "builder", to: "guide", text: "Places in Goa with their coordinates." },
        { from: "builder", to: "planner", text: "A route from place to place, split into days." },
        { from: "planner", to: "trips", text: "The visitor saves it." },
        { from: "trips", to: "accounts", text: "Signed in, it goes to the account. The database checks who is asking." },
      ] },
    ],
  },

  agrichain: {
    parts: [
      { id: "farmer", name: "Farmer’s page", kind: "screen", tech: "Next.js, React", at: [0, 0], text: "Registers a batch with crop, place, date and quantity, and shows its QR code for printing.", file: "src/app/farmer/page.tsx" },
      { id: "handoff", name: "Hand-off page", kind: "screen", tech: "Next.js, React", at: [0, 1], text: "An aggregator or retailer scans the code and logs transport, storage, processing or sale, with temperature and humidity if known.", file: "src/app/event/page.tsx" },
      { id: "buyer", name: "Buyer’s page", kind: "screen", tech: "Next.js, React", at: [0, 2], text: "Shows the whole journey of a batch to anyone with the code. No account is needed.", file: "src/app/consumer/[batchId]/page.tsx" },
      { id: "office", name: "Dashboard and admin", kind: "screen", tech: "Next.js, React", at: [0, 3], text: "Lists all batches, can mark one as recalled, and decides who may work as an officer.", file: "src/app/dashboard/page.tsx" },
      { id: "qr", name: "QR codes", kind: "logic", tech: "qrcode.react, jsQR", at: [1, 0], text: "The code holds the address of the batch, so any phone camera can open it. Two readers are used, because cameras behave differently.", file: "src/components/QRCodeGenerator.tsx" },
      { id: "fingerprint", name: "Fingerprint", kind: "logic", tech: "SHA-256, ethers", at: [1, 2], text: "Puts the events in a fixed order and turns them into one short fingerprint. Change a single character and the fingerprint is a different one.", file: "src/lib/utils.ts" },
      { id: "signin", name: "Sign-in", kind: "service", tech: "Firebase Authentication", at: [1, 3], text: "Email or Google. The page a person may open depends on the role stored with the account.", file: "src/lib/firebase.ts" },
      { id: "records", name: "Batches and events", kind: "data", tech: "Firebase Realtime Database", at: [2, 1], text: "Every batch, every hand-off and every user. Pages ask for one batch by its number.", file: "src/lib/firebase.ts" },
      { id: "contract", name: "SupplyChain contract", kind: "logic", tech: "Solidity", at: [2, 2], text: "Is meant to keep a fingerprint, a time and a sender for each batch, and nothing private. It was written for Polygon’s Mumbai test network, which has since been shut down. The app can read from it, but nothing is stored there yet.", file: "contracts/SupplyChain.sol", planned: true },
    ],
    links: [
      { from: "farmer", to: "records", text: "A new batch" },
      { from: "farmer", to: "qr", text: "Make its code" },
      { from: "handoff", to: "qr", text: "Read the code" },
      { from: "handoff", to: "records", text: "What happened, and where" },
      { from: "buyer", to: "records", text: "The whole journey" },
      { from: "buyer", to: "fingerprint", text: "Has anything changed?" },
      { from: "fingerprint", to: "contract", text: "The stored fingerprint", planned: true },
      { from: "office", to: "signin", text: "Who may do what" },
      { from: "office", to: "records", text: "Recall a batch" },
      { from: "handoff", to: "contract", text: "Store the fingerprint", planned: true },
    ],
    flows: [
      { name: "From the field to the shelf", steps: [
        { from: "farmer", to: "records", text: "The farmer registers a batch. A harvest event is written with it." },
        { from: "farmer", to: "qr", text: "The page draws a QR code to print and stick on the crate." },
        { from: "handoff", to: "qr", text: "At each stop somebody scans the crate with a phone." },
        { from: "handoff", to: "records", text: "They log what happened and where. The list of events grows." },
      ] },
      { name: "A buyer checks a batch", steps: [
        { from: "buyer", to: "records", text: "The buyer scans the code. The page asks for the batch and its events." },
        { from: "records", to: "buyer", text: "The journey appears, from harvest to shop." },
        { from: "buyer", to: "fingerprint", text: "The page works out the fingerprint of these events again." },
        { from: "fingerprint", to: "contract", text: "It asks the contract for the stored one. The project has no running contract yet, so today this step comes back empty." },
        { from: "fingerprint", to: "buyer", text: "Once one is stored, two equal fingerprints mean nothing was changed, and different ones raise a warning." },
      ] },
    ],
  },

  gensathi: {
    parts: [
      { id: "form", name: "Report form", kind: "screen", tech: "Next.js, React", at: [0, 0], text: "Five short steps: category, photo, place, description, confirm. The next step opens only when the present one is complete.", file: "app/dashboard/submit/page.tsx" },
      { id: "map", name: "Public map", kind: "screen", tech: "Leaflet", at: [0, 1], text: "The latest reports as pins with their status. It listens to the database, so a pin changes while people are looking at it.", file: "components/map/PublicMap.tsx" },
      { id: "queue", name: "Admin queue", kind: "screen", tech: "Next.js, React", at: [0, 2], text: "Reports with five or more upvotes come first. A report cannot be closed without a photo from before and one from after.", file: "app/admin/complaint/[id]/page.tsx" },
      { id: "photo", name: "Photo checks", kind: "logic", tech: "TypeScript", at: [1, 0], text: "Looks at file type, size and dimensions, and at the marks that some image generators leave in a file. A careful forger could remove those marks, so this is a first filter only.", file: "lib/validation/imageValidator.ts" },
      { id: "duplicates", name: "Duplicate check", kind: "logic", tech: "Haversine formula", at: [1, 1], text: "Compares the place with every open report and warns if one lies within 150 metres. The citizen decides. If the check fails, the report still goes through.", file: "app/dashboard/submit/page.tsx" },
      { id: "points", name: "Points and levels", kind: "logic", tech: "TypeScript", at: [1, 2], text: "Reporting, upvoting and solved reports earn points, and a rejected report loses some. Seven levels lead from Newcomer to City Hero.", file: "lib/gamification/xpEngine.ts" },
      { id: "upload", name: "Upload route", kind: "server", tech: "Next.js route", at: [2, 0], text: "Keeps the picture service’s secret on the server and passes the photo on, limited to 1,920 pixels.", file: "app/api/upload/route.ts" },
      { id: "reports", name: "Reports and people", kind: "data", tech: "Cloud Firestore", at: [2, 1], text: "Reports, their history, upvotes and users. An upvote changes the report and two people’s points in one transaction, so they cannot drift apart.", file: "lib/firebase/firestore.ts" },
      { id: "signin", name: "Sign-in", kind: "service", tech: "Firebase Authentication", at: [2, 2], text: "Google, email or a code by phone.", file: "lib/firebase/auth.ts" },
      { id: "pictures", name: "Photo storage", kind: "service", tech: "Cloudinary", at: [3, 0], text: "Stores the photos and serves each device a size and format that suits it.", file: "lib/cloudinary/upload.ts" },
      { id: "address", name: "Address lookup", kind: "service", tech: "OpenStreetMap Nominatim", at: [3, 1], text: "Turns a position into an address and a typed address into a position. Requests are kept at least a second apart, as the service asks.", file: "lib/geo/reverseGeocode.ts" },
    ],
    links: [
      { from: "form", to: "photo", text: "Is this photo usable?" },
      { from: "photo", to: "upload", text: "A checked photo" },
      { from: "upload", to: "pictures", text: "Stores it" },
      { from: "form", to: "address", text: "Where is this?" },
      { from: "form", to: "duplicates", text: "Already reported?" },
      { from: "duplicates", to: "reports", text: "All open reports" },
      { from: "form", to: "reports", text: "The finished report" },
      { from: "map", to: "reports", text: "Listens for changes" },
      { from: "queue", to: "reports", text: "A new status" },
      { from: "queue", to: "upload", text: "Before and after" },
      { from: "reports", to: "points", text: "Who earned what" },
      { from: "form", to: "signin", text: "Who is reporting?" },
    ],
    flows: [
      { name: "Report a broken street light", steps: [
        { from: "form", to: "photo", text: "A citizen takes a photo. It is checked before anything is sent." },
        { from: "form", to: "address", text: "The phone’s position becomes a street address, or the citizen types one." },
        { from: "form", to: "duplicates", text: "Has somebody nearby reported this already?" },
        { from: "duplicates", to: "reports", text: "Every open report is measured. Anything within 150 metres is shown." },
        { from: "photo", to: "upload", text: "It is new, so the photo is sent through the server." },
        { from: "upload", to: "pictures", text: "The picture service keeps it and returns an address." },
        { from: "form", to: "reports", text: "The report is saved with photo, place and description." },
        { from: "reports", to: "points", text: "The citizen earns ten points." },
        { from: "reports", to: "map", text: "The pin appears on every open map at once." },
      ] },
      { name: "Close a report with proof", steps: [
        { from: "reports", to: "queue", text: "The report rises in the queue as neighbours upvote it." },
        { from: "queue", to: "upload", text: "The administrator adds a photo from before and one from after." },
        { from: "queue", to: "reports", text: "Only then can the status become resolved. The change is written to its history." },
        { from: "reports", to: "points", text: "The person who reported it earns thirty points." },
        { from: "reports", to: "map", text: "The pin changes for everyone." },
      ] },
    ],
  },

  "learning-hub": {
    parts: [
      { id: "app", name: "Web app", kind: "screen", tech: "React, Material UI, Vite", at: [0, 0], text: "Roadmaps, tasks, a calendar, daily coding and interviews. Each page is loaded only when it is opened.", file: "web/" },
      { id: "calendar", name: "Google Calendar", kind: "service", tech: "Calendar API, OAuth 2.0", at: [0, 2], text: "The app may only touch calendars it created itself, so personal events can never be read or changed.", file: "docs/implementation/calendar-integration.md" },
      { id: "api", name: "API", kind: "server", tech: "Express on Vercel", at: [1, 0], text: "One Express app that runs as a serverless function. Visitors may read, members keep their own progress, and only the owner can change content or use AI.", file: "src/app.js" },
      { id: "session", name: "Accounts", kind: "logic", tech: "scrypt, signed cookie", at: [1, 1], text: "Passwords are stored as scrypt hashes. The session is a signed cookie that scripts on the page cannot read.", file: "src/auth.js" },
      { id: "daily", name: "Daily job", kind: "server", tech: "Vercel Cron", at: [1, 2], text: "Runs once a night: picks the next coding problem, brings the calendars together and renews Google’s notifications. The same work also happens when a page needs it earlier.", file: "src/cron.js" },
      { id: "roadmaps", name: "Roadmaps and progress", kind: "logic", tech: "Node.js", at: [2, 0], text: "The same question can appear in several roadmaps. Ticking it in one place ticks it everywhere.", file: "src/store.js" },
      { id: "interview", name: "Mock interviews", kind: "logic", tech: "Node.js", at: [2, 1], text: "Asks up to 15 questions and has every answer scored on six skills. The totals are calculated in code, never by the model.", file: "src/interview/ai.js" },
      { id: "coding", name: "Daily coding", kind: "logic", tech: "Node.js", at: [2, 2], text: "Recommends one unsolved problem a day and never repeats one. Easy at the start of the week, hard on Friday.", file: "src/coding/service.js" },
      { id: "plans", name: "Plan reader", kind: "logic", tech: "mammoth, ExcelJS", at: [2, 3], text: "Reads a study plan from PDF, Word, Excel or a photo and suggests calendar entries. Nothing is added before the owner has confirmed it.", file: "src/plans/extract.js" },
      { id: "gemini", name: "Gemini client", kind: "ai", tech: "Google Gemini API", at: [3, 1], text: "One small module for all AI calls. Answers must fit a fixed form, busy servers are tried again, and everything that comes back is checked.", file: "src/ai/gemini.js" },
      { id: "codeforces", name: "Codeforces", kind: "service", tech: "Public API", at: [3, 2], text: "Supplies problems by difficulty once the app’s own lists run out.", file: "src/coding/service.js" },
      { id: "tasks", name: "Tasks and sync", kind: "logic", tech: "Node.js", at: [3, 3], text: "A calendar entry is a task with a time, so the two cannot drift apart. Every event carries the number of its task, so a lost connection never creates it twice.", file: "src/google/sync.js" },
      { id: "database", name: "Database", kind: "data", tech: "MongoDB Atlas", at: [4, 1], text: "Roadmaps with their topics inside, accounts, tasks, interviews and progress. The list of roadmaps is also kept in memory for 30 seconds.", file: "src/store.js" },
    ],
    links: [
      { from: "app", to: "api", text: "Requests with the cookie" },
      { from: "api", to: "session", text: "Who is this?" },
      { from: "api", to: "roadmaps", text: "Tick a topic" },
      { from: "api", to: "interview", text: "The next question" },
      { from: "api", to: "coding", text: "Today’s problem" },
      { from: "api", to: "plans", text: "An uploaded plan" },
      { from: "roadmaps", to: "database", text: "Progress" },
      { from: "interview", to: "gemini", text: "Score this answer" },
      { from: "interview", to: "database", text: "Scores and reports" },
      { from: "plans", to: "gemini", text: "What is in this file?" },
      { from: "plans", to: "tasks", text: "Confirmed entries" },
      { from: "coding", to: "codeforces", text: "More problems" },
      { from: "tasks", to: "database", text: "Tasks" },
      { from: "tasks", to: "calendar", text: "Events, both ways" },
      { from: "daily", to: "coding", text: "Tomorrow’s problem" },
      { from: "daily", to: "tasks", text: "Bring both sides together" },
    ],
    flows: [
      { name: "Practise an interview", steps: [
        { from: "app", to: "api", text: "The owner chooses a subject, a level and a number of questions." },
        { from: "api", to: "session", text: "AI costs money, so the server checks that this really is the owner." },
        { from: "api", to: "interview", text: "Questions from the last ten interviews are avoided." },
        { from: "interview", to: "gemini", text: "The answer is scored on six skills. Instructions hidden in an answer are ignored." },
        { from: "gemini", to: "interview", text: "Six numbers and feedback come back and are checked. Without the model, a simpler score is used and labelled." },
        { from: "interview", to: "database", text: "The report is stored, so the next one can show what has improved." },
        { from: "api", to: "app", text: "Feedback appears before the next question." },
      ] },
      { name: "Turn a PDF into a calendar", steps: [
        { from: "app", to: "api", text: "The owner uploads a study plan." },
        { from: "api", to: "plans", text: "The file is read. Word and Excel become text, a PDF or photo goes on as it is." },
        { from: "plans", to: "gemini", text: "The model lists what it finds. It must leave a date empty if it is not sure." },
        { from: "gemini", to: "plans", text: "Dates and times are checked again in code, and doubtful entries are marked." },
        { from: "plans", to: "tasks", text: "The owner reviews the list and confirms. Only now are tasks created." },
        { from: "tasks", to: "calendar", text: "Each task becomes an event in the app’s own calendar." },
      ] },
      { name: "A change in Google Calendar", steps: [
        { from: "calendar", to: "tasks", text: "An event was moved on a phone. Google sends a notice." },
        { from: "tasks", to: "database", text: "Only the changes since last time are fetched, and the task is updated." },
        { from: "daily", to: "tasks", text: "Once a night anything that was missed is tried again." },
      ] },
    ],
  },
} satisfies Record<string, z.input<typeof Plan>>;
