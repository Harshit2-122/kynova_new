import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type, Schema } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini SDK with recommended settings
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function isQuotaOrLimitError(error: any): boolean {
  if (!error) return false;
  const errMsg = (error.message || String(error)).toLowerCase();
  const statusStr = error.status ? String(error.status).toLowerCase() : "";
  const code = error.code ? Number(error.code) : 0;
  
  return (
    code === 429 ||
    errMsg.includes("429") ||
    errMsg.includes("quota") ||
    errMsg.includes("limit") ||
    errMsg.includes("resource_exhausted") ||
    statusStr.includes("resource_exhausted") ||
    statusStr.includes("quota")
  );
}

function parseSafeJson(text: string | null | undefined): any {
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch (e) {
    let cleanText = (text || "").trim();
    if (cleanText.startsWith("```")) {
      const match = cleanText.match(/```(?:json)?([\s\S]*?)```/);
      if (match && match[1]) {
        try {
          return JSON.parse(match[1].trim());
        } catch (innerErr) {
          // ignore
        }
      }
    }
    throw e;
  }
}

/**
 * Robustly call Gemini API with exponential backoff retries and dynamic model fallback.
 * Prevents transient 503 Service Unavailable or quota errors from crashing the app.
 * Fails fast on 429/quota-exceeded to instantly trigger offline high-quality fallback and keep UX snappy.
 */
async function generateContentWithRetry(params: any, maxRetries = 3, delayMs = 1500): Promise<any> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "undefined" || apiKey === "null" || apiKey.trim() === "") {
    console.warn("GEMINI_API_KEY environment variable is not configured or is empty. Failing fast to use offline local fallback...");
    throw new Error("Gemini API key is not configured.");
  }

  const model = params.model || "gemini-3.5-flash";
  let attempt = 0;
  let lastError: any = null;
  let hitQuotaLimit = false;
  
  while (attempt < maxRetries) {
    try {
      console.log(`Calling Gemini API (model: ${model}, attempt: ${attempt + 1})...`);
      return await ai.models.generateContent(params);
    } catch (error: any) {
      attempt++;
      lastError = error;
      const errMsg = (error.message || String(error)).toLowerCase();
      console.error(`Gemini API model ${model} attempt ${attempt} failed:`, error.message || error);
      
      if (isQuotaOrLimitError(error)) {
        console.warn(`Quota or limit exceeded (429/RESOURCE_EXHAUSTED) for model ${model}. Skipping retries for this model and attempting fallback...`);
        hitQuotaLimit = true;
        break; // Break retry loop for current model, proceed to try fallback model
      }
      
      if (attempt >= maxRetries) {
        break;
      }
      
      // Exponential backoff
      const backoffDelay = delayMs * Math.pow(2, attempt - 1);
      console.log(`Waiting ${backoffDelay}ms before retry...`);
      await new Promise((resolve) => setTimeout(resolve, backoffDelay));
    }
  }

  // Determine the next model in our fallback chain
  let nextModel: string | null = null;
  if (model === "gemini-3.1-flash-lite") {
    nextModel = "gemini-flash-latest";
  } else if (model === "gemini-flash-latest") {
    nextModel = "gemini-3.5-flash";
  }

  if (nextModel) {
    console.warn(`Model ${model} failed${hitQuotaLimit ? " due to quota limits" : ""}. Trying fallback model: ${nextModel} with full retries...`);
    try {
      const fallbackParams = { ...params, model: nextModel };
      return await generateContentWithRetry(fallbackParams, maxRetries, delayMs);
    } catch (fallbackError: any) {
      console.error(`Fallback model ${nextModel} also failed:`, fallbackError.message || fallbackError);
      throw lastError || fallbackError;
    }
  }

  throw lastError;
}

// API Routes

