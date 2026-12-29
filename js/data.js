// Yadender Singh — Portfolio & Resume Data
// Single source of truth for the 3D CRT terminal, interactive labs, and HTML modals.

export const PROFILE = {
  name: "Yadender Singh",
  role: "Software Engineer",
  headline: "Software Engineer · Java · Python · SQL · Linux · NLP · ML",
  availability: "OPEN TO SOFTWARE ENGINEERING ROLES",
  location: "Rajasthan, India",
  email: "singhyadender2002@gmail.com",
  phone: "+91-7878699700",
  github: "https://github.com/YadenderSingh",
  linkedin: "https://www.linkedin.com/in/",
  resumeUrl: "./Yadender_Singh_CV.pdf",
  heroProofChips: [
    "B.E. CSE 2025",
    "90% NLP Accuracy",
    "300+ RBAC Records",
    "IJSRET Published",
    "Top 10 Finalist"
  ],
  summary:
    "Software Engineer (B.E. Computer Science, 2025) proficient in Java, Python, SQL, and Linux environments with practical experience in application development, database design, automated workflows, and cloud/DevOps solution scoping. Skilled in code review, debugging, master data management, and building scalable, maintainable software components aligned with agile lifecycle management and operational reliability standards."
};

export const EDUCATION = {
  institution: "Chandigarh University",
  degree: "Bachelor of Engineering in Computer Science and Engineering",
  period: "Aug 2021 – Jun 2025",
  location: "Chandigarh, India",
  coursework: [
    "Database Management Systems",
    "Data Structures & Algorithms",
    "Software Engineering",
    "Object-Oriented Programming",
    "Data Analytics",
    "Statistics & Optimization"
  ]
};

export const SKILLS = [
  {
    group: "Languages",
    accent: "#2e6fd8",
    items: ["Java", "Python", "SQL", "C++", "JavaScript"]
  },
  {
    group: "Data & Databases",
    accent: "#199473",
    items: ["SQL", "JDBC", "MongoDB", "Pandas", "Master Data Management"]
  },
  {
    group: "Core Engineering",
    accent: "#d97706",
    items: [
      "RBAC",
      "Automated Workflows",
      "Code Review",
      "Debugging",
      "Testing",
      "Distributed Systems"
    ]
  },
  {
    group: "Tools & Platforms",
    accent: "#d14343",
    items: [
      "Git",
      "GitHub",
      "Linux CLI",
      "VS Code",
      "IntelliJ",
      "Power Platform",
      "Streamlit"
    ]
  }
];

export const EXPERIENCE = [
  {
    company: "Medro Hi-Tech",
    role: "Business Development Manager & Executive - Technical Solutions",
    period: "2025 – Present",
    location: "India",
    highlights: [
      "Collaborated with engineering teams to evaluate new technologies and scope scalable cloud migration, DevOps pipeline, and AI infrastructure deliverables aligned with client total cost of ownership (TCO) targets.",
      "Automated operational reporting and data workflows using Microsoft Power Platform (Power BI, Power Apps, Power Automate) and advanced Excel analytics, eliminating manual tracking bottlenecks across recurring business cycles.",
      "Translated complex stakeholder and operational requirements into structured technical specifications, balancing delivery velocity, system robustness, and incident/change management expectations."
    ]
  }
];

export const PROJECTS = [
  {
    id: "ums",
    shortTitle: "University RBAC Portal",
    title: "University Management System & Master Data Portal",
    date: "Aug 2022",
    stack: ["Java", "Swing", "SQL", "JDBC", "Git/GitHub"],
    metrics: ["300+ Records", "0 Breaches", "3-Member Team"],
    demoChannel: "rbac",
    repoUrl: "https://github.com/YadenderSingh/university-management-rbac-portal",
    url: "http://localhost:8080/ums/",
    summary:
      "Role-based access control desktop portal backed by normalized relational SQL schemas and transactional JDBC validation.",
    highlights: [
      "Built an RBAC portal managing 300+ master data records with zero unauthorized access issues.",
      "Engineered normalized SQL schemas and JDBC layers for data integrity, validation, and reliable CRUD transactions.",
      "Led a 3-member team through agile sprints, code reviews, debugging, and GitHub version control.",
      "Documented system architecture and test cases to support repeatable deployment and maintenance."
    ],
    repoHint: "https://github.com/YadenderSingh"
  },
  {
    id: "nlp",
    shortTitle: "NLP Query Engine",
    title: "Automated NLP Query Resolution Engine (ChatBot)",
    date: "Feb 2023",
    stack: ["Python", "NLTK", "Tkinter"],
    metrics: ["90% Accuracy", "Real-Time FAQ", "Intent Router"],
    demoChannel: "nlp",
    summary:
      "Lightweight NLP parsing and FAQ intent classification engine engineered with preprocessing, tokenization, and functional test loops.",
    highlights: [
      "Developed an NLP query-parsing engine achieving 90% resolution accuracy on structured FAQ datasets.",
      "Executed functional testing, text preprocessing, and debugging to reduce misclassified intents.",
      "Built a lightweight Tkinter interface for real-time query handling and faster user response cycles."
    ],
    repoHint: "https://github.com/YadenderSingh"
  },
  {
    id: "recsys",
    shortTitle: "RecSys Service",
    title: "Content-Based Recommendation Service",
    date: "Dec 2024",
    stack: ["Python", "Pandas", "Machine Learning", "Streamlit"],
    metrics: ["Cosine Sim", "IJSRET Vol. 9", "Live Web App"],
    demoChannel: "recsys",
    summary:
      "Metadata-driven ranking pipeline using Pandas and cosine similarity, deployed via Streamlit and backed by peer-reviewed research.",
    highlights: [
      "Built a recommendation pipeline using Pandas and cosine similarity scoring for real-time ranking outputs.",
      "Deployed an interactive Streamlit web app to test metadata inputs and validate recommendation quality.",
      "Published peer-reviewed research on the architecture in IJSRET, Vol. 9, Issue 3 (May–June 2023)."
    ],
    repoHint: "https://github.com/YadenderSingh"
  }
];