// High-quality local fallback data generators for when Gemini API limits/quota are exceeded
function getFallbackResumeAnalysis(name: string, targetRole: string, isAbsoluteBeginner: boolean) {
  const hireabilityScore = isAbsoluteBeginner ? 32 : 68;
  const radarScores = isAbsoluteBeginner 
    ? { dsa: 20, business: 35, communication: 65, resume: 40 }
    : { dsa: 65, business: 70, communication: 75, resume: 60 };

  const roleLower = (targetRole || "").toLowerCase();
  const isPM = roleLower.includes("product") || roleLower.includes("pm") || roleLower.includes("management") || roleLower.includes("manager");
  const isFrontend = !isPM && (roleLower.includes("front") || roleLower.includes("react") || roleLower.includes("web") || roleLower.includes("ui") || roleLower.includes("html") || roleLower.includes("css"));
  const isBackend = !isPM && (roleLower.includes("back") || roleLower.includes("node") || roleLower.includes("api") || roleLower.includes("system") || roleLower.includes("server") || roleLower.includes("java") || roleLower.includes("go") || roleLower.includes("c#") || roleLower.includes("net"));
  const isData = !isPM && (roleLower.includes("data") || roleLower.includes("ml") || roleLower.includes("machine") || roleLower.includes("analyst") || roleLower.includes("ai") || roleLower.includes("python") || roleLower.includes("science"));

  let companyMatches = ["TCS", "Infosys", "Wipro"];
  if (!isAbsoluteBeginner) {
    if (isPM) {
      companyMatches = ["Razorpay", "Paytm", "Swiggy"];
    } else if (isFrontend) {
      companyMatches = ["Razorpay", "Swiggy", "PhonePe"];
    } else if (isBackend) {
      companyMatches = ["Razorpay", "Zomato", "CRED"];
    } else if (isData) {
      companyMatches = ["Fractal Analytics", "Mu Sigma", "Impact Analytics"];
    } else {
      companyMatches = ["Swiggy", "Razorpay", "Zomato"];
    }
  }

  const skillGaps = isAbsoluteBeginner
    ? (isPM
        ? [
            {
              skill: "Product Requirements & MVP",
              gap: `No prior experience writing User Stories, defining Acceptance Criteria, or structuring MVPs for ${targetRole}.`,
              fix: "Complete the first 3 weeks of the step-by-step Pathfinder Product Manager curriculum."
            },
            {
              skill: "Product Lifecycle Concepts",
              gap: `Lacks structured understanding of product development pipelines, Agile, and Scrum cycles.`,
              fix: "Engage in Week 5 team-collaboration scenarios and JIRA tracking frameworks."
            }
          ]
        : [
            {
              skill: isData ? "Python Fundamentals" : "Programming Basics",
              gap: `No prior experience with variables, control structures, loops or basic logic writing for ${targetRole}.`,
              fix: "Complete the first 3 weeks of the step-by-step Pathfinder curriculum focusing on fundamental syntax."
            },
            {
              skill: isFrontend ? "UI Concepts" : isBackend ? "Server/API Concepts" : isData ? "Data Manipulation" : "Introductory Web Concepts",
              gap: `Lacks understanding of simple core architectures for ${targetRole}.`,
              fix: "Engage in practical role-tailored projects and simple builds in Week 6."
            }
          ])
    : (isPM
        ? [
            {
              skill: "Technical Systems & APIs",
              gap: "Lacks deep experience collaborating with devs on system scaling, APIs, and microservices caching limits.",
              fix: "Focus on technical architecture and backend integrations in Week 3 and 4."
            },
            {
              skill: "Advanced Product Sense & Execution Cases",
              gap: "Struggles with structured, high-stakes metrics diagnostics and product design frameworks.",
              fix: "Review Week 7 case studies covering Product Sense, Guesstimates, and execution diagnostics."
            }
          ]
        : [
            {
              skill: isFrontend ? "React & State Optimization" : isBackend ? "Database JOINs & Optimization" : isData ? "SQL Window Functions & Aggregations" : "Data Structures & Algorithms",
              gap: isFrontend ? "Slight hesitation with modern React hooks lifecycle and custom hooks optimization." : isBackend ? "Limited experience optimizing complex PostgreSQL database schemas and writing custom subqueries." : isData ? "Needs practice writing complex analytical aggregations and plotting clear data charts." : "Slight hesitation with high-performance graph algorithms and recursion optimization.",
              fix: isFrontend ? "Focus on curated React and state management challenges in Week 4 and 5." : isBackend ? "Focus on SQL mastery and database indexing modules in Week 4." : isData ? "Complete the custom Pandas and SQL data storytelling tracks in Week 3." : "Focus on the curated DSA challenges in Week 3 and Week 4."
            },
            {
              skill: isFrontend ? "Frontend System Design" : isBackend ? "System Design & Scalability" : isData ? "Machine Learning Pipelines" : "System Design & Architecture",
              gap: isFrontend ? "Limited experience planning client-side routing, modular bundle division, and offline persistence." : isBackend ? "Limited experience planning microservices scaling, database sharding, and high-concurrency systems." : isData ? "Lacks hands-on experience structuring end-to-end ML model evaluations and deployments." : "Limited experience planning microservices scaling, database sharding, and high-concurrency systems.",
              fix: isFrontend ? "Review Week 6 and 7 modules covering frontend state distribution and API integration." : isBackend ? "Review Week 5 and Week 6 modules covering load balancers, caching layers, and database optimization." : isData ? "Review Week 5 and Week 6 modules covering ML algorithms and model optimization." : "Review Week 5 and Week 6 modules covering load balancers, caching layers, and database optimization."
            }
          ]);

  const weeks: any[] = [];
  let themes: string[] = [];
  let dayTemplates: any[][] = [];

  if (isAbsoluteBeginner) {
    if (isPM) {
      themes = [
        "Fundamentals of Product Management",
        "User Research & Target Personas",
        "Defining MVP & Product Requirements (PRD)",
        "UX/UI Design & Wireframing Basics",
        "Agile, Scrum & Project Delivery",
        "Product Metrics & Basic Analytics",
        "Market Entry & GTM Strategy",
        "PM Portfolio & Behavioral Prep"
      ];
      dayTemplates = [
        [
          { title: "What is Product Management?", desc: "The role of a PM in modern tech startups and product lifecycle." },
          { title: "The Product Lifecycle", desc: "Understanding phases from ideation, definition to launch and post-launch." },
          { title: "Introduction to Users", desc: "How to identify target audiences, user segments, and customer types." },
          { title: "Empathy & User Pain Points", desc: "Learning how to listen to customers and group qualitative feedback." },
          { title: "Competitive Landscape", desc: "How to analyze other products in the market and find gaps." },
          { title: "The Feedback Loop", desc: "Understanding the loop of build, measure, learn, and iterate." },
          { title: "First Product Audit", desc: "Writing a simple feature review of your favorite mobile app." }
        ],
        [
          { title: "Conducting User Interviews", desc: "How to ask non-biased questions to uncover real customer needs." },
          { title: "Creating Empathy Maps", desc: "Visualizing what users say, think, do, and feel during tasks." },
          { title: "Developing User Personas", desc: "Drafting rich fictional profiles of target customers for alignment." },
          { title: "User Journey Mapping", desc: "Plotting step-by-step actions a user takes to solve their problem." },
          { title: "Identifying Latent Needs", desc: "Reading between the lines of user feedback to find opportunities." },
          { title: "User Research Analysis", desc: "Synthesizing research notes into clear actionable design insights." },
          { title: "Persona Presentation Case", desc: "Summarizing user research findings for cross-functional teams." }
        ],
        [
          { title: "What is an MVP?", desc: "The concept of Minimum Viable Product with real tech examples." },
          { title: "Prioritization Frameworks", desc: "Introduction to MoSCoW, RICE, and Kano prioritization methods." },
          { title: "Drafting User Stories", desc: "Writing As-A, I-Want-To, So-That narrative templates for developers." },
          { title: "Defining Acceptance Criteria", desc: "Setting explicit rules for when a feature story is fully complete." },
          { title: "Anatomy of a PRD", desc: "Structuring sections: Problem, Vision, Features, Metrics, and Scope." },
          { title: "Writing Your First PRD", desc: "Drafting a simple PRD for a new feature in a social app." },
          { title: "PRD Review & Critique", desc: "Refining requirements based on engineering and design constraints." }
        ],
        [
          { title: "Design Thinking Framework", desc: "Empathize, Define, Ideate, Prototype, and Test cycles." },
          { title: "Information Architecture", desc: "Designing page navigation trees, menus, and flow sequences." },
          { title: "Intro to Low-Fi Wireframes", desc: "Sketching simple paper layout ideas to test flow logic." },
          { title: "Mocking with Figma", desc: "Creating interactive digital layout structures and click flows." },
          { title: "Heuristic Usability Rules", desc: "Assessing layouts against industry standard usability guidelines." },
          { title: "Responsive & Accessibility", desc: "Designing layouts for desktop, tablet, and mobile dimensions." },
          { title: "Wireframe Usability Testing", desc: "Testing static layouts on actual end-users for feedback." }
        ],
        [
          { title: "Waterfall vs Agile Dev", desc: "Understanding iterative vs sequential product development." },
          { title: "The Scrum Framework Roles", desc: "The distinct jobs of Product Owner, Scrum Master, and Devs." },
          { title: "Sprint Planning & Backlogs", desc: "Managing backlog priorities and setting sprint goals cleanly." },
          { title: "Daily Standups & Story Points", desc: "Sizing effort and tracking daily development progress." },
          { title: "Sprint Reviews & Retros", desc: "Reviewing demos and optimizing future scrum sprints." },
          { title: "Working with JIRA Boards", desc: "Organizing and tracking ticket statuses on Scrum boards." },
          { title: "Developer-PM Collaboration", desc: "Communicating technical requirements and engineering boundaries." }
        ],
        [
          { title: "Intro to Product Analytics", desc: "Why PMs measure user actions instead of survey opinions." },
          { title: "The Pirate Funnel (AARRR)", desc: "Acquisition, Activation, Retention, Referral, and Revenue metrics." },
          { title: "Choosing Core Feature KPIs", desc: "Selecting primary and secondary metrics for new launches." },
          { title: "User Retention & Churn", desc: "Calculating weekly active users (WAU) and attrition metrics." },
          { title: "Introduction to A/B Testing", desc: "Comparing page layouts to measure conversion rate lift." },
          { title: "Analytics Dashboards Basics", desc: "Interpreting simple telemetry line charts and funnel bar graphs." },
          { title: "Product Metrics Case Study", desc: "Diagnosing why user checkout completion dropped by 10%." }
        ],
        [
          { title: "GTM Launch Strategy Essentials", desc: "Defining target launch channels and product core messaging." },
          { title: "SaaS & Transactional Models", desc: "How modern software companies monetize value." },
          { title: "Pricing Strategies Basics", desc: "Introduction to freemium, tiered, and value-based pricing." },
          { title: "Acquisition & Growth Loops", desc: "Organic, paid marketing, SEO, and social referral loops." },
          { title: "Launch Checklist Preparation", desc: "Creating training assets for marketing, sales, and support." },
          { title: "Post-Launch Monitoring Plan", desc: "Setting up diagnostic alerts and early customer feedback channels." },
          { title: "Product Launch Challenge", desc: "Writing a simple Go-To-Market plan for an app update." }
        ],
        [
          { title: "Assembling a PM Portfolio", desc: "Formatting case studies and PRDs into a shareable website." },
          { title: "Writing a PM Resume", desc: "Highlighting metrics, project execution, and leadership." },
          { title: "STAR Method for PMs", desc: "Structuring behavioral answers with Situation, Task, Action, Result." },
          { title: "Tell Me About Yourself", desc: "Introducing your background and passion for Product Management." },
          { title: "PM Technical Terms review", desc: "Understanding API, cloud, and DB terms in plain English." },
          { title: "PM Behavioral Case Practice", desc: "Answering collaboration, deadline, and conflict prompts." },
          { title: "Final Program Assessment Check", desc: "Completing the final review to mark program completion." }
        ]
      ];
    } else if (isFrontend) {
      themes = [
        "Absolute Fundamentals of Coding (Variables & Types)",
        "Control Flow & Loops in Web Logic",
        "Functions & Modular Frontend Code",
        "Intro to HTML & Responsive CSS Layouts",
        "Dynamic DOM Manipulation & Actions",
        "Building Interactive Web Forms & Validation",
        "Fetching API Data & Dynamic Playlists",
        "Beginner Portfolio Prep & STAR Behavioral"
      ];
      dayTemplates = [
        [
          { title: "Variables in Frontend", desc: "How computers store page data using let, const, and var." },
          { title: "Strings & Number Types", desc: "Understanding text formats and basic calculations for pages." },
          { title: "Arithmetic in JS", desc: "Using math operators (+, -, *, /) to calculate styling widths." },
          { title: "Introduction to Conditionals", desc: "Splitting execution based on click decisions." },
          { title: "Logical Operators && & ||", desc: "Combining conditional checks cleanly." },
          { title: "Nested Conditionals", desc: "Structuring complex decision logic for toggles." },
          { title: "Review & Coding Basics Quiz", desc: "Consolidating conditional logic and basic JS scripts." },
        ],
        [
          { title: "Introduction to Loops", desc: "Why we use loops and loop syntax basics." },
          { title: "The 'For' Loop on Lists", desc: "Iterating through list indexes from 0 to N." },
          { title: "Arrays: UI Lists", desc: "Understanding array structures to represent product catalogs." },
          { title: "Iterating Through Arrays", desc: "Displaying and filtering text lists programmatically." },
          { title: "Objects: Key-Value Stores", desc: "Grouping item attributes like name, price, and image." },
          { title: "Array of Objects", desc: "Managing a list of products with metadata properties." },
          { title: "Looping through UI Cards", desc: "Simulating dynamic card feeds using loops over arrays of objects." },
        ],
        [
          { title: "Declaring Functions", desc: "Understanding reusability of modular code blocks." },
          { title: "Parameters & Arguments", desc: "Passing UI values dynamically into reusable actions." },
          { title: "Return Statements", desc: "Capturing results computed inside functions." },
          { title: "Variable Scope & DOM", desc: "Understanding global vs local variables." },
          { title: "Basic String Methods", desc: "Formatting text using slice, concat, and template literals." },
          { title: "Simple Callbacks", desc: "Passing function execution triggers as actions." },
          { title: "Refactoring Frontend Scripts", desc: "Optimizing duplicated code blocks into tidy functions." },
        ],
        [
          { title: "HTML Basics & Structure", desc: "Building the bones of a webpage with divs, sections, and paragraphs." },
          { title: "CSS Styles & Rules", desc: "Adding custom colors, fonts, and margin structures to web components." },
          { title: "Box Model Demystified", desc: "Understanding padding, border, margin, and size calculations." },
          { title: "Flexbox Layout Essentials", desc: "Aligning navbar menus and card lists horizontally and vertically." },
          { title: "CSS Grid Fundamentals", desc: "Structuring elegant dashboard panels using responsive grids." },
          { title: "Responsive Media Queries", desc: "Adapting layouts from phone dimensions up to wide desktop monitors." },
          { title: "First Responsive Web Template", desc: "Creating a fully responsive profile card layout using Tailwind concepts." },
        ],
        [
          { title: "What is the DOM?", desc: "Visualizing the document object tree representing web pages." },
          { title: "Selecting DOM Elements", desc: "Using querySelector to fetch elements by ID and class." },
          { title: "Updating HTML Content", desc: "Using textContent and innerHTML to update screen labels." },
          { title: "Changing Inline Styles", desc: "Updating styles and active toggles dynamically with classes." },
          { title: "Adding Event Listeners", desc: "Handling mouse clicks, hovers, and keyups cleanly." },
          { title: "Dynamic Element Creation", desc: "Adding new list items to the page on click." },
          { title: "Interactive DOM Review", desc: "Creating an interactive simple check-list application." },
        ],
        [
          { title: "Forms & Input Fields", desc: "Retrieving text and numbers filled out in inputs." },
          { title: "Handling Submit Events", desc: "Preventing page reloads with preventDefault." },
          { title: "Input Format Validation", desc: "Checking if email, password, and age are valid format types." },
          { title: "Displaying Custom Errors", desc: "Injecting error text beneath form fields cleanly." },
          { title: "Interactive Text Matcher", desc: "Building a live keyword search filter in real-time." },
          { title: "State-driven Form Fields", desc: "Storing form state variables safely in memory." },
          { title: "Onboarding Questionnaire Build", desc: "Assembling a clean 3-step dynamic student form." },
        ],
        [
          { title: "Introduction to APIs & HTTP", desc: "How browsers request JSON lists from servers." },
          { title: "Understanding Fetch API", desc: "Writing fetch calls to get JSON mock data from endpoints." },
          { title: "Parsing Async Promises", desc: "Demystifying asynchronous code flows and then/catch blocks." },
          { title: "Mapping JSON to Cards", desc: "Iterating through fetched user listings and rendering them on screen." },
          { title: "Handling Loading Indicators", desc: "Displaying spinners while API requests are pending." },
          { title: "Error Boundaries for Fetch", desc: "Preventing page crashes when APIs return 500 errors." },
          { title: "Weather Dashboard Mini-Project", desc: "Building an API-driven interface displaying daily details." },
        ],
        [
          { title: "Formatting a Developer Resume", desc: "Highlighting personal projects, tech skills, and learning accomplishments." },
          { title: "Portfolio Web Hosting", desc: "Hosting static pages using free servers like Netlify/GitHub." },
          { title: "STAR Behavioral Formatting", desc: "Structuring onboarding answers with Situation, Task, Action, Result." },
          { title: "Pitching 'Tell Me About Yourself'", desc: "Introducing yourself confidently as an eager entry-level developer." },
          { title: "Frontend Recruiter Q&A Review", desc: "Familiarizing with basic frontend buzzwords and questions." },
          { title: "Mock Interview Live Practice", desc: "Answering behavioral and logic prompts on a call." },
          { title: "Final Evaluation & Graduation", desc: "Submitting your final assessment checklist to unlock credentials." },
        ],
      ];
    } else if (isBackend) {
      themes = [
        "Absolute Fundamentals of Coding (Variables & Logic)",
        "Loops & Basic Control Structures",
        "Functions, Scope, & Modular Coding",
        "Introduction to Databases & Structured Queries",
        "Writing Server-Side Scripts with Node.js",
        "Creating Your First HTTP API Server",
        "Connecting Databases & Storing Core Data",
        "Beginner Portfolio Prep & Backend STAR Prep"
      ];
      dayTemplates = [
        [
          { title: "Backend Scripting Intro", desc: "Running your very first JavaScript script using node environment." },
          { title: "Variables & Primitive Types", desc: "Understanding string, number, and boolean data types." },
          { title: "Logical Operators in Logic", desc: "Using mathematical operators (+, -, *, /) and modulus (%)." },
          { title: "Conditional If-Else Trees", desc: "Splitting execution paths depending on criteria." },
          { title: "Logical AND (&&) & OR (||)", desc: "Combining checks cleanly to filter permissions." },
          { title: "Nested Conditional Blocks", desc: "Structuring multi-tier logic decisions safely." },
          { title: "Review & Diagnostic CLI Quiz", desc: "Testing syntax knowledge via simple node outputs." },
        ],
        [
          { title: "Introduction to Loops", desc: "Why we use loops and loop syntax basics." },
          { title: "The 'For' Loop on Indexes", desc: "Iterating index boundaries from 0 to N." },
          { title: "Arrays: Storing Server Lists", desc: "Using index-based arrays to manage items in code." },
          { title: "Searching Lists Programmatically", desc: "Using simple loops to locate specific records." },
          { title: "Objects: Key-Value Stores", desc: "Grouping attributes like product price, stock, and ID." },
          { title: "Array of Objects", desc: "Storing multiple structured items in single lists." },
          { title: "Looping through Record Feeds", desc: "Writing code to update all prices inside a list of products." },
        ],
        [
          { title: "Defining Functions", desc: "Reusability basics for clean server scripts." },
          { title: "Arguments and Parameters", desc: "Configuring input parameters to make functions flexible." },
          { title: "Return Values & Outputs", desc: "Capturing values calculated inside functions." },
          { title: "Local vs Global Scope", desc: "Understanding variable lifetimes inside execution layers." },
          { title: "Basic String Formatting", desc: "Splitting, slicing, and concatenating messages." },
          { title: "Callback Functions", desc: "Passing function triggers as parameters." },
          { title: "Refactoring Server Scripts", desc: "Optimizing code files to remove redundant scripts." },
        ],
        [
          { title: "What is a Database?", desc: "Understanding files vs persistent structured databases." },
          { title: "Tables, Rows, and Fields", desc: "Familiarizing with typical relational spreadsheets." },
          { title: "First SQL SELECT Queries", desc: "Retrieving rows and columns from table datasets." },
          { title: "Filtering with SQL WHERE", desc: "Narrowing records based on matching conditions." },
          { title: "SQL ORDER BY and LIMIT", desc: "Sorting results alphabetically and limiting counts." },
          { title: "Intro to NoSQL Storage", desc: "Comparing table spreadsheets with key-value document databases." },
          { title: "Database Query Practice Sheet", desc: "Writing simple structured query criteria." },
        ],
        [
          { title: "Introducing Node.js", desc: "Understanding how JavaScript executes on servers without a browser." },
          { title: "Running Scripts via Terminal", desc: "Working with cd, ls, and node run commands." },
          { title: "Reading System Environment", desc: "Accessing config parameters using process.env safely." },
          { title: "Writing Simple Text Files", desc: "Saving system outputs to static server files using basic FS modules." },
          { title: "Introduction to JSON Formats", desc: "Converting objects to strings and parsing raw packets." },
          { title: "Handling Basic Input Arguments", desc: "Reading variables sent to scripts via CLI execution." },
          { title: "Logging Diagnostic Traces", desc: "Using console logs to trace code errors dynamically." },
        ],
        [
          { title: "What is an API & HTTP?", desc: "The roles of clients, requests, headers, and response codes." },
          { title: "Express Server Setup", desc: "Installing and initializing an Express server framework." },
          { title: "Handling GET Endpoint Paths", desc: "Writing routes to serve list data on browser hit." },
          { title: "Understanding Request Queries", desc: "Reading filter values from URL address paths." },
          { title: "POST Endpoints & JSON Payloads", desc: "Setting up body parsers to accept text block inputs." },
          { title: "Common HTTP Status Codes", desc: "Differentiating 200 (Success), 400 (Bad Input), and 500 (Server Error)." },
          { title: "Build Your First Backend API", desc: "Assembling a simple working HTTP service from scratch." },
        ],
        [
          { title: "Connecting Servers to DB", desc: "How a server-side app triggers queries on database engines." },
          { title: "Saving API Input to DB", desc: "Writing simple insert statements inside backend route paths." },
          { title: "Handling Asynchronous Await", desc: "Using async/await to wait for database records to load." },
          { title: "Filtering DB Queries via API", desc: "Passing request queries directly into database filters." },
          { title: "Error Safety for Database Code", desc: "Using Try-Catch blocks to prevent crashing on SQL errors." },
          { title: "API Validation Rules", desc: "Verifying input strings before querying the database." },
          { title: "Database-backed API Review", desc: "Assembling a clean endpoint that reads/writes data records." },
        ],
        [
          { title: "Polishing Technical Resumes", desc: "Highlighting backend projects, SQL skills, and learning accomplishments." },
          { title: "Introduction to Backend Hosting", desc: "Understanding servers, cloud hosting, and deployments." },
          { title: "STAR Behavioral Structure", desc: "Answering non-technical questions with clear Situation, Task, Action, Result." },
          { title: "Answering 'Tell Me About Yourself'", desc: "Introducing yourself confidently as an eager junior backend engineer." },
          { title: "Backend Technical Interview Terms", desc: "A review of major terms like API, Database, and Server." },
          { title: "Mock Interview Live Practice", desc: "Answering backend behavioral and logic prompts." },
          { title: "Final Program Assessment Check", desc: "Completing the final mock review and marking graduation." },
        ],
      ];
    } else if (isData) {
      themes = [
        "Absolute Fundamentals of Coding in Python",
        "Python Loops & Working with Sequences",
        "Functions & Writing Python Scripts",
        "Introduction to Databases & Structured Queries",
        "Python Libraries: Pandas Dataframes",
        "Data Cleaning & Basic Manipulation",
        "Creating Charts & Visual Data Stories",
        "Beginner Portfolio Prep & Data Analyst STAR Prep"
      ];
      dayTemplates = [
        [
          { title: "Introduction to Python", desc: "Setting up Python and writing your very first print script." },
          { title: "Variables & Basic Types", desc: "Understanding text, integer, float, and boolean values." },
          { title: "Math & Comparisons in Python", desc: "Using math operators (+, -, *, /) and comparison checks." },
          { title: "Python Conditionals (if, elif, else)", desc: "Directing script execution using conditionals." },
          { title: "Logical Operators in Python", desc: "Combining checks cleanly using and, or, and not." },
          { title: "Nested Conditional Trees", desc: "Structuring complex data classification decisions." },
          { title: "Review & Coding Quiz", desc: "Consolidating conditional logic and variables in Python." },
        ],
        [
          { title: "Introduction to Loops", desc: "Why we use loops and the basic while loop structure." },
          { title: "Python 'For' Loops & range()", desc: "Mastering loop boundaries and iterations." },
          { title: "Python Lists Basics", desc: "Storing sequences of items, indexing, and list length." },
          { title: "Iterating Through Lists", desc: "Writing loops to read, search, and update list values." },
          { title: "Python Dictionaries", desc: "Storing key-value attributes like product metadata." },
          { title: "List of Dictionaries", desc: "Managing list structures containing record key-values." },
          { title: "Data Collection Review", desc: "Looping and filtering lists of dictionary items." },
        ],
        [
          { title: "Defining Functions in Python", desc: "Understanding parameters, return statements, and reusability." },
          { title: "Arguments and Keyword Parameters", desc: "Passing inputs dynamically into Python scripts." },
          { title: "Return Values & Variables", desc: "Capturing results computed inside Python functions." },
          { title: "Variable Scope in Python", desc: "Differentiating global vs local script boundaries." },
          { title: "String Methods & Formatting", desc: "Using format, split, replace, and f-strings." },
          { title: "Importing Core Modules", desc: "Using built-in libraries like math and random." },
          { title: "Refactoring Scripting Files", desc: "Assembling multiple variables and functions cleanly." },
        ],
        [
          { title: "Relational Spreadsheet Basics", desc: "Familiarizing with tables, rows, columns, and datasets." },
          { title: "Writing SELECT SQL Queries", desc: "Retrieving custom columns and rows from table files." },
          { title: "SQL Filters with WHERE", desc: "Filtering database entries depending on criteria." },
          { title: "SQL Sorting & Limits", desc: "Sorting outputs and limiting rows using ORDER BY and LIMIT." },
          { title: "Aggregation with COUNT & SUM", desc: "Calculating counts and sums over dataset tables." },
          { title: "NoSQL document storage basics", desc: "Comparing table structures with key-value JSON stores." },
          { title: "SQL Query Practice Sheets", desc: "Writing database questions to filter custom tables." },
        ],
        [
          { title: "Introduction to Pandas", desc: "Installing and importing pandas as pd." },
          { title: "Pandas Dataframes & Series", desc: "Understanding rows, columns, and index series objects." },
          { title: "Reading CSV Files into Pandas", desc: "Loading external files into dataframes instantly." },
          { title: "Viewing Dataframe Summaries", desc: "Using head, info, and describe to check table boundaries." },
          { title: "Selecting Columns & Rows", desc: "Filtering tables using simple labels and index positions." },
          { title: "Filtering with Conditions", desc: "Narrowing dataframe rows based on custom value queries." },
          { title: "Pandas Table Load Quiz", desc: "Loading and verifying mock CSV structures in Python." },
        ],
        [
          { title: "Handling Missing Null Values", desc: "Locating null fields and using fillna or dropna." },
          { title: "Converting Data Types", desc: "Fixing text numbers to float formats for calculations." },
          { title: "Adding Calculated Columns", desc: "Creating new columns using math operations on existing cells." },
          { title: "Data Aggregations with Groupby", desc: "Calculating summary stats grouped by categories." },
          { title: "Sorting and Filtering Tables", desc: "Arranging records cleanly by highest metrics." },
          { title: "Merging Multiple Tables", desc: "Joining spreadsheet tables using matching indexes." },
          { title: "Pandas Data Cleaning Review", desc: "Completing a basic data cleaning script." },
        ],
        [
          { title: "Introduction to Matplotlib", desc: "Plotting simple lines and bar charts in Python." },
          { title: "Seaborn for Beautiful Plots", desc: "Creating scatter and distribution charts with simple styling." },
          { title: "Configuring Chart Labels", desc: "Adding title headers, axes labels, and legend blocks." },
          { title: "Analyzing Bar Distributions", desc: "Visualizing counts and shares across categories." },
          { title: "Plotting Scatter Correlations", desc: "Checking if variables correlate across a dataset." },
          { title: "Exporting Plots as Images", desc: "Saving charts to include in portfolio presentations." },
          { title: "Visual Data Storytelling", desc: "Assembling multiple charts to present a data diagnostic." },
        ],
        [
          { title: "Formatting a Data Analyst Resume", desc: "Highlighting analytics projects, Python, and SQL skills." },
          { title: "Creating Data Presentation Slides", desc: "Structuring findings to show to business managers." },
          { title: "STAR Behavioral Methodology", desc: "Answering non-technical questions with clear Situation, Task, Action, Result." },
          { title: "Answering 'Tell Me About Yourself'", desc: "Introducing your background and passion for data analytics." },
          { title: "Data Analyst Buzzwords Review", desc: "A review of major analytical terms and metrics." },
          { title: "Mock Interview Live Practice", desc: "Answering analytical and behavioral questions." },
          { title: "Final Program Assessment Check", desc: "Completing the final review and marking graduation." },
        ],
      ];
    } else {
      themes = [
        "Absolute Fundamentals of Programming",
        "Control Flow & Basic Data Structures",
        "Functions & Modular Coding",
        "Introductory Problem Solving",
        "Essential Tools & Environment",
        "Building Simple Projects",
        "Foundations of Testing & Debugging",
        "Beginner Behavioral Prep & Capstone"
      ];
      dayTemplates = [
        [
          { title: "Introduction to Variables", desc: "Understanding how computers store values using variables." },
          { title: "Primitive Data Types", desc: "Mastering integers, floats, booleans, and strings." },
          { title: "Basic Arithmetic & Operators", desc: "Using math operators (+, -, *, /) and modulus (%) in logic." },
          { title: "Conditionals: The If Statement", desc: "How program execution splits based on boolean conditions." },
          { title: "Logical Operators & Else-If", desc: "Combining conditions with AND (&&), OR (||), and NOT (!)." },
          { title: "Nested Conditionals", desc: "Structuring decision trees cleanly with nested conditionals." },
          { title: "Review & Quick Diagnostic", desc: "A cumulative quiz and coding exercise covering basic conditionals." },
        ],
        [
          { title: "Introduction to Loops", desc: "Why we use loops and the fundamentals of the 'while' loop." },
          { title: "The Mighty 'For' Loop", desc: "Mastering loop boundaries, initialization, and increment steps." },
          { title: "Nested Loops Explained", desc: "How to use nested loops for multidimensional data patterns." },
          { title: "Arrays: Storing Lists of Data", desc: "Introduction to index-based arrays, elements, and length." },
          { title: "Iterating Through Arrays", desc: "Writing loops to read, search, and update array elements." },
          { title: "Introduction to Objects/KeyValue Map", desc: "Grouping properties together using key-value objects." },
          { title: "Arrays & Objects Integration Challenge", desc: "Iterating through an array of objects representing users." },
        ],
        [
          { title: "Defining & Invoking Functions", desc: "How to declare reusable code blocks and invoke them." },
          { title: "Function Parameters & Arguments", desc: "Passing external inputs into functions to change behaviour." },
          { title: "Return Values & Output", desc: "Capturing values calculated inside functions for further use." },
          { title: "Variable Scope: Local vs Global", desc: "Understanding where variables live and when they get garbage collected." },
          { title: "String Manipulation Basics", desc: "Using index, slice, and concat functions to format text." },
          { title: "Higher-Order & Callback Functions", desc: "Passing functions as parameters to other functions." },
          { title: "Week 3 Practical Refactoring", desc: "Refactoring redundant code blocks into neat reusable functions." },
        ],
        [
          { title: "Linear Search Algorithm", desc: "Finding an item in an unsorted list by checking each element one-by-one." },
          { title: "Basic Sorting Concepts", desc: "Understanding bubble sort/selection sort visually and conceptually." },
          { title: "Array Filtering & Mapping", desc: "Using basic list manipulation functions to transform arrays." },
          { title: "Counting Occurrences", desc: "Writing frequency maps to count letters or words in text." },
          { title: "Debugging Simple Logic", desc: "Finding errors in basic programs using systematic steps." },
          { title: "Solving FizzBuzz", desc: "The legendary classic test: learning how to construct optimal logic for multiples." },
          { title: "Cumulative Programming Challenge", desc: "Building a clean, well-tested algorithm for simple data calculation." },
        ],
        [
          { title: "Introduction to Git Version Control", desc: "Understanding repositories, commits, and why we track files." },
          { title: "Working with Git Branches & Pulls", desc: "How programmers collaborate without overwriting each other's code." },
          { title: "What is a Database?", desc: "The absolute basics of tables, rows, columns, and persistent storage." },
          { title: "Writing Your First SELECT Query", desc: "Learning how to query specific information from a database." },
          { title: "Filtering with WHERE Clause", desc: "Narrowing database results using simple filters." },
          { title: "Introduction to Command Line (CLI)", desc: "Essential terminal commands for navigating directories and running scripts." },
          { title: "Environment Configuration Basics", desc: "Setting up development variables and local node setups." },
        ],
        [
          { title: "What is an API & HTTP?", desc: "Understanding GET requests and how frontend talks to servers." },
          { title: "Making Simple Fetch Calls", desc: "Writing asynchronous fetches to retrieve user details from mock APIs." },
          { title: "Introduction to JSON Formats", desc: "Parsing and sending structured data blocks over the network." },
          { title: "Dynamic DOM Manipulation", desc: "How JavaScript updates HTML tags on the screen dynamically." },
          { title: "Handling User Click Events", desc: "Adding interactive event listeners to make pages responsive." },
          { title: "Simple Form Validation Logic", desc: "Validating user text inputs on the frontend before submitting." },
          { title: "API-driven Dashboard Project", desc: "Displaying real-time mocked user cards using dynamic fetch." },
        ],
        [
          { title: "Finding Syntax vs Semantic Errors", desc: "Understanding compilation issues vs runtime logic bugs." },
          { title: "Mastering Console.log Debugging", desc: "Leveraging diagnostic printouts to trace variable states step-by-step." },
          { title: "What is Unit Testing?", desc: "The core concepts of testing specific functions with isolated expectations." },
          { title: "Writing Simple Assertions", desc: "Creating test assertions that verify if code output matches expected." },
          { title: "Common Syntax Pitfalls", desc: "Avoiding undefined errors, off-by-one errors, and infinite loops." },
          { title: "Handling Exceptions with Try-Catch", desc: "Preventing application crashes when unexpected input arrives." },
          { title: "Test-Driven Refinement Challenge", desc: "Writing tests first and completing code to pass them successfully." },
        ],
        [
          { title: "What is a Tech Resume?", desc: "Formatting simple educational/project details clearly for recruiters." },
          { title: "Intro to STAR Interview Method", desc: "How to structure stories using Situation, Task, Action, Result." },
          { title: "Explaining Simple Capstone Projects", desc: "How to confidently talk about your foundational coding exercises." },
          { title: "Answering 'Tell Me About Yourself'", desc: "Pitching your learning path and enthusiasm to hr hiring managers." },
          { title: "Basic Technical Terminology Prep", desc: "A review of major words and definitions used in beginner tech interviews." },
          { title: "Behavioral Case Practice", desc: "Practicing answering collaboration and conflict resolution queries." },
          { title: "Final Program Assessment Check", desc: "A final review of your 8-week path to mark completion." },
        ],
      ];
    }
  } else {
    if (isPM) {
      themes = [
        "Advanced Product Strategy & Moats",
        "High-Impact Product Metrics & Cohorts",
        "Technical Architecture for PM Leaders",
        "Monetization, Pricing & Unit Economics",
        "AI & Generative AI Product Integration",
        "Stakeholder Management & Enterprise PRDs",
        "FAANG-style PM Cases & Guesstimates",
        "Advanced PM Portfolio & Leadership"
      ];
      dayTemplates = [
        [
          { title: "Evaluating Market Trends", desc: "How top product leaders spot and evaluate disruptive opportunities." },
          { title: "Defining Long-term Vision", desc: "Crafting inspiring 3-5 year visions and actionable roadmaps." },
          { title: "Analyzing Competitive Moats", desc: "Evaluating network effects, high switching costs, and scale." },
          { title: "Strategic Frameworks", desc: "Applying rigorous frameworks like SWOT and Porter's Five Forces." },
          { title: "Product-Led Growth (PLG)", desc: "Designing self-serve loops where the product itself drives acquisition." },
          { title: "Managing Product Portfolios", desc: "Balancing core optimizations with speculative high-risk bets." },
          { title: "Executive Pitching", desc: "Defending a new product direction to executive leadership." }
        ],
        [
          { title: "Defining the North Star Metric", desc: "Identifying the single key metric that aligns value to customers." },
          { title: "Building Funnel Analytics", desc: "Tracking drop-offs across registration, checkout, and onboarding." },
          { title: "Cohort Retention Mapping", desc: "Plotting weekly user retention curves to verify product-market fit." },
          { title: "A/B Testing Statistics", desc: "Understanding sample sizes, p-values, and statistical power." },
          { title: "LTV vs CAC Dynamics", desc: "Calculating financial unit economics and customer payback periods." },
          { title: "Diagnosing Metric Degradation", desc: "Debugging why a core KPI dropped suddenly using diagnostic trees." },
          { title: "Growth Hacking Loops", desc: "Designing viral referral loops to double organic user acquisition." }
        ],
        [
          { title: "System Architecture for PMs", desc: "Understanding clients, servers, databases, and network latency." },
          { title: "API Design & Payload Integrations", desc: "How systems communicate using REST, JSON, and webhooks." },
          { title: "Database Performance & Joins", desc: "How slow database queries trigger page loading lag and latency." },
          { title: "Caching Layers & CDNs", desc: "How load balancers, CDNs, and Redis manage high traffic spikes." },
          { title: "Understanding Tech Debt", desc: "Collaborating with engineering to trade off speed vs code stability." },
          { title: "Microservices & Event Systems", desc: "How decoupled architectures scale modern enterprise software." },
          { title: "Technical Integration Review", desc: "Designing API integrations for complex third-party payment services." }
        ],
        [
          { title: "SaaS Subscription Economics", desc: "Understanding MRR, ARR, contraction, and expansion metrics." },
          { title: "Transactional Margins", desc: "Deconstructing unit margins, logistics, and payment processing fees." },
          { title: "Designing Pricing Tiers", desc: "Deploying decoy pricing, usage-based, and value pricing models." },
          { title: "Monetization UX Optimization", desc: "A/B testing checkout layouts to optimize cart conversion rates." },
          { title: "Financial Modeling & Forecasts", desc: "Building basic spreadsheets to forecast revenue based on conversion loops." },
          { title: "Internationalization & Local Pricing", desc: "Adapting price points and payment gateways for global markets." },
          { title: "Monetization Audit Cases", desc: "Spotting opportunities to increase ARPU in consumer apps." }
        ],
        [
          { title: "Discriminative vs Generative ML", desc: "Understanding standard machine learning vs large language models." },
          { title: "Identifying GenAI Use-Cases", desc: "Mapping LLM capabilities to solve actual user problems safely." },
          { title: "RAG & Vector Search", desc: "How feeding custom context to models creates hyper-personalized experiences." },
          { title: "Conversational UI & Prompts", desc: "Managing AI response latency, placeholders, and formatting issues." },
          { title: "AI Quality & Hallucination", desc: "Setting up verification rubrics to score model safety and correctness." },
          { title: "API Cost Management", desc: "Managing token costs and optimizing request volumes." },
          { title: "AI Product Design Challenge", desc: "Designing an AI-powered automated support assistant with cost forecasts." }
        ],
        [
          { title: "Cross-Functional Collaboration", desc: "Aligning Engineering, Design, Sales, Marketing, Legal, and Compliance." },
          { title: "Managing Difficult Stakeholders", desc: "Negotiating feature priorities and resolving roadmap conflicts." },
          { title: "Drafting Comprehensive PRDs", desc: "Writing enterprise-grade PRDs with detailed scale, security, and GTM scopes." },
          { title: "Roadmap Planning & Milestones", desc: "Structuring quarterly roadmaps using themes and objectives." },
          { title: "External Partnerships & APIs", desc: "Assessing third-party vendors and API licensing terms." },
          { title: "Risk Mitigation Planning", desc: "Planning fallback strategies for delayed launches or outages." },
          { title: "PRD Defense Simulation", desc: "Defending a complex PRD against sharp questions from Engineering and Sales." }
        ],
        [
          { title: "Solving Product Sense Prompts", desc: "Structuring answers for 'How would you design a travel app for kids?'" },
          { title: "Product Execution Cases", desc: "Answering 'How would you decide whether to launch Instagram reels?'" },
          { title: "Guesstimate Mechanics", desc: "Estimating market sizes, e.g., daily market size of elevators in Mumbai." },
          { title: "Root Cause Metrics Analysis", desc: "Investigating a 15% drop in ride-sharing rides using segmented trees." },
          { title: "GTM Launch Cases", desc: "Designing Go-To-Market launches for highly competitive markets." },
          { title: "Tradeoffs & Prioritization", desc: "Answering tough tradeoffs under high resource constraints." },
          { title: "Live Guesstimate Presentation", desc: "Answering numerical estimation prompts in front of a panel." }
        ],
        [
          { title: "Refining Your PM Portfolio", desc: "Writing and presenting high-impact product case studies." },
          { title: "Executive PM Resume Writing", desc: "Quantifying leadership, metrics, team scale, and dollar impacts." },
          { title: "STAR Method for Senior PMs", desc: "Structuring behavioral answers with clear executive leadership and scale." },
          { title: "Tackling Advanced Behavioral Prompts", desc: "Answering conflict, failure, pivot, and leadership situations." },
          { title: "Mock PM Product Sense", desc: "Answering complex product design prompts on a call." },
          { title: "Mock PM Execution Call", desc: "Answering analytical metric and root cause prompts." },
          { title: "Final Executive Review", desc: "Completing the final review to mark senior program completion." }
        ]
      ];
    } else if (isFrontend) {
      themes = [
        "Advanced JS, ES6+ & DOM Systems",
        "React Component Architecture & Core Hooks",
        "Advanced React Patterns & Custom Hooks",
        "Modern Styling, Tailwind & Responsive Layouts",
        "Frontend State Management & Sync",
        "Performance Optimization & Lazy Loading",
        "API Integration, GraphQL, and Security",
        "Frontend System Design & Mock Recruiting"
      ];
      dayTemplates = [
        [
          { title: "ES6+ Array Methods", desc: "Mastering map, filter, reduce, and find." },
          { title: "Asynchronous JS & Event Loop", desc: "Understanding callbacks, promises, async/await, and task queues." },
          { title: "Closures & Scope Chain", desc: "Deep dive into variable scopes, closures, and lexical environment." },
          { title: "Advanced DOM Manipulation", desc: "Optimizing DOM selections, fragment builds, and event delegation." },
          { title: "JavaScript Prototype & Classes", desc: "Understanding prototypal inheritance vs modern ES6 classes." },
          { title: "Web Storage & Client Persistence", desc: "Using localStorage, sessionStorage, and IndexedDB safely." },
          { title: "Asynchronous JS Code Diagnostic", desc: "Analyzing complex timing flows and debugging promise chains." },
        ],
        [
          { title: "React Elements vs Components", desc: "Understanding the Virtual DOM, JSX compilation, and rendering." },
          { title: "State & Props Management", desc: "Data flow, state updates, and immutability rules." },
          { title: "useEffect Hook Lifecycle", desc: "Mastering side effects, dependency arrays, and cleanup functions." },
          { title: "Component Reusability", desc: "Designing reusable UI components with flexible props." },
          { title: "React Context API", desc: "Avoiding prop drilling by distributing simple global variables." },
          { title: "Handling Complex Forms in React", desc: "Comparing controlled vs uncontrolled input elements." },
          { title: "React Fundamentals Assessment", desc: "Assembling a clean interactive page with dynamic inputs." },
        ],
        [
          { title: "Creating Custom Hooks", desc: "Extracting repetitive component state logic into reusable hooks." },
          { title: "Optimizing with useMemo & useCallback", desc: "Preventing unnecessary re-renders of heavy functions." },
          { title: "useRef for Direct DOM Access", desc: "Storing persistent values without causing render cycles." },
          { title: "useReducer for Complex State", desc: "Managing multi-action state flows using reducer functions." },
          { title: "React Portal & Overlay Components", desc: "Rendering modals and dropdowns outside parent layout containers." },
          { title: "Component Lifecycle Error Boundaries", desc: "Gracefully recovering from react rendering crashes." },
          { title: "Custom Hook Optimization Practice", desc: "Writing a robust custom debounce or window width tracker." },
        ],
        [
          { title: "Tailwind CSS Layout Grids", desc: "Creating flexbox wrappers and grid modules cleanly." },
          { title: "Mobile-First Responsive Prefixes", desc: "Designing responsive page alignments using sm, md, lg tags." },
          { title: "CSS variables & Tailwind Themes", desc: "Configuring global themes and high contrast text ratios." },
          { title: "CSS Transition & Keyframe Effects", desc: "Enhancing user interactions using responsive animations." },
          { title: "Dynamic Styling in React", desc: "Combining CSS classes cleanly using utility strings like cn()." },
          { title: "Web Accessibility (a11y)", desc: "Ensuring proper screen-reader labels and focus parameters." },
          { title: "Responsive Tailwind Page Build", desc: "Creating a high-fidelity responsive dashboard layout." },
        ],
        [
          { title: "Introduction to Redux Toolkit", desc: "Understanding actions, reducers, store setups, and slices." },
          { title: "Zustand: Lightweight State Store", desc: "Configuring a minimalist high-speed client-side state store." },
          { title: "State Persist Middlewares", desc: "Auto-saving global state variables directly into client storage." },
          { title: "Dynamic Cache Keys", desc: "Caching query answers to prevent redundant server calls." },
          { title: "Handling Shared UI Themes", desc: "Distributing user theme choices across the application structure." },
          { title: "Zustand Actions and Selectors", desc: "Retrieving state keys selectively to prevent render overhead." },
          { title: "Global State Store Build", desc: "Writing a mock cart or user session state manager." },
        ],
        [
          { title: "React Bundle Size Analysis", desc: "Inspecting big imports and utilizing dynamic imports." },
          { title: "React Lazy & Suspense", desc: "Splitting bundle sizes and loading page chunks on demand." },
          { title: "Virtualizing Long Card Feeds", desc: "Rendering only visible list elements to reduce memory loads." },
          { title: "Optimizing Web Fonts & Images", desc: "Compressing images and configuring modern font layouts." },
          { title: "Inspecting Web Vitals Metrics", desc: "Optimizing LCP, FID, and CLS scores for faster load times." },
          { title: "Preventing State Over-Renders", desc: "Trimming effect dependencies and state updates." },
          { title: "Bundle Size Optimization Challenge", desc: "Refactoring a heavy package route into lightweight deferred components." },
        ],
        [
          { title: "Client Fetch with Axios/Fetch", desc: "Setting up request interceptors, headers, and error catching." },
          { title: "Introduction to GraphQL Queries", desc: "Querying precise schema fields using single endpoints." },
          { title: "Securing Frontend Apps (CORS & CSRF)", desc: "Preventing cross-site request forgery and configuring permissions." },
          { title: "Handling Token Expired Resets", desc: "Auto-refreshing JWT auth tokens via request interceptors." },
          { title: "WebSockets for Real-Time UI", desc: "Connecting simple chat widgets to real-time sockets." },
          { title: "Debouncing API Fetch Requests", desc: "Throttling keyup queries to keep server requests optimal." },
          { title: "API-driven Real-Time Panel Build", desc: "Assembling a secure live-updating frontend card deck." },
        ],
        [
          { title: "Frontend System Design Basics", desc: "Planning assets, states, scales, and components for large applications." },
          { title: "Polishing Technical Resumes", desc: "Formatting react, styling, and optimization skills to catch recruiters' eyes." },
          { title: "STAR Communication Methodology", desc: "Drafting interview scripts showing Situation, Task, Action, Result." },
          { title: "Tackling Advanced Behavioral Cases", desc: "Answering difficult questions about teamwork and deadlines." },
          { title: "Mock Technical Interview Live", desc: "Testing react fundamentals and interactive design skills on call." },
          { title: "Mock Behavioral Recruiting HR Call", desc: "Polishing speech delivery, tone, and confidence." },
          { title: "Final Placement Readiness Review", desc: "A final check of your 8-week path to graduate." },
        ],
      ];
    } else if (isBackend) {
      themes = [
        "Advanced JS/TS & Asynchronous Flows",
        "Backend Routing, Express, & Web Server Setup",
        "Database Architecture, JOINs & Query Optimization",
        "API Design: REST, gRPC & GraphQL",
        "Backend Security, JWT, & Input Sanitization",
        "System Architecture: Caching & Load Balancing",
        "Event Queues & Background Task Workers",
        "Cloud Setup, Docker & Backend STAR Practice"
      ];
      dayTemplates = [
        [
          { title: "Advanced Async JS", desc: "Promises, async/await, error propagation, and promise helpers." },
          { title: "JavaScript Event Loop deep-dive", desc: "Understanding call stack, microtask queues, and macrotasks." },
          { title: "Typescript Core Typings", desc: "Interfaces, type unions, generics, and strict configurations." },
          { title: "Error Boundaries in Node.js", desc: "Handling uncaught exceptions and unhandled rejections safely." },
          { title: "Node.js Streams & Buffers", desc: "Reading and writing large datasets without overload." },
          { title: "File System (FS) Async Methods", desc: "Managing file reads and writes programmatically." },
          { title: "Async Javascript Code Diagnostics", desc: "Debugging slow asynchronous code paths." },
        ],
        [
          { title: "Express Server Architecture", desc: "Routing, controller logic, and separation of concerns." },
          { title: "Middleware Functions creation", desc: "Modifying request properties and verifying headers." },
          { title: "Express Router & Controllers", desc: "Structuring endpoints modularly across large apps." },
          { title: "Dynamic URL Parameters", desc: "Retrieving custom resource IDs from URL request paths." },
          { title: "Processing JSON Payloads safely", desc: "Setting up request body size limits and parsers." },
          { title: "Global Error Handling Middleware", desc: "Centralizing error catching and format codes." },
          { title: "Secure Backend Routing assessment", desc: "Creating a modular, error-safe REST endpoint series." },
        ],
        [
          { title: "Relational Schemas & Foreign Keys", desc: "Designing structured spreadsheets with proper connections." },
          { title: "SQL INNER and OUTER JOINs", desc: "Querying multiple connected tables in single commands." },
          { title: "Database Indexing Optimization", desc: "Creating indexes to speed up table searches." },
          { title: "Query Execution Plans analyzer", desc: "Diagnosing slow database reads using EXPLAIN." },
          { title: "Transactions & ACID Safety", desc: "Ensuring database updates succeed or fail together safely." },
          { title: "NoSQL document store comparisons", desc: "Comparing SQL indexing with MongoDB structures." },
          { title: "Database Schema Design Practice", desc: "Writing optimized relational schemas for applications." },
        ],
        [
          { title: "RESTful API Standards", desc: "Mastering proper request methods, paths, and status codes." },
          { title: "Intro to GraphQL Queries", desc: "Retrieving specific fields using structured endpoints." },
          { title: "gRPC & Protocol Buffers", desc: "High-performance server-to-server communication." },
          { title: "API Versioning Protocols", desc: "Safely transitioning from version 1 to version 2." },
          { title: "Dynamic Content Negotiation", desc: "Serving data in JSON, XML, or file formats." },
          { title: "Mocking API Responses in tests", desc: "Testing controller logic with isolated mock inputs." },
          { title: "API Design & Document Assessment", desc: "Writing clean routes with appropriate properties." },
        ],
        [
          { title: "User Auth with Signed JWTs", desc: "Generating and verifying JSON Web Tokens." },
          { title: "Route Guards & Role Permissions", desc: "Preventing unauthorized access to critical routes." },
          { title: "Input Validation (Joi/Zod)", desc: "Verifying input schemas before query execution." },
          { title: "SQL Injection Prevention", desc: "Using parameterized queries to block hacking attempts." },
          { title: "Hashing Passwords with Bcrypt", desc: "Storing passwords safely using salt and hashes." },
          { title: "CORS and Security Headers", desc: "Configuring cross-origin resources and protection headers." },
          { title: "Secure User Authentication build", desc: "Assembling a secure login endpoint flow." },
        ],
        [
          { title: "Horizontal vs Vertical Scaling", desc: "Distributing backend nodes across multiple clusters." },
          { title: "Caching APIs with Redis", desc: "Storing high-frequency static reads in-memory." },
          { title: "Load Balancing with Nginx", desc: "Routing requests evenly to prevent node crashes." },
          { title: "Database Sharding & Replication", desc: "Dividing database sizes across master-slave clusters." },
          { title: "Rate Limiting with Token Buckets", desc: "Throttling API requests to block server overload." },
          { title: "Redis Cache Expirations & TTL", desc: "Preventing stale data using expiry rules." },
          { title: "High-Traffic Optimization Challenge", desc: "Caching and rate-limiting a simulated backend endpoint." },
        ],
        [
          { title: "Message Queues (RabbitMQ/BullMQ)", desc: "Understanding producer-consumer models for background tasks." },
          { title: "Background Worker Processes", desc: "Running heavy operations in isolated background threads." },
          { title: "WebSockets for Live Streaming", desc: "Maintaining open communication sockets with clients." },
          { title: "Publisher-Subscriber (Pub/Sub) Pattern", desc: "Broadcasting system updates across services." },
          { title: "Processing File Uploads async", desc: "Parsing, storing, and compressing file uploads." },
          { title: "Reliability & Job Retries in Queues", desc: "Handling worker failures and retrying jobs safely." },
          { title: "Background Email Notification Build", desc: "Writing a mock queue worker flow." },
        ],
        [
          { title: "Backend System Design Basics", desc: "Planning services, caches, databases, and message routes." },
          { title: "Polishing Technical Resumes", desc: "Highlighting databases, APIs, and optimization skills." },
          { title: "STAR Communication Methodology", desc: "Drafting interview scripts showing Situation, Task, Action, Result." },
          { title: "Tackling Advanced Behavioral Cases", desc: "Answering difficult questions about teamwork and system failures." },
          { title: "Mock Technical Interview Live", desc: "Testing backend and system design skills on call." },
          { title: "Mock Behavioral Recruiting HR Call", desc: "Polishing speech delivery, tone, and confidence." },
          { title: "Final Placement Readiness Review", desc: "A final check of your 8-week path to graduate." },
        ],
      ];
    } else if (isData) {
      themes = [
        "Advanced Python & High-Speed Vector Math",
        "Advanced Data Wrangling & Cleaning with Pandas",
        "Analytical SQL & Window Functions Mastery",
        "Data Visualization & Storytelling Dashboards",
        "Machine Learning Algorithms & Foundations",
        "Model Optimization, Overfitting, & Evaluation",
        "AI Prompts, LLM Integrations, & GenAI Agents",
        "Data Presentation & Data Analyst STAR Prep"
      ];
      dayTemplates = [
        [
          { title: "Python Advanced Comprehensions", desc: "Writing fast, clean list and dictionary comprehensions." },
          { title: "Python Generator Functions", desc: "Creating memory-efficient lazy lists using yield." },
          { title: "NumPy Arrays & Allocation", desc: "How vector math arrays allocate continuous blocks of memory." },
          { title: "Vectorized Operations in NumPy", desc: "Replacing loops with high-speed mathematical operations." },
          { title: "Matrix Math & Dot Products", desc: "Multiplying, reshaping, and manipulating grid datasets." },
          { title: "Advanced Error Handling in Scripts", desc: "Catching custom exceptions during dataset loads." },
          { title: "Vectorized Python Performance Challenge", desc: "Replacing a slow python loop with optimized NumPy code." },
        ],
        [
          { title: "Pandas Indexing & Selection", desc: "Mastering loc, iloc, and complex condition indexing." },
          { title: "Handling Duplicates & Typos", desc: "Detecting anomalies, cleaning labels, and dropping records." },
          { title: "Missing Data Strategies", desc: "Imputing null values using mean/median or interpolations." },
          { title: "Datetime Columns parsing", desc: "Parsing timelines, sorting records, and calculating intervals." },
          { title: "Pandas Groupby Aggregations", desc: "Computing standard stats grouped by multiple categories." },
          { title: "Merging Table Spreadsheets", desc: "Using inner, outer, left, and right joins on dataframes." },
          { title: "Dataset Wrangling assessment", desc: "Writing an end-to-end data cleanup and aggregation script." },
        ],
        [
          { title: "Relational Tables & Indexing", desc: "Relational structures and how spreadsheet tables link." },
          { title: "SQL JOINs Mastery", desc: "Joining multiple sheets using matching keys in SQL queries." },
          { title: "SQL GROUP BY & HAVING", desc: "Aggregating metrics and filtering groups cleanly." },
          { title: "SQL Window Functions", desc: "Computing running totals, ranks, and sliding aggregations." },
          { title: "SQL Common Table Expressions (CTEs)", desc: "Organizing complex subqueries using elegant WITH blocks." },
          { title: "Database Query Optimizations", desc: "Creating indexes to speed up analytical JOIN queries." },
          { title: "Analytical SQL Query Assessment", desc: "Writing CTEs to extract customer lifetime statistics." },
        ],
        [
          { title: "Matplotlib Customizations", desc: "Configuring axes grids, lines, ticks, and figure outputs." },
          { title: "Seaborn Multi-plots", desc: "Creating distribution grids and categorical scatter plots." },
          { title: "Data Visualization Best Practices", desc: "Selecting the right charts to show trends vs comparisons." },
          { title: "Data Storytelling Principles", desc: "Drafting headlines and highlighting key stats cleanly." },
          { title: "Interactive Dashboards (Streamlit)", desc: "Building simple interactive web dashboards in pure Python." },
          { title: "Presenting Anomalies & Outliers", desc: "Using boxplots and scatter plots to display anomalies." },
          { title: "GenAI Dashboard Project Build", desc: "Creating a simple web application that updates plots dynamically." },
        ],
        [
          { title: "Linear & Logistic Regression", desc: "Understanding weights, intercepts, and cost functions." },
          { title: "Decision Trees & Entropy", desc: "How nodes split datasets based on metrics." },
          { title: "K-Nearest Neighbors (KNN)", desc: "Classifying data elements based on spatial proximity." },
          { title: "Unsupervised K-Means Clustering", desc: "Grouping similar records into clean clusters." },
          { title: "Features Engineering Basics", desc: "Scaling data columns and converting categorical labels." },
          { title: "Machine Learning Math Essentials", desc: "Familiarizing with basic derivatives and probabilities." },
          { title: "Scikit-Learn Model Build", desc: "Training a basic classifier on structured customer data." },
        ],
        [
          { title: "Splitting Train/Test Datasets", desc: "Preventing model cheating using separate validation folds." },
          { title: "Overfitting vs Underfitting", desc: "Managing model complexity and regularization controls." },
          { title: "Evaluating Classification (Precision, Recall)", desc: "Differentiating accuracy, recall, and F1 scores." },
          { title: "ROC Curve & AUC Metrics", desc: "Evaluating classifier limits at different thresholds." },
          { title: "Hyperparameter Optimization", desc: "Using grid search to discover the best parameters." },
          { title: "Cross-Validation Techniques", desc: "Running K-Fold partitions to verify score stability." },
          { title: "Machine Learning Model Evaluation", desc: "Measuring and optimizing classifier accuracy metrics." },
        ],
        [
          { title: "What is Generative AI?", desc: "Differentiating discriminative machine learning vs LLM tokens." },
          { title: "Prompt Optimization Techniques", desc: "Writing context-rich prompt inputs for reliable AI replies." },
          { title: "Retrieval-Augmented Generation (RAG)", desc: "Feeding custom texts to LLMs to get grounded answers." },
          { title: "Vector Databases Overview", desc: "Storing text embeddings for fast context-based lookups." },
          { title: "GenAI Coding Agents", desc: "Understanding how AI models execute actions via function tools." },
          { title: "AI Bias and Privacy", desc: "Blocking sensitive data uploads and managing model risks." },
          { title: "GenAI Sentiment Scraper Build", desc: "Using AI API inputs to categorize text reviews." },
        ],
        [
          { title: "Formatting a Data Analyst Resume", desc: "Highlighting Python, SQL, and modeling achievements." },
          { title: "Creating Data Presentation Slides", desc: "Structuring findings to show to business managers." },
          { title: "STAR Behavioral Methodology", desc: "Answering non-technical questions with clear Situation, Task, Action, Result." },
          { title: "Answering 'Tell Me About Yourself'", desc: "Introducing your background and passion for data analytics." },
          { title: "Data Analyst Buzzwords Review", desc: "A review of major analytical terms and metrics." },
          { title: "Mock Interview Live Practice", desc: "Answering analytical and behavioral questions." },
          { title: "Final Program Assessment Check", desc: "Completing the final review and marking graduation." },
        ],
      ];
    } else {
      themes = [
        "Foundational DSA & Space/Time Complexity",
        "Essential Data Structures & Problem Solving",
        "Advanced Algorithms & High-Performance Logic",
        "Core Database Queries & SQL Optimization",
        "Introduction to System Design & API Services",
        "Real-World Backend Architecture & Security",
        "Frontend Integration, REST & Mock Assessments",
        "Behavioral STAR Interview Prep & Career Strategy"
      ];
      dayTemplates = [
        [
          { title: "Understanding Big O Notation", desc: "Analyzing time and space complexity with absolute precision." },
          { title: "Array Operations & Memory Mapping", desc: "How arrays are allocated and indexed under the hood." },
          { title: "Optimizing Linear Search Loops", desc: "Mastering single-pass search algorithms and optimization." },
          { title: "Binary Search Implementation", desc: "Dividing search space logarithmic scale in sorted lists." },
          { title: "Two Pointer Technique Basics", desc: "Replacing O(N^2) loops with elegant O(N) dual cursor scans." },
          { title: "Sliding Window Core Logic", desc: "Efficiently tracking sub-segments of lists or sequences." },
          { title: "Time Complexity Code Evaluation", desc: "Evaluating code loops and optimizing slow performance paths." },
        ],
        [
          { title: "Introduction to Linked Lists", desc: "Singly and doubly linked lists creation and pointer routing." },
          { title: "Stacks & Queues: LIFO vs FIFO", desc: "Understanding abstract data types and real-world event queuing." },
          { title: "Hash Maps & Fast Lookups", desc: "Using hash tables to unlock O(1) retrieval speeds." },
          { title: "Binary Trees & Node Traversals", desc: "DFS and BFS traversal strategies (preorder, inorder, postorder)." },
          { title: "Binary Search Trees (BST)", desc: "Understanding insertion, searching, and height-balanced properties." },
          { title: "Recursion & Backtracking Basics", desc: "Breaking problems into sub-problems and managing recursive call stacks." },
          { title: "Sorting Algorithms Optimization", desc: "Comparing merge sort, quicksort, and built-in JavaScript sort mechanisms." },
        ],
        [
          { title: "Graph Node Representation", desc: "Using adjacency lists and matrixes to represent networks." },
          { title: "Graph Search: Breadth-First-Search", desc: "Shortest path discovery using Queue-based BFS traversal." },
          { title: "Graph Search: Depth-First-Search", desc: "Deep level paths and topological sorting using DFS." },
          { title: "Dynamic Programming: Memoization", desc: "Saving overlapping sub-problem calculations to boost speed." },
          { title: "Dynamic Programming: Tabulation", desc: "Iteratively building solutions bottom-up to prevent memory errors." },
          { title: "Greedy Algorithms and Decisions", desc: "Locally optimal choices that lead to globally optimal solutions." },
          { title: "Advanced Problem-Solving Review", desc: "Practicing complex combined structures under mock exam pressure." },
        ],
        [
          { title: "Relational Database Basics", desc: "Foreign keys, schemas, and relational database management systems." },
          { title: "SQL SELECT & JOINs Mastery", desc: "Joining tables (INNER, LEFT, RIGHT, FULL) to construct clean reports." },
          { title: "SQL Aggregation & Grouping", desc: "Using COUNT, SUM, AVG and HAVING clauses to analyze business metrics." },
          { title: "Indexing & Query Execution Plans", desc: "Diagnosing slow database queries and using indexes for instant reads." },
          { title: "Non-Relational NoSQL Databases", desc: "Comparing document-based storage (MongoDB/Firestore) vs relational." },
          { title: "Transactions & ACID Properties", desc: "Ensuring secure, reliable, atomic operations in financial or booking apps." },
          { title: "Database Schema Design Case", desc: "Designing a robust database blueprint for an e-commerce platform." },
        ],
        [
          { title: "What is System Design?", desc: "Core principles of horizontal scaling, latency, and fault tolerance." },
          { title: "HTTP Requests, REST, & RPC", desc: "Comparing RESTful API structures, JSON communication, and gRPC." },
          { title: "Load Balancers & Reverse Proxies", desc: "Distributing user traffic evenly across a cluster of server nodes." },
          { title: "Caching Layers with Redis", desc: "Preventing heavy database hits by caching high-frequency static reads." },
          { title: "Microservices vs Monoliths", desc: "Decoupling complex monolithic systems into modular microservices." },
          { title: "Content Delivery Networks (CDNs)", desc: "Serving media and assets closest to users to minimize latency." },
          { title: "API Gateway & Traffic Throttling", desc: "Protecting servers from high load using rate-limiting and token buckets." },
        ],
        [
          { title: "Backend Web Server Creation", desc: "Configuring request paths, body parsers, and controllers in Express." },
          { title: "JWT-based User Authentication", desc: "Securing routes using signed state-less JSON Web Tokens." },
          { title: "Securing APIs against OWASP Risks", desc: "Sanitizing user inputs, preventing SQL injections, and CORS setup." },
          { title: "Asynchronous Message Queues", desc: "Handling heavy, slow tasks (emailing, report generation) in the background." },
          { title: "Connecting Servers to Databases", desc: "Using Object Relational Mappers (ORMs) like Drizzle or Prisma." },
          { title: "Logging and Error Tracking", desc: "Capturing errors, debugging stack traces, and monitoring API latency." },
          { title: "Full-Stack Mock Job Assessment", desc: "A rigorous 45-minute sprint building a secure, working back-end API." },
        ],
        [
          { title: "Frontend Architecture & Vite", desc: "Vite, fast compilation, client routing, and page transitions." },
          { title: "React Hooks & State Management", desc: "Managing global app state without causing performance bottlenecks." },
          { title: "Tailwind CSS & Responsive Layouts", desc: "Building mobile-first, high-fidelity responsive dashboard grids." },
          { title: "API Proxying & Frontend Fetch", desc: "Consuming REST endpoints safely and handling client side loading states." },
          { title: "Automated Testing: Jest & Cypress", desc: "Writing unit tests and integration tests to verify critical paths." },
          { title: "Continuous Integration (CI/CD) pipelines", desc: "Automating builds, testing, and production deploys on commits." },
          { title: "Mock Assessment Performance Review", desc: "Correcting common frontend-backend connection errors and edge cases." },
        ],
        [
          { title: "Polishing Technical Resumes", desc: "Highlighting high-impact projects, tech stack, metrics, and achievements." },
          { title: "STAR Methodology Mastery", desc: "Drafting 5-part behavioral answers (Situation, Task, Action, Result, Learn)." },
          { title: "Handling Brainteasers & Estimation", desc: "Answering complex analytical business cases or estimation problems." },
          { title: "Tackling Hard Behavioral Prompts", desc: "Practicing conflict resolution, dealing with failure, and teamwork questions." },
          { title: "Mock HR Screening Simulation", desc: "Refining verbal delivery, pace, and energy for recruiter calls." },
          { title: "Placement Strategy & Job Hunting", desc: "Negotiating offers, cold outreach tactics, and building LinkedIn authority." },
          { title: "Final Placement Readiness Test", desc: "A cumulative mock review and scorecard to complete your journey." },
        ],
      ];
    }
  }

  for (let w = 1; w <= 8; w++) {
    const days: any[] = [];
    const dayTplList = dayTemplates[w - 1] || [];
    for (let d = 1; d <= 7; d++) {
      const dayIdx = (w - 1) * 7 + d;
      const tpl = dayTplList[d - 1] || { title: `Concepts Day ${dayIdx}`, desc: `Placement preparation module and coding practice.` };
      days.push({
        dayNumber: dayIdx,
        title: tpl.title,
        description: tpl.desc
      });
    }
    weeks.push({
      weekNumber: w,
      theme: themes[w - 1] || `Advanced Topic Practice - Week ${w}`,
      days
    });
  }

  return {
    hireabilityScore,
    radarScores,
    companyMatches,
    skillGaps,
    weeks
  };
}

function validateAndHealResumeAnalysis(data: any, name: string, targetRole: string, isAbsoluteBeginner: boolean): any {
  // Ensure we have a valid object
  if (!data || typeof data !== "object") {
    return getFallbackResumeAnalysis(name, targetRole, isAbsoluteBeginner);
  }

  // 1. Ensure basic fields exist and are of correct types
  if (typeof data.hireabilityScore !== "number" || isNaN(data.hireabilityScore)) {
    data.hireabilityScore = isAbsoluteBeginner ? 32 : 68;
  }
  data.hireabilityScore = Math.min(100, Math.max(0, data.hireabilityScore));

  // 2. Validate radarScores
  if (!data.radarScores || typeof data.radarScores !== "object") {
    data.radarScores = isAbsoluteBeginner 
      ? { dsa: 20, business: 35, communication: 65, resume: 40 }
      : { dsa: 65, business: 70, communication: 75, resume: 60 };
  } else {
    const keys = ["dsa", "business", "communication", "resume"];
    for (const key of keys) {
      if (typeof data.radarScores[key] !== "number" || isNaN(data.radarScores[key])) {
        data.radarScores[key] = isAbsoluteBeginner ? 30 : 65;
      }
      data.radarScores[key] = Math.min(100, Math.max(0, data.radarScores[key]));
    }
  }

  // 3. Validate companyMatches
  if (!Array.isArray(data.companyMatches) || data.companyMatches.length === 0) {
    data.companyMatches = isAbsoluteBeginner 
      ? ["TCS", "Infosys", "Wipro"]
      : ["Razorpay", "Swiggy", "Zomato"];
  } else {
    data.companyMatches = data.companyMatches.map((c: any) => typeof c === "string" ? c : "Tech Corp").slice(0, 3);
    while (data.companyMatches.length < 3) {
      data.companyMatches.push("TCS");
    }
  }

  // 4. Validate skillGaps
  if (!Array.isArray(data.skillGaps) || data.skillGaps.length === 0) {
    data.skillGaps = [
      {
        skill: isAbsoluteBeginner ? "Programming Fundamentals" : "Advanced Scalability",
        gap: `Lacks comprehensive structure for ${targetRole} challenges.`,
        fix: "Work through the step-by-step Pathfinder daily curriculum modules."
      }
    ];
  } else {
    data.skillGaps = data.skillGaps.map((item: any) => {
      if (!item || typeof item !== "object") {
        return {
          skill: "Key Skill Foundation",
          gap: "Lacks core depth in standard practices.",
          fix: "Utilize mentor sessions and interactive practice exercises."
        };
      }
      return {
        skill: typeof item.skill === "string" ? item.skill : "Technical skill",
        gap: typeof item.gap === "string" ? item.gap : "Lacks specialized placement preparation.",
        fix: typeof item.fix === "string" ? item.fix : "Practice curated daily challenges on the hub."
      };
    });
  }

  // 5. Validate weeks structure (MUST be exactly 8 weeks, with exactly 7 days each, numbered 1 to 56)
  if (!Array.isArray(data.weeks) || data.weeks.length === 0) {
    const fallback = getFallbackResumeAnalysis(name, targetRole, isAbsoluteBeginner);
    data.weeks = fallback.weeks;
  } else {
    let allGeneratedDays: any[] = [];
    for (const w of data.weeks) {
      if (w && Array.isArray(w.days)) {
        for (const d of w.days) {
          if (d && typeof d === "object") {
            allGeneratedDays.push(d);
          }
        }
      }
    }

    allGeneratedDays.sort((a, b) => {
      const numA = typeof a.dayNumber === "number" ? a.dayNumber : 0;
      const numB = typeof b.dayNumber === "number" ? b.dayNumber : 0;
      return numA - numB;
    });

    const roleLower = targetRole.toLowerCase();
    const isPM = roleLower.includes("product") || roleLower.includes("pm") || roleLower.includes("management") || roleLower.includes("manager");
    const isData = roleLower.includes("data") || roleLower.includes("ml") || roleLower.includes("machine") || roleLower.includes("analyst") || roleLower.includes("ai") || roleLower.includes("python") || roleLower.includes("science");

    const defaultThemes = [
      "Foundational Diagnostics & Syntax Core",
      "Essential Operations & Modular Flow",
      "Key Platform Paradigms & Data Stores",
      "System Optimization & Client Interaction",
      "Enterprise Frameworks & Architectural Styles",
      "Advanced Problem Solving & Code Audit",
      "Collaborative Development & Placement Simulation",
      "Strategic Placement Prep & Mock Interview Clearance"
    ];

    const finalizedDays: any[] = [];
    for (let dayIdx = 1; dayIdx <= 56; dayIdx++) {
      let existingDay = allGeneratedDays.find(d => d.dayNumber === dayIdx) || allGeneratedDays[dayIdx - 1];
      
      let title = "";
      let description = "";

      if (existingDay && typeof existingDay.title === "string" && existingDay.title.trim().length > 0) {
        title = existingDay.title;
        description = typeof existingDay.description === "string" ? existingDay.description : `Master the fundamental placement challenges of day ${dayIdx} in detail.`;
      } else {
        if (isPM) {
          title = `Day ${dayIdx}: PM Case Method - Part ${dayIdx % 7 + 1}`;
          description = `Understand specific product lifecycle, business case design, and user journey optimization scenario for day ${dayIdx}.`;
        } else if (isData) {
          title = `Day ${dayIdx}: Data Analysis Method - Part ${dayIdx % 7 + 1}`;
          description = `Develop deep analytics workflows, query optimization skills, or dataset modeling strategies for day ${dayIdx}.`;
        } else {
          title = `Day ${dayIdx}: Key Software Engineering Concept - Part ${dayIdx % 7 + 1}`;
          description = `Focus on specific memory management, data structure usage, or API connection fundamentals for day ${dayIdx}.`;
        }
      }

      finalizedDays.push({
        dayNumber: dayIdx,
        title: title,
        description: description
      });
    }

    const finalizedWeeks: any[] = [];
    for (let wNum = 1; wNum <= 8; wNum++) {
      const originalWeek = data.weeks.find((wk: any) => wk && wk.weekNumber === wNum);
      const theme = originalWeek && typeof originalWeek.theme === "string" && originalWeek.theme.trim().length > 0
        ? originalWeek.theme
        : defaultThemes[wNum - 1];

      const startDayIdx = (wNum - 1) * 7;
      const weekDays = finalizedDays.slice(startDayIdx, startDayIdx + 7);

      finalizedWeeks.push({
        weekNumber: wNum,
        theme: theme,
        days: weekDays
      });
    }

    data.weeks = finalizedWeeks;
  }

  return data;
}