export const CERTIFICATIONS = [
  {
    title: "Linux Command Line",
    issuer: "Coursera",
    focus: "System navigation, shell scripting, operational diagnostics"
  },
  {
    title: "Python for Data Science",
    issuer: "XIE",
    focus: "Data pipelines, metadata analysis, automation"
  },
  {
    title: "MongoDB Basics",
    issuer: "MongoDB",
    focus: "NoSQL document modeling, data querying"
  },
  {
    title: "C++ & SQL Fundamentals",
    issuer: "Core Track",
    focus: "Core algorithms, relational database querying"
  }
];

export const ACHIEVEMENTS = [
  {
    badge: "Top 10 Finalist",
    title: "Tech-O-Pedia 2023 Innovation Showcase",
    detail: "Placed in the Top 10 out of 60+ competing teams (May 2023)."
  },
  {
    badge: "100+ Participants",
    title: "Technical Event Coordination — CU TechFest 2023",
    detail:
      "Managed operational logistics, registration workflows, and live issue resolution for 100+ participants."
  },
  {
    badge: "Peer-Reviewed",
    title: "IJSRET Research Publication",
    detail:
      "Published recommendation architecture paper in IJSRET, Vol. 9, Issue 3 (May–June 2023)."
  }
];

export const CHANNELS = [
  { id: "home", code: "CH-01", label: "XP DESKTOP" },
  { id: "about", code: "CH-02", label: "ABOUT ME" },
  { id: "projects", code: "CH-03", label: "MY PROJECTS" },
  { id: "resume", code: "CH-04", label: "MY RESUME" },
  { id: "music", code: "CH-05", label: "MY MUSIC" },
  { id: "contact", code: "CH-06", label: "CONTACT ME" },
  { id: "games", code: "CH-07", label: "GAMES" },
  { id: "notepad", code: "CH-08", label: "NOTEPAD" },
  { id: "paint", code: "CH-09", label: "PAINT" },
  { id: "browser", code: "CH-10", label: "EXPLORER" },
  { id: "media", code: "CH-11", label: "MEDIA PLAYER" },
  { id: "guestbook", code: "CH-12", label: "GUESTBOOK" },
  { id: "recycle", code: "CH-13", label: "RECYCLE BIN" }
];

// RBAC matrix for interactive CH-03 Lab
export const RBAC_ROLES = ["Admin", "Faculty", "Student", "Guest"];

export const RBAC_PERMISSIONS = [
  {
    action: "View Student Profiles",
    scope: "master_students (READ)",
    access: { Admin: true, Faculty: true, Student: true, Guest: false }
  },
  {
    action: "Modify Course Grades",
    scope: "academic_grades (WRITE)",
    access: { Admin: true, Faculty: true, Student: false, Guest: false }
  },
  {
    action: "Create / Delete Records",
    scope: "master_data (CRUD)",
    access: { Admin: true, Faculty: false, Student: false, Guest: false }
  },
  {
    action: "Download Transcript",
    scope: "records_export (READ)",
    access: { Admin: true, Faculty: false, Student: true, Guest: false }
  },
  {
    action: "View Public Catalog",
    scope: "course_catalog (READ)",
    access: { Admin: true, Faculty: true, Student: true, Guest: true }
  },
  {
    action: "Audit Access Logs",
    scope: "security_audit (ADMIN)",
    access: { Admin: true, Faculty: false, Student: false, Guest: false }
  }
];