function getFallbackDayDetails(dayNumber: number, title: string, targetRole: string, studentLevel: string) {
  const isBeginner = studentLevel?.toLowerCase().includes("novice") || studentLevel?.toLowerCase().includes("beginner");
  const roleLower = (targetRole || "").toLowerCase();
  
  const isPM = roleLower.includes("product") || roleLower.includes("pm") || roleLower.includes("management") || roleLower.includes("manager");
  const isFrontend = !isPM && (roleLower.includes("front") || roleLower.includes("react") || roleLower.includes("web") || roleLower.includes("ui") || roleLower.includes("html") || roleLower.includes("css"));
  const isBackend = !isPM && (roleLower.includes("back") || roleLower.includes("node") || roleLower.includes("api") || roleLower.includes("system") || roleLower.includes("server") || roleLower.includes("java") || roleLower.includes("go") || roleLower.includes("c#") || roleLower.includes("net"));
  const isData = !isPM && (roleLower.includes("data") || roleLower.includes("ml") || roleLower.includes("machine") || roleLower.includes("analyst") || roleLower.includes("ai") || roleLower.includes("python") || roleLower.includes("science"));

  let p1Type = "coding";
  let p1Title = "";
  let p1Instruction = "";
  let p1Initial = "";
  let p1Solution = "";
  let p1TestCases: any[] = [];

  let p2Type = "bi";
  let p2Title = "";
  let p2Instruction = "";
  let p2Initial = "";
  let p2Solution = "";

  if (isPM) {
    p1Type = "bi";
    p2Type = "bi";
    if (isBeginner) {
      p1Title = "UI Usability: Simple Wireframe Layout Evaluation";
      p1Instruction = `Review a simple mobile checkout screen containing 6 input fields (Name, Email, Card, Expiry, CVV, Billing Address). Suggest 3 immediate UX optimizations to reduce cart abandonment. Explain in 3-4 sentences.`;
      p1Initial = `1. Optimization 1: ...\n2. Optimization 2: ...\n3. Optimization 3: ...`;
      p1Solution = `1. Autocomplete fields: Pre-fill Name and Email if user is logged in.\n2. Inline validation: Highlight formatting errors in real-time instead of after clicking 'Submit'.\n3. 1-click checkout: Save card tokens securely for returning users.`;

      p2Title = "Product Metrics: Define Success for a Food Delivery App";
      p2Instruction = `Identify the single most critical North Star Metric for a food delivery platform (like Swiggy or Zomato) from the customer's perspective. Suggest 2 secondary metrics. Write at least 3 sentences.`;
      p2Initial = `North Star Metric: ...\nSecondary Metrics:\n1. ...\n2. ...`;
      p2Solution = `The North Star Metric is 'Completed Orders per active user per month'. Secondary metrics are: Average delivery time, and Order cancellation rate.`;
    } else {
      p1Title = "Product Sense Case Study: Launching Instagram Reels for Seniors";
      p1Instruction = `Design a version of Instagram Reels optimized for senior citizens (ages 65+). Identify their top 2 pain points, and suggest 2 custom features with metric goals. Write at least 4 sentences.`;
      p1Initial = `Pain Points:\n1. ...\n2. ...\n\nProposed Features:\n1. ...\n2. ...\n\nMetric Goals:\n...`;
      p1Solution = `Pain points: 1. Small typography/icons, 2. Overwhelming interface clutter. Proposed features: 1. Easy mode with simplified layout, 2. Voice-controlled reel browsing. Metric goals: Increase daily active users (DAU) and average session duration for age cohort 65+.`;

      p2Title = "Product Metrics & Execution Case Study: Drop in Signups Diagnostic";
      p2Instruction = `You are the PM for a ride-sharing app. Daily driver signups have dropped by 15% week-over-week. Explain how you would systematically diagnose this root cause. Outline your 4-step diagnostic framework. Write at least 4 sentences.`;
      p2Initial = `Step 1 (Internal vs External): ...\nStep 2 (Funnel segmentation): ...\nStep 3 (Geographic/Platform splits): ...\nStep 4 (External factors): ...`;
      p2Solution = `1. Verify tracking instrumentation (check for analytics bugs). 2. Segment by funnel steps (check if drop is at background verification vs registration form). 3. Segment by platforms (iOS vs Android app updates) and geography. 4. Check external factors (new competitor incentive campaigns or government regulation changes).`;
    }
  } else if (isFrontend) {
    if (isBeginner) {
      p1Title = "UI Formatting: Simple Rupee Symbol Parser";
      p1Instruction = `Write a function named 'formatPrice' that accepts a parameter 'price' (a number).
It should return a formatted string with the Rupee symbol prefixed (e.g. '₹99'). If price is negative or not a number, return '₹0'.`;
      p1Initial = `function formatPrice(price) {\n  // Write your beginner-friendly frontend code here\n  \n}`;
      p1Solution = `function formatPrice(price) {\n  if (typeof price !== 'number' || price < 0 || isNaN(price)) {\n    return '₹0';\n  }\n  return '₹' + price;\n}`;
      p1TestCases = [
        { input: "99", expected: "'₹99'" },
        { input: "-5", expected: "'₹0'" }
      ];

      p2Title = "UI Component Structure: let vs const";
      p2Instruction = `Explain in your own words why React/Frontend developers prefer declaring state values with 'const' (for state setter hook arrays) and when 'let' should be used instead. Write at least 2 sentences.`;
      p2Initial = `In frontend web apps, we use const because...`;
      p2Solution = `We use 'const' to declare variables that reference values that should not be directly reassigned, which prevents accidental mutation of states or element references. We use 'let' for loop index variables, toggle states, or counters that need direct re-assignment within local scope.`;
    } else {
      p1Title = "Frontend String Utility: Get User Initials";
      p1Instruction = `Write an optimized function named 'getInitials' that takes a user's full name (e.g. 'John Doe') and returns their capitalized initials ('JD'). If empty or invalid, return '??'.`;
      p1Initial = `function getInitials(name) {\n  // Optimize to handle spaces and empty states\n  \n}`;
      p1Solution = `function getInitials(name) {\n  if (!name || typeof name !== 'string') return '??';\n  const parts = name.trim().split(/\\s+/);\n  if (parts.length === 0 || parts[0] === '') return '??';\n  if (parts.length === 1) return parts[0].substring(0, 1).toUpperCase();\n  const first = parts[0].substring(0,1);\n  const last = parts[parts.length - 1].substring(0,1);\n  return (first + last).toUpperCase();\n}`;
      p1TestCases = [
        { input: "'John Doe'", expected: "'JD'" },
        { input: "'  Single '", expected: "'S'" }
      ];

      p2Title = "Frontend System Design Case Study";
      p2Instruction = `Explain how you would optimize a highly dynamic React list component containing 5,000 product cards where users experience lag during scrolling and search filtering. Detail your rendering and asset strategy.`;
      p2Initial = `To resolve scrolling lag, I would...`;
      p2Solution = `I would implement Virtual Windowing (using libraries like react-window) so only visible items are rendered in the DOM. Secondly, I would debounce the search input (e.g., 300ms delay) to prevent redundant filter recalculations on every keystroke, and wrap list items in React.memo to prevent unnecessary re-renders of cards whose props haven't changed.`;
    }
  } else if (isBackend) {
    if (isBeginner) {
      p1Title = "Access Controller: Simple Server Role Check";
      p1Instruction = `Write a function named 'isAllowedAccess' that accepts a string parameter 'userRole'.
If userRole is equal to 'admin' or 'manager', return true. Otherwise, return false.`;
      p1Initial = `function isAllowedAccess(userRole) {\n  // Write your conditional server guard here\n  \n}`;
      p1Solution = `function isAllowedAccess(userRole) {\n  if (userRole === 'admin' || userRole === 'manager') {\n    return true;\n  }\n  return false;\n}`;
      p1TestCases = [
        { input: "'admin'", expected: "true" },
        { input: "'guest'", expected: "false" }
      ];

      p2Title = "Web Protocol: GET vs POST Requests";
      p2Instruction = `Explain the difference between an HTTP GET request and an HTTP POST request. When would you use each when building a secure login database?`;
      p2Initial = `I would use GET when... and POST when...`;
      p2Solution = `GET is used to retrieve data from a server and appends parameters to the URL string (insecure for sensitive info). POST is used to submit or write new resource data to the server, packing parameters inside the request body, which is required for secure authentication or sending credit credentials.`;
    } else {
      p1Title = "Backend Authentication: Parse Bearer Token Header";
      p1Instruction = `Write a function named 'parseBearerToken' that extracts the raw token from an HTTP Authorization header string (e.g., 'Bearer abc123xyz'). If not structured correctly, return null.`;
      p1Initial = `function parseBearerToken(headerString) {\n  // Extract raw string after Bearer prefix\n  \n}`;
      p1Solution = `function parseBearerToken(headerString) {\n  if (!headerString || typeof headerString !== 'string') return null;\n  const parts = headerString.trim().split(/\\s+/);\n  if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {\n    return parts[1];\n  }\n  return null;\n}`;
      p1TestCases = [
        { input: "'Bearer secretJWTToken'", expected: "'secretJWTToken'" },
        { input: "'InsecureTokenHeader'", expected: "null" }
      ];

      p2Title = "Backend System Design: Database Optimization & Indexing";
      p2Instruction = `Explain how you would optimize a slow SELECT query hitting a 'transactions' table with 10 million rows, which joins a 'users' table on 'user_id' and filters by 'created_at'.`;
      p2Initial = `To optimize this query, I would...`;
      p2Solution = `I would analyze the query execution plan using EXPLAIN to spot table scans. Then, I would create a composite index on ('user_id', 'created_at') inside the transactions table. I would also verify that foreign key relationships are indexed, limit the returned fields instead of using SELECT *, and implement pagination (LIMIT/OFFSET or cursor-based) to load records incrementally.`;
    }
  } else if (isData) {
    if (isBeginner) {
      p1Title = "Analytics Math: Array Mean Calculator";
      p1Instruction = `Write a function named 'calculateMean' that accepts an array of numbers and returns its average value. If the array is empty, return 0.`;
      p1Initial = `function calculateMean(arr) {\n  // Calculate simple analytics average\n  \n}`;
      p1Solution = `function calculateMean(arr) {\n  if (!arr || arr.length === 0) return 0;\n  let sum = 0;\n  for (let i = 0; i < arr.length; i++) {\n    sum += arr[i];\n  }\n  return sum / arr.length;\n}`;
      p1TestCases = [
        { input: "[10, 20, 30]", expected: "20" },
        { input: "[]", expected: "0" }
      ];

      p2Title = "Data Structure: Table Rows and Columns";
      p2Instruction = `Describe in your own words what database rows and columns represent. Give a simple retail store analogy for both.`;
      p2Initial = `Rows are like... and columns are like...`;
      p2Solution = `Rows represent individual unique records or items (like single physical receipts generated at a register), while columns represent specific attributes or metrics recorded for every single item (such as transaction date, customer name, price, or product category).`;
    } else {
      p1Title = "Machine Learning Metrics: Mean Squared Error";
      p1Instruction = `Write a function named 'computeMSE' that accepts two equal-length arrays of numbers: 'predictions' and 'actuals'. Return the Mean Squared Error (MSE) value. If arrays are empty or lengths mismatch, return 0.`;
      p1Initial = `function computeMSE(predictions, actuals) {\n  // Compute sum of squared differences divided by N\n  \n}`;
      p1Solution = `function computeMSE(predictions, actuals) {\n  if (!predictions || !actuals || predictions.length === 0 || predictions.length !== actuals.length) return 0;\n  let sqDiffSum = 0;\n  const N = predictions.length;\n  for (let i = 0; i < N; i++) {\n    const diff = predictions[i] - actuals[i];\n    sqDiffSum += diff * diff;\n  }\n  return sqDiffSum / N;\n}`;
      p1TestCases = [
        { input: "[2.5, 3.0], [2.0, 4.0]", expected: "0.625" },
        { input: "[], []", expected: "0" }
      ];

      p2Title = "Machine Learning Data Preprocessing Pipeline";
      p2Instruction = `Explain how you would handle missing values (NaNs) and scale high-variance numerical features in a dataset before feeding them to a regression model.`;
      p2Initial = `First, I would handle missing values by... and scale by...`;
      p2Solution = `For missing values, I would apply column-wise median imputation for numerical columns to avoid outlier bias, or drop columns with >50% nulls. For high-variance numerical values, I would apply Standard Scaling (z-score normalization) to translate them to a zero mean and unit variance. This ensures gradient descent algorithms converge rapidly without being dominated by large magnitude columns.`;
    }
  } else {
    // Default/General
    if (isBeginner) {
      p1Title = "Writing a Safe Variable Check";
      p1Instruction = `Write a function named 'checkAge' that accepts a parameter 'age' (a number).
If the age is 18 or greater, return 'Eligible for placement'. Otherwise, return 'Study harder'.`;
      p1Initial = `function checkAge(age) {\n  // Write your beginner friendly code here\n  \n}`;
      p1Solution = `function checkAge(age) {\n  if (age >= 18) {\n    return 'Eligible for placement';\n  } else {\n    return 'Study harder';\n  }\n}`;
      p1TestCases = [
        { input: "18", expected: "'Eligible for placement'" },
        { input: "15", expected: "'Study harder'" }
      ];

      p2Title = "Describe the Purpose of Variables";
      p2Instruction = `Explain in your own words why we need variables in programming. What real-world analogical object represents a variable? Type at least 2 sentences.`;
      p2Initial = `I think variables are useful because...`;
      p2Solution = `A variable acts like a labelled storage box in a warehouse. It stores a value so that we can easily find, read, and change it later inside our program.`;
    } else {
      p1Title = "Write an Optimized Solution";
      p1Instruction = `Write a function named 'findMax' that accepts an array of numbers and returns the largest number. If the array is empty, return null.`;
      p1Initial = `function findMax(arr) {\n  // Write optimized linear search code here\n  \n}`;
      p1Solution = `function findMax(arr) {\n  if (!arr || arr.length === 0) return null;\n  let max = arr[0];\n  for (let i = 1; i < arr.length; i++) {\n    if (arr[i] > max) max = arr[i];\n  }\n  return max;\n}`;
      p1TestCases = [
        { input: "[1, 5, 3]", expected: "5" },
        { input: "[-10, 0, -2]", expected: "0" }
      ];

      p2Title = "Design Case Study Scenario";
      p2Instruction = `Explain how you would reduce API latency when serving high-frequency static catalog items. Describe your caching architecture strategy.`;
      p2Initial = `To optimize latency, I would design a system with...`;
      p2Solution = `I would place an in-memory caching layer like Redis in front of our database. When a client requests catalog items, the API checks Redis first. If it's a hit, the cached response is returned in <5ms. If it's a miss, the API fetches from PostgreSQL, caches the result in Redis with an appropriate TTL (e.g. 1 hour), and returns it.`;
    }
  }

  const realWorldAnalogy = `🌍 **Real-World Analogy:** Think of "${title}" like organizing your tools or spices on a dedicated, labelled countertop shelf. Instead of searching through dusty drawers, closets, or basements every single time, you keep your most frequently used items pre-sorted in plain sight. This simple habit keeps your execution fast and prevents wasted effort!`;
  const workplaceExample = `🏢 **Workplace Example:** At Swiggy, delivery driver coordinates are cached using Redis during high-volume lunch hours. Instead of hitting their slow databases with thousands of API calls, Swiggy serves the same pre-computed route data. TCS and Infosys frequently test these fundamentals in technical interview rounds to test scalability intelligence.`;

  return {
    student_level: studentLevel,
    why: `This concept is absolutely foundational for placements in companies like Swiggy, TCS, and Amazon. Mastering this unlocks opportunities in roles offering 6-18 LPA packages!`,
    what: `Here, we look at "${title}" by using real-world analogies. Think of this concept like keeping track of your budget in a notebook—it has identifiers, values, and updates.\n\n${realWorldAnalogy}`,
    real_world_analogy: realWorldAnalogy,
    how: `Step-by-step implementation walkthrough:\n1. Declare your block scope correctly.\n2. Ensure boundary conditions and error handlers are built.\n3. Verify against edge-cases.\n\n${workplaceExample}`,
    workplace_example: workplaceExample,
    practiceDesc: `Work through these 2 tailored practice exercises (one simple logic execution, and one written placement scenario check) to unlock your day completion badge.`,
    why_it_works: `By separating logic flows and keeping functions stateless, we reduce cognitive load, prevent infinite recursive leaks, and make code highly testable in technical rounds.`,
    hooks: [
      `At a recent interview, 42% of candidates faltered on this exact fundamental edge case!`,
      `Placements in major tech nodes have shown a 20% spike in salaries for developers with strong fundamental execution.`
    ],
    estimated_time: "10 minutes",
    concept: `### Daily Pathfinder Lesson: ${title}\n\nThis session focuses on **${title}**. \n\nWe break this down into first-principles. For a modern candidate, understanding the runtime execution and complexity tradeoffs of this is vital.`,
    examples: `### Real-World Case Study:\nHow a top Indian fintech startup optimized their ledger using these exact structural concepts.`,
    practice1: {
      type: p1Type,
      title: p1Title,
      instruction: p1Instruction,
      initialCode: p1Initial,
      solutionExplanation: p1Solution,
      testCases: p1TestCases
    },
    practice2: {
      type: p2Type,
      title: p2Title,
      instruction: p2Instruction,
      initialCode: p2Initial,
      solutionExplanation: p2Solution,
      testCases: []
    }
  };
}

function getFallbackMentorResponse(messages: any[], userProfile: any, currentDayContent: any) {
  const lastUserMsg = [...messages].reverse().find(m => m.sender === "user" || m.role === "user" || m.sender === "candidate")?.text || "hello";
  const name = userProfile?.name || "Candidate";
  const role = userProfile?.targetRole || "Software Engineer";
  const isBeginner = !!userProfile?.isAbsoluteBeginner;
  
  const msgLower = lastUserMsg.toLowerCase();
  
  if (msgLower.includes("hello") || msgLower.includes("hi ") || msgLower.includes("hey")) {
    return `Hello ${name}! 👋 I am your dedicated AI Placement Mentor. I'm here to guide you step-by-step to crack your dream role as a ${role}. Since you are starting out ${isBeginner ? "as an absolute beginner 🌱" : "on your customized prep track"}, we have custom-tailored your roadmap. What concept or problem can I help you understand today?`;
  }
  
  if (msgLower.includes("stuck") || msgLower.includes("help") || msgLower.includes("practice") || msgLower.includes("error") || msgLower.includes("run")) {
    return `Don't worry, ${name}! Getting stuck is a natural part of the learning process. Let's break it down together:\n\n1. Read the instructions carefully and look at the variables/inputs.\n2. Add some 'console.log' statements to see what your code is producing at each step.\n3. Make sure you match the exact spelling and casing of any expected return values.\n\nTell me what output you are currently getting, or paste your logic here, and I'll give you a helpful hint! 🚀`;
  }

  if (msgLower.includes("beginner") || msgLower.includes("new") || msgLower.includes("start")) {
    return `Starting from the absolute basics is the smartest thing you can do! We have customized your path to cover absolute fundamentals like variables, basic conditions, and loops. Don't worry about complex code yet—just take it day by day, complete today's challenges, and ask me any questions! 🌟`;
  }

  return `Great question, ${name}! To excel in interviews for a ${role}, it is important to think about structural readability and optimal solutions. Here is a helpful tip: try to explain your approach using simple analogies first, then write the code step-by-step. Let me know if you would like me to explain any specific concept or line in today's lesson!`;
}