// FAQ intents for CH-04 NLP Query Resolution Engine
export const NLP_INTENTS = [
  {
    id: "skills",
    keywords: ["skill", "stack", "language", "java", "python", "sql", "linux", "tech", "tool", "know", "mongodb"],
    intent: "TECH_STACK_QUERY",
    confidence: 0.94,
    response:
      "Core stack: Java, Python, SQL, C++, JS, JDBC, MongoDB, Pandas, Linux CLI, Git/GitHub, Power Platform & Streamlit."
  },
  {
    id: "projects",
    keywords: ["project", "build", "built", "rbac", "chatbot", "nlp", "recommendation", "streamlit", "portal", "university"],
    intent: "PROJECT_PORTFOLIO",
    confidence: 0.92,
    response:
      "3 flagship builds: University RBAC Portal (300+ records), NLP Query Engine (90% accuracy), & RecSys Service (IJSRET published)."
  },
  {
    id: "experience",
    keywords: ["experience", "work", "job", "medro", "company", "intern", "cloud", "devops", "power", "current", "role"],
    intent: "WORK_EXPERIENCE",
    confidence: 0.91,
    response:
      "At Medro Hi-Tech (2025–Present): cloud/DevOps/AI solution scoping, Power Platform workflow automation, and technical specs."
  },
  {
    id: "education",
    keywords: ["education", "college", "degree", "university", "chandigarh", "cgpa", "coursework", "graduate", "2025", "study"],
    intent: "EDUCATION_HISTORY",
    confidence: 0.93,
    response:
      "B.E. CSE from Chandigarh University (Aug 2021 – Jun 2025). Focus: DBMS, DSA, OOP, Software Engg, Analytics & Optimization."
  },
  {
    id: "achievements",
    keywords: ["award", "achievement", "paper", "publish", "ijsret", "finalist", "techfest", "hackathon", "top", "cert", "certification"],
    intent: "ACHIEVEMENTS_PUBS",
    confidence: 0.9,
    response:
      "Published in IJSRET Vol. 9 Issue 3, Top 10 Finalist out of 60+ teams (Tech-O-Pedia 2023), and CU TechFest 2023 coordinator."
  },
  {
    id: "contact",
    keywords: ["hire", "contact", "email", "phone", "resume", "cv", "github", "linkedin", "reach", "location", "available"],
    intent: "CONTACT_AVAILABILITY",
    confidence: 0.96,
    response:
      "Open to SDE roles! Email: singhyadender2002@gmail.com | +91-7878699700 | Rajasthan, India. Grab CV on CH-07!"
  }
];

export const NLP_SAMPLE_QUERIES = [
  "What is Yadender's tech stack?",
  "Tell me about the RBAC & NLP projects",
  "Where does he work currently?",
  "Any published research or awards?",
  "How can I contact or hire him?"
];

// Content-Based Recommendation catalog for CH-05 RecSys Lab
export const RECSYS_TAGS = [
  "Java",
  "Python",
  "SQL",
  "NLP",
  "ML",
  "RBAC",
  "Cloud",
  "Automation"
];

export const RECSYS_ITEMS = [
  {
    id: "item-ums",
    title: "University RBAC Portal",
    subtitle: "Java · SQL · JDBC · 300+ Records",
    tags: ["Java", "SQL", "RBAC"],
    target: { channel: "projects", projectIndex: 0 }
  },
  {
    id: "item-nlp",
    title: "NLP Query Resolution Engine",
    subtitle: "Python · NLTK · 90% Accuracy",
    tags: ["Python", "NLP", "ML", "Automation"],
    target: { channel: "projects", projectIndex: 1 }
  },
  {
    id: "item-rec",
    title: "Content-Based RecSys Service",
    subtitle: "Python · Pandas · Cosine Sim · IJSRET",
    tags: ["Python", "ML", "SQL"],
    target: { channel: "projects", projectIndex: 2 }
  },
  {
    id: "item-medro",
    title: "Medro Hi-Tech Automation",
    subtitle: "Cloud Scoping · Power Platform",
    tags: ["Cloud", "Automation", "SQL"],
    target: { channel: "experience" }
  },
  {
    id: "item-linux",
    title: "Linux Ops & Shell Diagnostics",
    subtitle: "Coursera Certified · CLI Workflows",
    tags: ["Automation", "Cloud", "Python"],
    target: { channel: "experience" }
  },
  {
    id: "item-db",
    title: "Normalized Master Data Layer",
    subtitle: "DBMS · JDBC · MongoDB Basics",
    tags: ["Java", "SQL", "RBAC"],
    target: { channel: "rbac" }
  }
];

// Easter egg tips & tooltips for critters around the CRT
export const BIRD_TIPS = [
  "Clean code, clean commits.",
  "Always index the foreign key before blaming the app!",
  "90% NLP accuracy starts with clean tokenization.",
  "Small PRs get faster, sharper code reviews.",
  "Chirp! Press 1–7 to surf CRT channels."
];

export const CAT_TIPS = [
  "Purr... Debugging tip: reproduce the bug before touching a line.",
  "Java + normalized SQL + JDBC = rock-solid CRUD transactions.",
  "Sleeping on a tough SQL join often reveals the right GROUP BY.",
  "Always verify RBAC permissions on the server, never just the UI."
];

export const DOG_BADGES = [
  "Fetched: Top 10 Finalist (60+ teams) at Tech-O-Pedia 2023!",
  "Fetched: IJSRET Vol. 9 Issue 3 Peer-Reviewed Publication!",
  "Fetched: 300+ RBAC Master Data Records, 0 Breaches!",
  "Fetched: 90% Accuracy on Structured FAQ Intent Classification!",
  "Fetched: Coordinated 100+ Participants at CU TechFest 2023!"
];