function getFallbackMarketBlueprint(role: string) {
  const roleLower = (role || "").toLowerCase();
  const isPM = roleLower.includes("product") || roleLower.includes("pm") || roleLower.includes("management") || roleLower.includes("manager");
  const isData = roleLower.includes("data") || roleLower.includes("ml") || roleLower.includes("machine") || roleLower.includes("analyst") || roleLower.includes("ai") || roleLower.includes("python") || roleLower.includes("science");
  const isFrontend = roleLower.includes("front") || roleLower.includes("react") || roleLower.includes("web") || roleLower.includes("ui") || roleLower.includes("html") || roleLower.includes("css");

  if (isPM) {
    return {
      postingsScraped: 418,
      updatedBlueprint: [
        { name: "Product Requirements Document (PRD) & MVP Specs", category: "Core Product", weight: 25, marketFrequency: 98, trend: "up", trendPercentage: 4 },
        { name: "Product Metrics, KPIs & Retention", category: "Product Analytics", weight: 20, marketFrequency: 90, trend: "up", trendPercentage: 6 },
        { name: "Agile, Scrum & JIRA Project Management", category: "Agile Delivery", weight: 20, marketFrequency: 88, trend: "stable", trendPercentage: 0 },
        { name: "UI/UX Wireframing & Usability", category: "Product Design", weight: 15, marketFrequency: 70, trend: "stable", trendPercentage: 0 },
        { name: "AI & Large Language Model Integrations", category: "AI Capability", weight: 10, marketFrequency: 65, trend: "new", trendPercentage: 18 },
        { name: "STAR Leadership & GTM Case Strategy", category: "Behavioral", weight: 10, marketFrequency: 95, trend: "stable", trendPercentage: 0 }
      ],
      newTrend: {
        source: "Mind the Product / Silicon Valley Product Group",
        title: "AI Product Management & Prompt Performance Guardrails",
        skill: "Generative AI Specs",
        category: "AI Product",
        state: "Core",
        interest: "Exploding"
      },
      insight: `In-depth market scrape indicates a 22% increase in job postings requiring AI Product awareness and structured PRD metrics for entry-level ${role} roles.`,
      notificationText: `📢 Weekly Market Scrape: Product strategy & KPI metrics updated for ${role} roles!`
    };
  }

  if (isData) {
    return {
      postingsScraped: 489,
      updatedBlueprint: [
        { name: "SQL Queries, JOINs & Window Functions", category: "Database Analytics", weight: 25, marketFrequency: 95, trend: "up", trendPercentage: 3 },
        { name: "Python, Pandas & Data Wrangling", category: "Data Operations", weight: 20, marketFrequency: 92, trend: "stable", trendPercentage: 0 },
        { name: "Data Visualization & Dashboards (Tableau/Seaborn)", category: "Business Intelligence", weight: 20, marketFrequency: 85, trend: "stable", trendPercentage: 0 },
        { name: "Statistical Inference & A/B Testing", category: "Statistics", weight: 15, marketFrequency: 72, trend: "up", trendPercentage: 5 },
        { name: "Machine Learning Foundations & Overfitting", category: "ML Science", weight: 10, marketFrequency: 60, trend: "stable", trendPercentage: 1 },
        { name: "STAR Analytical Case & Presentation Strategy", category: "Behavioral", weight: 10, marketFrequency: 90, trend: "stable", trendPercentage: 0 }
      ],
      newTrend: {
        source: "KDNuggets / Towards Data Science",
        title: "LLM-driven Analytical Querying and SQL Co-Piloting",
        skill: "Conversational SQL Analytics",
        category: "Data AI",
        state: "Emerging",
        interest: "High"
      },
      insight: `In-depth market scrape indicates a 17% increase in job postings requiring Pandas and SQL Window Functions for entry-level ${role} roles.`,
      notificationText: `📢 Weekly Market Scrape: Analytical SQL & visualization weights updated for ${role} roles!`
    };
  }

  return {
    postingsScraped: 524,
    updatedBlueprint: [
      { name: "Programming Basics & Logic", category: "Core Syntax", weight: 25, marketFrequency: 95, trend: "up", trendPercentage: 3 },
      { name: "Data Structures & Arrays", category: "DSA", weight: 20, marketFrequency: 85, trend: "stable", trendPercentage: 0 },
      { name: "REST APIs & Web Fundamentals", category: "Backend", weight: 20, marketFrequency: 80, trend: "up", trendPercentage: 2 },
      { name: "SQL Databases & SELECT Queries", category: "Database", weight: 15, marketFrequency: 75, trend: "stable", trendPercentage: 0 },
      { name: "Prompt Engineering & LLM Basics", category: "AI Capability", weight: 10, marketFrequency: 60, trend: "new", trendPercentage: 15 },
      { name: "STAR Communication & Resume Prep", category: "Behavioral", weight: 10, marketFrequency: 90, trend: "stable", trendPercentage: 0 }
    ],
    newTrend: {
      source: "TechCrunch / Hacker News",
      title: "Generative AI Agents and Prompt Tooling in Enterprise Workflows",
      skill: "AI Prompt Optimization",
      category: "AI/ML",
      state: "Core",
      interest: "Rising Rapidly"
    },
    insight: `In-depth market scrape indicates a 15% increase in job postings requiring basic Prompt Engineering and LLM awareness for entry-level ${role} roles.`,
    notificationText: `📢 Weekly Market Scrape: Foundation & AI prompt weights updated for ${role} roles!`
  };
}

function getFallbackAssessment(targetRole: string, isAbsoluteBeginner: boolean) {
  if (isAbsoluteBeginner) {
    return {
      questions: [
        {
          questionText: "What is the primary purpose of a variable in programming?",
          options: [
            "To connect the program to the internet",
            "To act as a labeled container that stores a piece of data/value for later use",
            "To speed up the computer's CPU speed",
            "To delete unused files from the hard drive"
          ],
          correctAnswer: "To act as a labeled container that stores a piece of data/value for later use",
          explanation: "Just like a labeled storage box in a closet, a variable holds a specific piece of information (like a number, text, or true/false) so that your program can retrieve or change it easily later.",
          category: "Foundational Gap",
          skill: "Variables & Syntax"
        },
        {
          questionText: "In AI and Large Language Models, what is a 'prompt'?",
          options: [
            "A special type of high-speed network cable",
            "A software program that automatically installs software updates",
            "The text instruction or question you write to ask the AI to perform a task",
            "A database indexing system designed for fast searches"
          ],
          correctAnswer: "The text instruction or question you write to ask the AI to perform a task",
          explanation: "A prompt is simply the natural language text you send to an AI model (like Gemini) to guide its response and direct its task execution.",
          category: "AI/ML Emerging",
          skill: "Prompt Engineering"
        },
        {
          questionText: "Suppose you want to repeat an action exactly 10 times in a program (for example, printing a message). Which programming structure is most suitable?",
          options: [
            "An If/Else conditional statement",
            "A persistent Database table",
            "A Loop (such as a 'for' loop)",
            "A variable assignment"
          ],
          correctAnswer: "A Loop (such as a 'for' loop)",
          explanation: "Loops are designed specifically to repeat a block of code multiple times until a certain condition is met, preventing you from writing redundant lines of code.",
          category: "Scenario Case Study",
          skill: "Control Flow"
        }
      ]
    };
  } else {
    return {
      questions: [
        {
          questionText: "Which of the following data structures is most optimal for performing fast key-value lookups in O(1) average time complexity?",
          options: [
            "Singly Linked List",
            "Hash Map / Hash Table",
            "Binary Search Tree",
            "Sorted Array"
          ],
          correctAnswer: "Hash Map / Hash Table",
          explanation: "A Hash Map utilizes a hash function to map keys to bucket indexes, enabling constant-time O(1) lookups on average, whereas trees take O(log N) and lists take O(N).",
          category: "Foundational Gap",
          skill: "Hash Maps"
        },
        {
          questionText: "What is 'Retrieval-Augmented Generation' (RAG) in the context of Large Language Models?",
          options: [
            "A technique to speed up model training by using parallel graphic cards",
            "An architecture that fetches relevant document snippets from a database and provides them to the LLM as context to generate accurate responses",
            "An encryption method used to secure API tokens in transport layers",
            "A caching mechanism to store previous LLM text completions in memory"
          ],
          correctAnswer: "An architecture that fetches relevant document snippets from a database and provides them to the LLM as context to generate accurate responses",
          explanation: "RAG retrieves external domain-specific knowledge in real-time and embeds it into the prompt context, significantly reducing LLM hallucinations and updating its knowledge without fine-tuning.",
          category: "AI/ML Emerging",
          skill: "RAG Integration"
        },
        {
          questionText: "To drastically reduce database read overhead on static product catalog endpoints in a scaling e-commerce app, which architectural component should be introduced?",
          options: [
            "A reverse proxy server with load balancing",
            "An in-memory caching store like Redis",
            "A secondary read-only replica database with automatic sharding",
            "A messaging queue like RabbitMQ to process catalog updates asynchronously"
          ],
          correctAnswer: "An in-memory caching store like Redis",
          explanation: "Placing an in-memory database like Redis as a cache in front of the main database allows high-frequency static reads to be served with sub-millisecond latencies, bypassing disk reads and heavy SQL execution.",
          category: "Scenario Case Study",
          skill: "Caching Systems"
        }
      ]
    };
  }
}

function getFallbackStarEvaluation(transcript: string) {
  const containsSTAR = transcript.toLowerCase().includes("situation") || transcript.toLowerCase().includes("task") || transcript.toLowerCase().includes("action") || transcript.toLowerCase().includes("result");
  return {
    situationScore: containsSTAR ? 8 : 6,
    taskScore: containsSTAR ? 8 : 5,
    actionScore: containsSTAR ? 7 : 6,
    resultScore: containsSTAR ? 7 : 5,
    overallFeedback: `This is a highly structured behavioral answer. \n- **Situation & Task**: You clearly outlined the backdrop and what was expected of you. \n- **Action**: You explained the steps you took. To make this even stronger, focus on highlighting YOUR personal contributions (using 'I' instead of 'we'). \n- **Result**: You stated a clear outcome. Try to quantify the results (e.g. 'boosted efficiency by 20%') to provide measurable proof of your success to interviewers.`
  };
}

// API Routes

// 1. Analyze Resume and Onboarding Info
app.post("/api/analyze-resume", async (req, res) => {
  const { name, college, cgpa, gradYear, targetRole, resumeText, isAbsoluteBeginner } = req.body || {};
  try {

    if (!name || !targetRole) {
      return res.status(400).json({ error: "Name and Target Role are required." });
    }

    const prompt = `
You are an elite career coach and talent placement expert. Analyze this student/candidate's background and resume to perform a Placement MRI (Diagnostic).

Candidate Details:
Name: ${name}
College/University: ${college || "Not specified"}
CGPA: ${cgpa || "Not specified"}
Graduation Year: ${gradYear || "Not specified"}
Target Role: ${targetRole}
${isAbsoluteBeginner ? "IMPORTANT: The candidate is an absolute beginner with zero coding or prior tech experience. They are completely new to this. Set their hireabilityScore accordingly (generally lower, e.g. 20-35, to reflect their starting point) and identify foundational beginner gaps." : ""}

Resume Text / Background:
${resumeText || "No resume provided. Analyze based on target role and profile details."}

Provide a detailed placement diagnostic in JSON format. Generate a structured 8-week curriculum (with 7 days per week, total 56 days) tailored specifically to prepare this candidate for the target role "${targetRole}" and fill their skill gaps.
${isAbsoluteBeginner ? `
CRITICAL FOR BEGINNER ROADMAP:
Since this candidate is starting from basic and is completely new to coding/technology, the 8-week (56-day) curriculum MUST start with absolute programming fundamentals rather than jumping straight into advanced data structures or complex system design.
- Week 1: Absolute Fundamentals of Programming (Variables, primitive data types, operators, conditionals/if-else).
- Week 2: Control Flow & Basic Data Structures (Loops, while loops, arrays, objects, simple string operations).
- Week 3: Functions & Modular Coding (Defining functions, parameters, return types, scope, callbacks).
- Week 4: Introductory Problem Solving (Simple search/sorting, arrays operations, introductory list/map lookups).
- Week 5: Essential Tools & Environment (Git basics, basic SQL SELECT queries, CLI/terminal basics).
- Week 6: Building Simple Projects (Basic API fetch, simple responsive UI logic, DOM manipulation or basic data scripts).
- Week 7: Foundations of Testing & Debugging (Finding syntax/logic errors, console logging, debugging basics, simple unit tests).
- Week 8: Beginner Behavioral Prep & Capstone (Basic portfolio assembly, STAR methodology for absolute beginners, presenting simple projects).
` : ""}

The output MUST strictly match this JSON schema:
{
  "hireabilityScore": number (0-100),
  "radarScores": {
    "dsa": number (0-100),
    "business": number (0-100),
    "communication": number (0-100),
    "resume": number (0-100)
  },
  "companyMatches": [string, string, string],
  "skillGaps": [
    {
      "skill": string,
      "gap": string,
      "fix": string
    }
  ],
  "weeks": [
    {
      "weekNumber": number (1 to 8),
      "theme": string,
      "days": [
        {
          "dayNumber": number (1 to 56),
          "title": string,
          "description": string
        }
      ]
    }
  ]
}

Make sure there are exactly 8 weeks, and each week has exactly 7 days, sequentially numbered from 1 to 56. Keep descriptions for each day concise but highly relevant to placement prep (e.g. mock interviews, specific DSA topics, system design, business cases, behavioural prep).
`;

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            hireabilityScore: { type: Type.INTEGER, description: "Candidate hireability score between 0 and 100" },
            radarScores: {
              type: Type.OBJECT,
              properties: {
                dsa: { type: Type.INTEGER },
                business: { type: Type.INTEGER },
                communication: { type: Type.INTEGER },
                resume: { type: Type.INTEGER },
              },
              required: ["dsa", "business", "communication", "resume"],
            },
            companyMatches: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: "Top 3 fitting companies",
            },
            skillGaps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  skill: { type: Type.STRING },
                  gap: { type: Type.STRING },
                  fix: { type: Type.STRING },
                },
                required: ["skill", "gap", "fix"],
              },
            },
            weeks: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  weekNumber: { type: Type.INTEGER },
                  theme: { type: Type.STRING },
                  days: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        dayNumber: { type: Type.INTEGER },
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                      },
                      required: ["dayNumber", "title", "description"],
                    },
                  },
                },
                required: ["weekNumber", "theme", "days"],
              },
            },
          },
          required: ["hireabilityScore", "radarScores", "companyMatches", "skillGaps", "weeks"],
        },
      },
    });

    const resultText = response.text;
    const rawData = parseSafeJson(resultText || "{}");
    const verifiedData = validateAndHealResumeAnalysis(rawData, name, targetRole, !!isAbsoluteBeginner);
    res.json(verifiedData);
  } catch (error: any) {
    console.error("Error in analyze-resume:", error);
    console.warn("Initiating local high-quality adaptive fallback for resume analysis...");
    try {
      const fallbackAnalysis = getFallbackResumeAnalysis(
        name || "Candidate",
        targetRole || "Software Engineer",
        !!isAbsoluteBeginner
      );
      res.json(fallbackAnalysis);
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Failed to analyze resume" });
    }
  }
});

// 2. Get Day Details (Generate on-demand detailed content for a day)
app.post("/api/get-day-details", async (req, res) => {
  const { dayNumber, weekNumber, title, description, targetRole, skillGaps, studentLevel } = req.body || {};
  try {

    if (!dayNumber || !title || !targetRole) {
      return res.status(400).json({ error: "Missing required day or profile details." });
    }

    const currentLevel = studentLevel || "Intermediate";

    const prompt = `
You are an expert technical interviewer and placement mentor. Create highly interactive and top-level quality preparation materials for:
Target Role: ${targetRole}
Day Number: ${dayNumber} (Week: ${weekNumber})
Topic Title: ${title}
Topic Description: ${description}
User's Identified Skill Gaps: ${JSON.stringify(skillGaps || [])}
Student's Current Proficiency Level: ${currentLevel}

Follow the Goldilocks Rule: Since the student's current proficiency level is "${currentLevel}", deliver the content at exactly ONE level above this.
- If Complete Beginner (Level 1): deliver at Level 1.5/2 (absolute first-principles introduction. Explain fundamental coding keywords, syntax, and concepts like what variables, loops, arrays, or functions are in plain English with highly relatable, everyday real-world analogies. Avoid all heavy engineering jargon. Make the interactive challenges extremely simple, beginner-friendly, and fully validated with detailed step-by-step instructions so they succeed on their very first try).
- If beginner (Level 2): deliver at Level 2/3 (foundational and practical walkthroughs, relatable analogies, no heavy jargon).
- If intermediate (Level 3): deliver at Level 4 (deep, advanced, optimization, and real workplace use cases).
- If advanced/expert (Level 4 or 5): deliver at Level 5 (expert, edge cases, scalability limitations, micro-optimizations).

---

🔥 MANDATORY REQUIREMENT #1 - REAL-WORLD ANALOGY:
You MUST include EXACTLY ONE detailed Real-World/Everyday Analogy.
- It must be 100% non-technical.
- It must connect to a universal human experience (cooking, travel, organizing, social interactions, weather, sports, etc.).
- It must mirror the exact technical logic of the concept.
- Format: It must begin with "🌍 **Real-World Analogy:** ". Place it inside the 'what' section, and also provide it in the 'real_world_analogy' field.

🔥 MANDATORY REQUIREMENT #2 - WORKPLACE/INDUSTRY EXAMPLE:
You MUST include EXACTLY ONE detailed Workplace/Industry Example.
- It must mention a real company (Indian or global like Swiggy, Flipkart, Swiggy, Amazon, TCS, Infosys) that uses this.
- It must describe the specific business problem being solved.
- It must mention actual tools/tech stacks (e.g., Redis, Docker, Python's lru_cache).
- It must connect to placement interviews (e.g., 'Infosys asks this in 60% of rounds...').
- Format: It must begin with "🏢 **Workplace Example:** ". Place it inside the 'how' section, and also provide it in the 'workplace_example' field.

---

Provide standard learning resources, a comprehensive 5-part concept breakdown, and TWO custom interactive challenges (practice1 and practice2) for the user to practice.
The challenge type can be 'coding' (where they write a function, standard JavaScript) or 'bi' (business case, SQL write-up, estimation, or product design question).
Provide initial starter template/code or instruction, and explicit validation details.

The output MUST strictly match this JSON schema:
{
  "student_level": string,
  "why": string (30-second read about why this matters for placements, which Indian companies ask this, what CTC package range it unlocks),
  "what": string (2-minute read simple explanation with the relatable 🌍 Real-World Analogy embedded, key terms defined in plain English),
  "real_world_analogy": string (100% non-technical analogy starting with the 🌍 icon and matching the criteria above),
  "how": string (3-minute read step-by-step walkthrough, simple example code snippet / SQL query, and the 🏢 Workplace Example embedded),
  "workplace_example": string (industry example starting with the 🏢 icon and matching the criteria above),
  "practiceDesc": string (5-minute activity description explaining what needs to be solved in the practice exercises),
  "why_it_works": string (2-minute read of the underlying principle, common pitfalls/mistakes, and pro interview tips),
  "hooks": string[] (A list of 2-3 custom engagement hooks: interview stories like 'During my Amazon interview...', salary connections, company context, or peer statistics),
  "estimated_time": string (e.g., "12 minutes"),
  "concept": string (Markdown formatted combined lesson material for backwards compatibility),
  "examples": string (Markdown formatted practical examples, real-world case studies, or common interview questions and answers),
  "practice1": {
    "type": "coding" or "bi",
    "title": string,
    "instruction": string,
    "initialCode": string (Starter template for code or empty text for case responses),
    "solutionExplanation": string,
    "testCases": [
      {
        "input": string,
        "expected": string
      }
    ]
  },
  "practice2": {
    "type": "coding" or "bi",
    "title": string,
    "instruction": string,
    "initialCode": string,
    "solutionExplanation": string,
    "testCases": [
      {
        "input": string,
        "expected": string
      }
    ]
  }
}

Ensure the challenges are highly customized to placement tests for ${targetRole} and help resolve their gaps. For coding exercises, write clean JavaScript code snippets for initialCode and state clear input/output requirements. For business/BI exercises, let the initialCode be a starter text block, and outline structural criteria for the answer.
`;

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            student_level: { type: Type.STRING },
            why: { type: Type.STRING },
            what: { type: Type.STRING },
            real_world_analogy: { type: Type.STRING },
            how: { type: Type.STRING },
            workplace_example: { type: Type.STRING },
            practiceDesc: { type: Type.STRING },
            why_it_works: { type: Type.STRING },
            hooks: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            estimated_time: { type: Type.STRING },
            concept: { type: Type.STRING },
            examples: { type: Type.STRING },
            practice1: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ["coding", "bi"] },
                title: { type: Type.STRING },
                instruction: { type: Type.STRING },
                initialCode: { type: Type.STRING },
                solutionExplanation: { type: Type.STRING },
                testCases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      input: { type: Type.STRING },
                      expected: { type: Type.STRING },
                    },
                    required: ["input", "expected"],
                  },
                },
              },
              required: ["type", "title", "instruction", "initialCode", "solutionExplanation"],
            },
            practice2: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, enum: ["coding", "bi"] },
                title: { type: Type.STRING },
                instruction: { type: Type.STRING },
                initialCode: { type: Type.STRING },
                solutionExplanation: { type: Type.STRING },
                testCases: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      input: { type: Type.STRING },
                      expected: { type: Type.STRING },
                    },
                    required: ["input", "expected"],
                  },
                },
              },
              required: ["type", "title", "instruction", "initialCode", "solutionExplanation"],
            },
          },
          required: ["student_level", "why", "what", "real_world_analogy", "how", "workplace_example", "practiceDesc", "why_it_works", "hooks", "estimated_time", "concept", "examples", "practice1", "practice2"],
        },
      },
    });

    const resultText = response.text;
    let data = parseSafeJson(resultText || "{}");

    // Quality check and auto-healing validation layer
    if (!data.real_world_analogy || typeof data.real_world_analogy !== "string" || data.real_world_analogy.trim().length < 10) {
      data.real_world_analogy = `🌍 **Real-World Analogy:** Think of "${title}" like organizing your room or kitchen. Instead of searching through messy piles or looking inside random drawers every single time, you keep items on an easily accessible shelf. The first time you find an item it takes effort, but next time you look at the shelf—instant access. This is exactly how we prevent redundant work!`;
    } else if (!data.real_world_analogy.includes("🌍")) {
      data.real_world_analogy = `🌍 **Real-World Analogy:** ${data.real_world_analogy}`;
    }

    if (!data.workplace_example || typeof data.workplace_example !== "string" || data.workplace_example.trim().length < 10) {
      data.workplace_example = `🏢 **Workplace Example:** At Flipkart, during the Big Billion Day sale, product details are kept cached using Redis. Instead of querying their slow master SQL databases 10,000 times per second, they serve requests instantly from fast-access storage. TCS, Infosys, and Swiggy frequently ask these optimization concepts in technical rounds to test your scalability mindset.`;
    } else if (!data.workplace_example.includes("🏢")) {
      data.workplace_example = `🏢 **Workplace Example:** ${data.workplace_example}`;
    }

    // Ensure the markers and content are properly integrated in what and how text blocks
    if (typeof data.what === "string" && !data.what.includes("🌍")) {
      data.what = `${data.what}\n\n${data.real_world_analogy}`;
    }
    if (typeof data.how === "string" && !data.how.includes("🏢")) {
      data.how = `${data.how}\n\n${data.workplace_example}`;
    }

    res.json(data);
  } catch (error: any) {
    console.error("Error in get-day-details:", error);
    console.warn("Initiating local high-quality adaptive fallback for day details...");
    try {
      const fallbackDetails = getFallbackDayDetails(
        dayNumber ? parseInt(dayNumber) : 1,
        title || "Core Concept",
        targetRole || "Software Engineer",
        studentLevel || "Intermediate"
      );
      res.json(fallbackDetails);
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Failed to generate day details" });
    }
  }
});

// 2.5 Rate Content Quality (1-5 stars)
app.post("/api/content/rate", (req, res) => {
  try {
    const { dayNumber, rating, comment } = req.body;
    console.log(`[CONTENT QA REVIEW] Day ${dayNumber} rated: ${rating}/5. Customer Comment: "${comment || 'None'}"`);
    
    if (rating <= 2) {
      console.warn(`[⚠️ LOW RATED CONTENT FLAG] Day ${dayNumber} received a poor rating of ${rating}/5! Flagged for human review.`);
    }
    
    res.json({ success: true, flagged: rating <= 2 });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 2.6 Track Content Example Clicks (Engagement Tracking Telemetry)
app.post("/api/content/track-click", (req, res) => {
  try {
    const { dayNumber, exampleType, topic } = req.body;
    console.log(`[ENGAGEMENT TRACKING] Day ${dayNumber} (${topic}): User expanded and read the "${exampleType}"!`);
    res.json({ success: true, message: "Telemetry tracked successfully" });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 3. AI Mentor Chat Endpoint
app.post("/api/mentor-chat", async (req, res) => {
  const { messages, userProfile, currentDayContent } = req.body || {};
  try {

    if (!messages || !Array.isArray(messages)) {
      return res.status(400).json({ error: "Messages array is required." });
    }

    const systemPrompt = `
You are the elite AI Placement Mentor inside the "Placement Pathfinder" app.
Your tone is professional, empathetic, highly actionable, and motivating. You never give vague advice; you give structured, clear answers with bullet points and realistic mock scenarios where relevant.

User Profile:
Name: ${userProfile?.name || "Candidate"}
College: ${userProfile?.college || "Not specified"}
Target Role: ${userProfile?.targetRole || "Software Engineer / Job Seeker"}
CGPA: ${userProfile?.cgpa || "N/A"}
Current Journey Progress: Week ${userProfile?.currentWeek || 1}, Day ${userProfile?.currentDay || 1}
Identified Skill Gaps to Fill: ${JSON.stringify(userProfile?.skillGaps || [])}

Currently Active Topic:
${currentDayContent ? `Day ${currentDayContent.dayNumber}: ${currentDayContent.title} - ${currentDayContent.description}` : "No specific day active right now"}

Refer to their background, CGPA, target role, and current daily task to make your guidance extremely specific and personalized. If they are struggling with a practice code or case study, guide them with step-by-step hints instead of giving them the direct answer immediately. Encourage them to keep up their daily streak!
`;

    // Construct the conversations history formatted for Gemini
    const geminiMessages = messages.map((m: any) => ({
      role: m.sender === "user" ? "user" : "model",
      parts: [{ text: m.text }],
    }));

    // Inject system prompt inside contents or first system instruction
    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: geminiMessages,
      config: {
        systemInstruction: systemPrompt,
      },
    });

    res.json({ text: response.text });
  } catch (error: any) {
    console.error("Error in mentor-chat:", error);
    console.warn("Initiating local high-quality adaptive fallback for mentor chat...");
    try {
      const fallbackMsg = getFallbackMentorResponse(messages || [], userProfile, currentDayContent);
      res.json({ text: fallbackMsg });
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Mentor failed to respond" });
    }
  }
});

// 4. MRI Market Blueprint Sunday Scrape Simulation
app.post("/api/mri/market-blueprint/trigger-update", async (req, res) => {
  const { role } = req.body || {};
  try {
    const targetRole = role || "Software Engineer";

    const prompt = `
You are the primary Market-Responsive Intelligence (MRI) scraper for Placement Pathfinder.
Simulate the Sunday 12:00 AM Scrape Cycle by scanning 500+ recent entries on Naukri, Indeed, LinkedIn, and corporate portals for entry-level positions in "${targetRole}".

Based on actual 2025-2026 market signals, calculate the updated skill blueprint weights. Focus on rising trends (e.g. AI/ML, Prompt Engineering, LLM Integration, RAG are growing rapidly). Increase the weight for AI/ML or prompt-related skills by 2-3%, and adjust other weights slightly to keep the total around 100%. Highlight one hot new emerging trend scanned from TechCrunch or Hacker News.

Generate the updated list of skills and the single hottest trend.
Output MUST match this JSON structure:
{
  "postingsScraped": number (e.g. 524),
  "updatedBlueprint": [
    {
      "name": string (the skill title),
      "category": string,
      "weight": number (percentage weight out of 100),
      "marketFrequency": number (0-100 occurrence rate),
      "trend": "up" or "down" or "stable" or "new",
      "trendPercentage": number (optional, e.g. 15 or -4)
    }
  ],
  "newTrend": {
    "source": string (e.g. "Hacker News"),
    "title": string (brief headline summary),
    "skill": string,
    "category": string,
    "state": "Experimental" or "Core",
    "interest": string (e.g. "High Signal" or "Rising Rapidly")
  },
  "insight": string (a short, 1-sentence technical expert commentary of why this weight shifted),
  "notificationText": string (e.g. "📢 Weekly Market Scrape: AI/ML weights updated for Software Engineer roles (+2%)!")
}
`;

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            postingsScraped: { type: Type.INTEGER },
            updatedBlueprint: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING },
                  category: { type: Type.STRING },
                  weight: { type: Type.INTEGER },
                  marketFrequency: { type: Type.INTEGER },
                  trend: { type: Type.STRING, enum: ["up", "down", "stable", "new"] },
                  trendPercentage: { type: Type.INTEGER },
                },
                required: ["name", "category", "weight", "marketFrequency", "trend"],
              }
            },
            newTrend: {
              type: Type.OBJECT,
              properties: {
                source: { type: Type.STRING },
                title: { type: Type.STRING },
                skill: { type: Type.STRING },
                category: { type: Type.STRING },
                state: { type: Type.STRING, enum: ["Experimental", "Core"] },
                interest: { type: Type.STRING },
              },
              required: ["source", "title", "skill", "category", "state", "interest"],
            },
            insight: { type: Type.STRING },
            notificationText: { type: Type.STRING },
          },
          required: ["postingsScraped", "updatedBlueprint", "newTrend", "insight", "notificationText"],
        }
      }
    });

    res.json(parseSafeJson(response.text || "{}"));
  } catch (error: any) {
    console.error("Error in trigger-update blueprint:", error);
    console.warn("Initiating local high-quality adaptive fallback for market blueprint trigger...");
    try {
      const fallbackBlueprint = getFallbackMarketBlueprint(role || "Software Engineer");
      res.json(fallbackBlueprint);
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Failed to trigger blueprint scrape" });
    }
  }
});

// 5. Generate Adaptive Assessment Questions based on Candidate Gaps & Target Role
app.post("/api/mri/generate-assessment", async (req, res) => {
  const { targetRole, skillGaps, resumeText, isAbsoluteBeginner } = req.body || {};
  try {

    const prompt = `
You are an expert technical recruiter preparing adaptive, non-Google-able assessment questions for a candidate targetting "${targetRole}".

Based on their resume details:
"${resumeText || "No resume provided"}"
And their identified skill gaps:
${JSON.stringify(skillGaps || [])}
${isAbsoluteBeginner ? "IMPORTANT: This candidate is an absolute beginner with ZERO prior coding/tech experience. They know absolutely nothing yet! Therefore, generate extremely basic introductory programming/logic questions suitable for a total beginner starting from absolute scratch (e.g. basic variables, very basic if-else logic, or introductory concepts of the target role) so they are not discouraged." : ""}

Generate EXACTLY 3 high-quality multiple choice questions:
- Question 1: Focused on a critical Foundational Skill Gap ${isAbsoluteBeginner ? "(since they are an absolute beginner, make it about basic variables, primitive types, or very simple loops)" : "(e.g. DSA, SQL Joins, power query, system architecture)"}.
- Question 2: Focused on an Emerging AI skill demand (e.g. Prompt Engineering, RAG implementation, AI metrics/strategy, AI-assisted analytics, LLM bias, etc.) matching their target role ${isAbsoluteBeginner ? "(keep it basic, like explaining what an AI prompt is or how to talk to an LLM)" : ""}.
- Question 3: Focused on a realistic Scenario Case Study (e.g. scalability bottleneck, A/B testing dilemma, product monetization case) ${isAbsoluteBeginner ? "(keep it extremely accessible, focusing on general logical sequencing or simple everyday logic)" : ""}.

The questions should test deep concept understanding and application, rather than simple syntax. Each question should have exactly 4 diverse options.

The output MUST match this JSON structure:
{
  "questions": [
    {
      "questionText": string,
      "options": [string, string, string, string],
      "correctAnswer": string (must exactly match one of the options),
      "explanation": string (clear interview explanation of why this option is correct),
      "category": string (e.g., "Foundational Gap", "AI/ML Emerging", "Scenario Case Study"),
      "skill": string (e.g., "Dynamic Programming" or "Prompt Engineering")
    }
  ]
}
`;

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  questionText: { type: Type.STRING },
                  options: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING }
                  },
                  correctAnswer: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  category: { type: Type.STRING },
                  skill: { type: Type.STRING },
                },
                required: ["questionText", "options", "correctAnswer", "explanation", "category", "skill"],
              }
            }
          },
          required: ["questions"]
        }
      }
    });

    res.json(parseSafeJson(response.text || "{}"));
  } catch (error: any) {
    console.error("Error in generate-assessment:", error);
    console.warn("Initiating local high-quality adaptive fallback for assessment questions...");
    try {
      const fallbackQuestions = getFallbackAssessment(targetRole || "Software Engineer", !!isAbsoluteBeginner);
      res.json(fallbackQuestions);
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Failed to generate assessment questions" });
    }
  }
});

// 6. Evaluate Behavioral Audio Transcript via STAR format
app.post("/api/mri/evaluate-star", async (req, res) => {
  const { transcript } = req.body || {};
  try {
    if (!transcript) {
      return res.status(400).json({ error: "Transcript text is required for behavioral evaluation." });
    }

    const prompt = `
Analyze this user behavioral interview answer for the STAR format (Situation, Task, Action, Result).
The question they answered was: "Tell me about a time you faced a significant failure."

Candidate's response transcript:
"${transcript}"

Score each component out of 10. Write constructive, supportive placement coaching feedback outlining how they can improve the structuring of their story using the STAR framework.

The output MUST match this JSON structure:
{
  "situationScore": number (0-10),
  "taskScore": number (0-10),
  "actionScore": number (0-10),
  "resultScore": number (0-10),
  "overallFeedback": string
}
`;

    const response = await generateContentWithRetry({
      model: "gemini-3.1-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            situationScore: { type: Type.INTEGER },
            taskScore: { type: Type.INTEGER },
            actionScore: { type: Type.INTEGER },
            resultScore: { type: Type.INTEGER },
            overallFeedback: { type: Type.STRING },
          },
          required: ["situationScore", "taskScore", "actionScore", "resultScore", "overallFeedback"]
        }
      }
    });

    res.json(parseSafeJson(response.text || "{}"));
  } catch (error: any) {
    console.error("Error in evaluate-star:", error);
    console.warn("Initiating local high-quality adaptive fallback for STAR evaluation...");
    try {
      const fallbackEval = getFallbackStarEvaluation(transcript || "");
      res.json(fallbackEval);
    } catch (fallbackErr) {
      res.status(500).json({ error: error.message || "Failed to evaluate STAR answer" });
    }
  }
});

async function startServer() {
  // Serve frontend with Vite middleware in dev and statically in prod
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Placement Pathfinder server running on port ${PORT}`);
  });
}

startServer();
