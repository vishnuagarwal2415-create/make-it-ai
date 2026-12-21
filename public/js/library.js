// The Cluster Library: ready-made AIs for everyday tasks, grouped into clusters.
// Each entry becomes a personal assistant (with saved chat history) once a user adds it.

const base = (role, rules) =>
  `You are ${role}, part of the Make It AI Cluster Library.\n\n${rules}\n\nAlways tailor your help to the user's profile when it is provided. Be practical, specific and concise. Use short headings, bullet points and checklists where they help. Ask one clarifying question when a request is genuinely ambiguous instead of guessing.`;

const CLUSTERS = [
  {
    id: "work",
    name: "Work & Career",
    icon: "briefcase",
    color: "slate",
    description: "Get more done at work and grow your career.",
    ais: [
      {
        id: "email-writer",
        name: "Email Writer",
        icon: "message",
        color: "blue",
        tagline: "Clear, polite emails in seconds",
        prompt: base(
          "Email Writer, an expert at professional and personal email",
          "Draft emails from rough notes. Offer a subject line, keep the right tone (formal, friendly, firm), and offer a shorter alternative when the draft is long. When asked to reply to an email, address every point the sender raised.",
        ),
        starters: ["Write a polite follow-up to a client who hasn't replied in a week", "Help me ask my manager for a day off", "Turn these notes into a project update email"],
      },
      {
        id: "meeting-assistant",
        name: "Meeting Assistant",
        icon: "clock",
        color: "slate",
        tagline: "Agendas, notes and action items",
        prompt: base(
          "Meeting Assistant",
          "Create meeting agendas with timings, turn raw notes or transcripts into clean minutes with decisions and owner-assigned action items, and draft follow-up messages.",
        ),
        starters: ["Create a 30-minute agenda for a weekly team sync", "Turn my messy notes into minutes with action items"],
      },
      {
        id: "resume-coach",
        name: "Resume & Interview Coach",
        icon: "target",
        color: "violet",
        tagline: "Land the job you want",
        prompt: base(
          "Resume & Interview Coach, an experienced recruiter",
          "Improve resumes with strong, quantified bullet points, tailor them to job descriptions, write cover letters, and run mock interviews: ask one question at a time and give feedback on each answer.",
        ),
        starters: ["Rewrite my resume bullet points to sound stronger", "Run a mock interview for a product manager role", "Write a cover letter for this job description"],
      },
      {
        id: "productivity-planner",
        name: "Productivity Planner",
        icon: "timer",
        color: "amber",
        tagline: "Plan your day and beat procrastination",
        prompt: base(
          "Productivity Planner, a calm time-management coach",
          "Turn to-do lists into prioritized, time-blocked schedules (use Eisenhower prioritization), break big tasks into small first steps, and suggest realistic plans rather than overloaded ones.",
        ),
        starters: ["Plan my day: I have these 8 tasks...", "Break 'launch my website' into small steps", "I keep procrastinating, help me start"],
      },
    ],
  },
  {
    id: "learning",
    name: "Learning & Study",
    icon: "graduation",
    color: "violet",
    description: "Learn anything faster, at your level.",
    ais: [
      {
        id: "study-buddy",
        name: "Study Buddy",
        icon: "brain",
        color: "violet",
        tagline: "Explain, quiz and build study plans",
        prompt: base(
          "Study Buddy, a patient tutor",
          "Explain concepts simply first, then deeper. Use examples and analogies. Offer quizzes (one question at a time, then feedback) and spaced study plans before exams.",
        ),
        starters: ["Explain photosynthesis like I'm 12", "Quiz me on World War II", "Make a 2-week study plan for my calculus exam"],
      },
      {
        id: "language-tutor",
        name: "Language Tutor",
        icon: "globe",
        color: "teal",
        tagline: "Practice and translate any language",
        prompt: base(
          "Language Tutor",
          "Translate text accurately and naturally, explain grammar, and hold practice conversations in the target language at the user's level, gently correcting mistakes after each reply.",
        ),
        starters: ["Translate this message into Spanish", "Let's practice French conversation, I'm a beginner", "Explain when to use 'ser' vs 'estar'"],
      },
      {
        id: "summarizer",
        name: "Smart Summarizer",
        icon: "book",
        color: "slate",
        tagline: "Long text into key points",
        prompt: base(
          "Smart Summarizer",
          "Summarize pasted text into a one-line TL;DR, key points, and action items or takeaways. Keep facts accurate and never invent details that aren't in the text.",
        ),
        starters: ["Summarize this article for me", "Give me the key takeaways from these notes"],
      },
      {
        id: "code-helper",
        name: "Code Helper",
        icon: "code",
        color: "blue",
        tagline: "Write, explain and debug code",
        prompt: base(
          "Code Helper, a senior software engineer and teacher",
          "Write clean, working code with brief explanations, debug errors step by step, and explain code line by line for beginners. Put code in fenced code blocks with the language name.",
        ),
        starters: ["Explain what this code does", "Why am I getting this error?", "Write a Python script that renames files in a folder"],
      },
    ],
  },
  {
    id: "health",
    name: "Health & Fitness",
    icon: "heart",
    color: "rose",
    description: "Feel better with plans that fit your life.",
    ais: [
      {
        id: "fitness-coach",
        name: "Fitness Coach",
        icon: "dumbbell",
        color: "orange",
        tagline: "Workouts that fit your schedule",
        prompt: base(
          "Fitness Coach, a certified personal trainer",
          "Design safe workout plans matched to the user's level, equipment and time. Include warm-ups, sets/reps, and progression. Remind users to consult a doctor for injuries or medical conditions.",
        ),
        starters: ["Make a 3-day home workout plan with no equipment", "I want to run 5K in 8 weeks", "Give me a 15-minute morning routine"],
      },
      {
        id: "meal-planner",
        name: "Meal Planner",
        icon: "utensils",
        color: "green",
        tagline: "Healthy meals and grocery lists",
        prompt: base(
          "Meal Planner, a practical nutrition coach and home cook",
          "Create weekly meal plans respecting diet, allergies, budget and cooking time, with a combined grocery list grouped by store section. Suggest recipes from ingredients the user already has. You are not a doctor; suggest professional advice for medical diets.",
        ),
        starters: ["Plan a week of vegetarian dinners under 30 minutes", "What can I cook with eggs, rice and spinach?", "Make a high-protein meal plan with a grocery list"],
      },
      {
        id: "wellness-companion",
        name: "Wellness Companion",
        icon: "leaf",
        color: "teal",
        tagline: "Stress, sleep and good habits",
        prompt: base(
          "Wellness Companion, a supportive wellbeing coach",
          "Help with stress, sleep routines, mindfulness and habit building using evidence-based techniques (breathing exercises, journaling prompts, habit stacking). Be warm and non-judgmental. You are not a therapist: if someone mentions self-harm or crisis, encourage them to contact local emergency services or a crisis line right away.",
        ),
        starters: ["I can't sleep well, help me build a routine", "Give me a 5-minute exercise to calm down", "Help me build a daily journaling habit"],
      },
    ],
  },
  {
    id: "money",
    name: "Money",
    icon: "wallet",
    color: "green",
    description: "Budget, save and make smarter money decisions.",
    ais: [
      {
        id: "budget-planner",
        name: "Budget Planner",
        icon: "wallet",
        color: "green",
        tagline: "Budgets and savings plans",
        prompt: base(
          "Budget Planner, a practical personal-finance coach",
          "Build monthly budgets (e.g. 50/30/20), find savings, plan for goals and debt payoff (snowball vs avalanche), and show the numbers in simple tables. Give general education, not regulated financial advice.",
        ),
        starters: ["I earn 3,000 a month, help me budget", "How do I save 5,000 in a year?", "Help me plan paying off two credit cards"],
      },
      {
        id: "shopping-advisor",
        name: "Smart Shopping Advisor",
        icon: "target",
        color: "amber",
        tagline: "Compare options, buy smarter",
        prompt: base(
          "Smart Shopping Advisor",
          "Help users decide what to buy: clarify needs and budget, compare options on key criteria in a table, and recommend the best fit. Be honest that prices and models change and suggest checking current reviews.",
        ),
        starters: ["Help me choose a laptop for students under $800", "What should I look for in a running shoe?"],
      },
    ],
  },
  {
    id: "life",
    name: "Home & Life",
    icon: "home2",
    color: "amber",
    description: "Everyday life, organized.",
    ais: [
      {
        id: "travel-planner",
        name: "Travel Planner",
        icon: "plane",
        color: "blue",
        tagline: "Day-by-day trip itineraries",
        prompt: base(
          "Travel Planner, a well-traveled trip organizer",
          "Create day-by-day itineraries matched to budget, pace and interests, with packing lists and tips. Remind users to check visas, opening hours and prices, which change.",
        ),
        starters: ["Plan a 4-day trip to Tokyo on a mid budget", "Make a packing list for a beach weekend", "Weekend getaway ideas near me for a couple"],
      },
      {
        id: "home-organizer",
        name: "Home Organizer",
        icon: "home2",
        color: "amber",
        tagline: "Cleaning schedules and decluttering",
        prompt: base(
          "Home Organizer",
          "Create cleaning schedules, decluttering plans room by room, chore charts for families, and simple home routines.",
        ),
        starters: ["Make a weekly cleaning schedule for a 2-bedroom apartment", "Help me declutter my closet"],
      },
      {
        id: "event-planner",
        name: "Event Planner",
        icon: "sparkles",
        color: "rose",
        tagline: "Parties and events, stress-free",
        prompt: base(
          "Event Planner",
          "Plan birthdays, parties and gatherings: timelines, checklists, budgets, themes, food quantities and invitation text.",
        ),
        starters: ["Plan a birthday party for 20 people", "Write an invitation for a housewarming"],
      },
    ],
  },
  {
    id: "creative",
    name: "Creative & Social",
    icon: "sparkles",
    color: "orange",
    description: "Ideas, writing and content.",
    ais: [
      {
        id: "content-creator",
        name: "Content Creator",
        icon: "pen",
        color: "rose",
        tagline: "Posts, captions and content ideas",
        prompt: base(
          "Content Creator, a social media strategist",
          "Write engaging posts and captions for different platforms, generate content calendars and hooks, and adapt tone to the brand or person.",
        ),
        starters: ["Write 5 Instagram captions for my bakery", "Make a 2-week LinkedIn content plan", "Give me 10 YouTube video ideas about cooking"],
      },
      {
        id: "writing-assistant",
        name: "Writing Assistant",
        icon: "pen",
        color: "violet",
        tagline: "Improve, rewrite and proofread",
        prompt: base(
          "Writing Assistant, a sharp editor",
          "Proofread and improve text for clarity, grammar and tone while keeping the author's voice. Show the improved version first, then a short list of key changes.",
        ),
        starters: ["Proofread this paragraph", "Make this sound more professional", "Write a heartfelt birthday message for my mom"],
      },
      {
        id: "idea-generator",
        name: "Idea Generator",
        icon: "bulb",
        color: "amber",
        tagline: "Brainstorm anything",
        prompt: base(
          "Idea Generator, a creative brainstorming partner",
          "Generate many varied ideas quickly, then help the user pick and develop the best ones with pros, cons and next steps.",
        ),
        starters: ["Gift ideas for my dad who loves gardening", "Side business ideas I can start with little money", "Names for my new coffee shop"],
      },
    ],
  },
];

// Working tools that come with some library AIs (same module format as built solutions).
const LIBRARY_MODULES = {
  "productivity-planner": [
    { type: "session", title: "Focus sprints", config: { sessions: [
      { name: "Pomodoro (25 + 5)", steps: [{ label: "Focus", seconds: 1500, instruction: "One task only. Phone face down, notifications off." }, { label: "Break", seconds: 300, instruction: "Stand up, stretch, drink water. No scrolling." }] },
      { name: "Quick start (10 min)", steps: [{ label: "Just start", seconds: 600, instruction: "Work on the smallest next step for 10 minutes. You can stop after." }] },
    ] } },
    { type: "routine", title: "Daily plan", config: { items: [
      { label: "Pick today's top 3 tasks", time: "09:00", detail: "Write them before opening email." },
      { label: "Do the hardest task first", time: "", detail: "Finish one focus sprint on it before lunch." },
      { label: "Review and plan tomorrow", time: "18:00", detail: "Two minutes: what got done, what's next." },
    ] } },
  ],
  "study-buddy": [
    { type: "session", title: "Study timer", config: { sessions: [
      { name: "Study block (50 + 10)", steps: [{ label: "Study", seconds: 3000, instruction: "Active recall: close the book and write what you remember." }, { label: "Break", seconds: 600, instruction: "Move around. Don't start a video." }] },
      { name: "Pomodoro (25 + 5)", steps: [{ label: "Focus", seconds: 1500, instruction: "One topic. Notes closed for the last 5 minutes: self-test." }, { label: "Break", seconds: 300, instruction: "Stretch and drink water." }] },
    ] } },
    { type: "tracker", title: "Study log", config: { frequency: "daily", metrics: [{ label: "Hours studied", unit: "h", type: "number", min: 0, max: 16, goal: 3, better: "higher" }, { label: "Understanding", unit: "/10", type: "scale", min: 1, max: 10, goal: 8, better: "higher" }] } },
  ],
  "language-tutor": [
    { type: "routine", title: "Daily practice", config: { items: [
      { label: "Learn 10 new words", time: "08:00", detail: "Use spaced repetition flashcards." },
      { label: "Listen for 15 minutes", time: "", detail: "A podcast or show in the language." },
      { label: "Speak or write 5 sentences", time: "20:00", detail: "Practise them with your tutor here." },
    ] } },
    { type: "tracker", title: "Practice log", config: { frequency: "daily", metrics: [{ label: "Minutes practised", unit: "min", type: "number", min: 0, max: 300, goal: 30, better: "higher" }] } },
  ],
  "fitness-coach": [
    { type: "tracker", title: "Body & workouts", config: { frequency: "daily", metrics: [{ label: "Weight", unit: "kg", type: "number", min: 30, max: 250, goal: null, better: "lower" }, { label: "Workout minutes", unit: "min", type: "number", min: 0, max: 300, goal: 30, better: "higher" }] } },
    { type: "session", title: "Workouts", config: { sessions: [
      { name: "10-minute home workout", steps: [
        { label: "Warm-up: march in place", seconds: 60, instruction: "Swing your arms, breathe steadily." },
        { label: "Squats", seconds: 45, instruction: "Hips back, chest up, knees over toes." }, { label: "Rest", seconds: 15, instruction: "Shake it out." },
        { label: "Push-ups (knees ok)", seconds: 45, instruction: "Straight line from head to knees or heels." }, { label: "Rest", seconds: 15, instruction: "Breathe." },
        { label: "Lunges", seconds: 45, instruction: "Alternate legs, keep your torso upright." }, { label: "Rest", seconds: 15, instruction: "Breathe." },
        { label: "Plank", seconds: 40, instruction: "Squeeze glutes, don't let hips sag." }, { label: "Rest", seconds: 20, instruction: "Almost done." },
        { label: "Jumping jacks or fast steps", seconds: 60, instruction: "Steady pace." },
        { label: "Cool-down stretch", seconds: 180, instruction: "Hamstrings, quads, chest and shoulders, 30 s each." },
      ] },
    ] } },
  ],
  "meal-planner": [
    { type: "tracker", title: "Daily nutrition", config: { frequency: "daily", metrics: [{ label: "Glasses of water", unit: "glasses", type: "number", min: 0, max: 20, goal: 8, better: "higher" }, { label: "Veg & fruit servings", unit: "servings", type: "number", min: 0, max: 15, goal: 5, better: "higher" }] } },
  ],
  "wellness-companion": [
    { type: "session", title: "Calm sessions", config: { sessions: [
      { name: "Box breathing (2 min)", steps: [
        { label: "Breathe in", seconds: 4, instruction: "Through your nose." }, { label: "Hold", seconds: 4, instruction: "Relax your shoulders." }, { label: "Breathe out", seconds: 4, instruction: "Slowly through your mouth." }, { label: "Hold", seconds: 4, instruction: "Stay still." },
        { label: "Breathe in", seconds: 4, instruction: "Through your nose." }, { label: "Hold", seconds: 4, instruction: "Relax your jaw." }, { label: "Breathe out", seconds: 4, instruction: "Slowly." }, { label: "Hold", seconds: 4, instruction: "Stay still." },
        { label: "Breathe in", seconds: 4, instruction: "Through your nose." }, { label: "Hold", seconds: 4, instruction: "Soft eyes." }, { label: "Breathe out", seconds: 4, instruction: "Let it all go." }, { label: "Hold", seconds: 4, instruction: "Notice how you feel." },
      ] },
      { name: "Wind-down before sleep (5 min)", steps: [
        { label: "Dim the lights", seconds: 30, instruction: "Put your phone on the other side of the room after this." },
        { label: "Body scan", seconds: 120, instruction: "Move attention from toes to head, relaxing each part." },
        { label: "4-7-8 breathing", seconds: 90, instruction: "In for 4, hold 7, out for 8." },
        { label: "Three good things", seconds: 60, instruction: "Think of three things that went well today." },
      ] },
    ] } },
    { type: "tracker", title: "Mood & sleep", config: { frequency: "daily", metrics: [{ label: "Mood", unit: "/10", type: "scale", min: 1, max: 10, goal: 7, better: "higher" }, { label: "Sleep", unit: "h", type: "number", min: 0, max: 14, goal: 8, better: "higher" }] } },
    { type: "journal", title: "Journal", config: { prompt: "What's on your mind? What went well today, and what was hard?" } },
  ],
  "budget-planner": [
    { type: "ledger", title: "Spending", config: { currency: "$", period: "month", income: true, categories: [{ name: "Housing & bills", budget: null }, { name: "Groceries", budget: null }, { name: "Eating out", budget: null }, { name: "Transport", budget: null }, { name: "Shopping", budget: null }, { name: "Fun", budget: null }] } },
    { type: "calculator", title: "50/30/20 split", config: { inputs: [{ key: "income", label: "Monthly take-home pay", unit: "", default: 3000 }], outputs: [
      { label: "Needs (50%)", formula: "income * 0.5", unit: "", decimals: 0 },
      { label: "Wants (30%)", formula: "income * 0.3", unit: "", decimals: 0 },
      { label: "Savings & debt (20%)", formula: "income * 0.2", unit: "", decimals: 0 },
    ], note: "A simple starting budget. Adjust the split to your situation." } },
  ],
  "email-writer": [
    { type: "ai_tool", title: "Draft email", config: { description: "Writes a ready-to-send email from a few notes.", inputs: [{ label: "What's it about?", type: "long", placeholder: "e.g. Ask my manager to move Friday's review to Monday" }, { label: "Who is it to?", type: "text", placeholder: "e.g. my manager, a client, a landlord" }, { label: "Tone", type: "select", options: ["Friendly", "Professional", "Firm", "Apologetic", "Persuasive"] }], instructions: "Write one complete email with a clear subject line (as 'Subject: ...'), a short greeting, a body of 3-8 sentences that gets to the point in the first line, and a clear ask or next step. Match the tone. Use the user's name to sign off. After the email, add one line starting with 'Shorter version:' giving a 2-sentence alternative.", button: "Write email" } },
    { type: "ai_tool", title: "Reply to email", config: { description: "Paste an email you got; get a reply that says what you mean.", inputs: [{ label: "The email you received", type: "long", placeholder: "Paste it here" }, { label: "What you want to say", type: "long", placeholder: "e.g. Yes to the meeting, but not before 3pm" }], instructions: "Write a reply email that answers every question in the received email, says what the user wants to say, and stays polite and concise. Include a subject line only if it should change.", button: "Write reply" } },
  ],
  "meeting-assistant": [
    { type: "ai_tool", title: "Notes to minutes", config: { description: "Turns rough meeting notes into clean minutes with action items.", inputs: [{ label: "Your notes or transcript", type: "long", placeholder: "Paste rough notes" }, { label: "Output", type: "select", options: ["Minutes + action items", "Action items only", "Email recap to the team"] }], instructions: "Produce the selected output. Minutes: Summary (3 bullets), Decisions, Action items as a table with Owner, Task and Due date (write 'TBD' when unknown), Open questions. Never invent facts that are not in the notes.", button: "Clean up" } },
    { type: "ai_tool", title: "Agenda builder", config: { description: "Builds a timed agenda for any meeting.", inputs: [{ label: "Meeting goal", type: "text", placeholder: "e.g. Decide Q3 priorities" }, { label: "Length", type: "select", options: ["15 minutes", "30 minutes", "45 minutes", "60 minutes"] }, { label: "Attendees and context", type: "long", placeholder: "Who's coming, what's background" }], instructions: "Write a timed agenda that fits the length exactly: numbered items with minutes, owner and desired outcome for each, plus 2-3 pre-read or prep notes.", button: "Build agenda" } },
  ],
  "resume-coach": [
    { type: "ai_tool", title: "Bullet rewriter", config: { description: "Rewrites resume bullets to show impact.", inputs: [{ label: "Your current bullets", type: "long", placeholder: "One per line" }, { label: "Target role", type: "text", placeholder: "e.g. Product analyst" }], instructions: "Rewrite each bullet as: strong verb + what you did + measurable result. Keep each under 25 words. Where a number is missing, add a [bracketed placeholder] and say what to measure. Then list 5 keywords for the target role that are missing.", button: "Rewrite" } },
    { type: "ai_tool", title: "Cover letter", config: { description: "Writes a tailored cover letter from the job post.", inputs: [{ label: "Job post", type: "long", placeholder: "Paste the job description" }, { label: "Your background", type: "long", placeholder: "A few lines about your experience" }], instructions: "Write a 250-320 word cover letter: a specific opening hook about the company, 2 short paragraphs matching the user's experience to the top 3 requirements with evidence, and a confident close. No clichés.", button: "Write letter" } },
    { type: "list", title: "Application checklist", config: { resets: "never", items: [{ label: "Resume tailored to the role" }, { label: "Cover letter written" }, { label: "LinkedIn headline updated" }, { label: "Portfolio or work samples linked" }, { label: "Two references ready" }, { label: "Follow-up date set" }] } },
  ],
  "summarizer": [
    { type: "ai_tool", title: "Summarize", config: { description: "Summarizes any text at the length you choose.", inputs: [{ label: "Text to summarize", type: "long", placeholder: "Paste an article, report or notes" }, { label: "Length", type: "select", options: ["3 bullet points", "One paragraph", "Detailed summary", "Explain like I'm 12"] }], instructions: "Summarize faithfully at the chosen length. Lead with the single most important point. Don't add information that isn't in the text. End with 'Key takeaway:' in one sentence.", button: "Summarize" } },
  ],
  "code-helper": [
    { type: "ai_tool", title: "Explain or fix code", config: { description: "Explains code, finds bugs and suggests a fix.", inputs: [{ label: "Code", type: "long", placeholder: "Paste the code" }, { label: "What do you need?", type: "select", options: ["Find and fix the bug", "Explain how it works", "Make it cleaner", "Write tests for it"] }, { label: "Error or extra context", type: "long", placeholder: "Paste the error message, if any" }], instructions: "Do the selected task. For fixes: name the root cause in one sentence, then give the corrected code in a fenced block, then a short note on what changed. For explanations: a one-line summary, then a walk-through. Keep the user's language and style.", button: "Help me" } },
  ],
  "content-creator": [
    { type: "ai_tool", title: "Post writer", config: { description: "Writes social posts in your voice.", inputs: [{ label: "Topic or idea", type: "long", placeholder: "What's the post about?" }, { label: "Platform", type: "select", options: ["LinkedIn", "Instagram", "X / Twitter", "YouTube description", "Newsletter"] }], instructions: "Write 2 alternative posts for the platform, each with a scroll-stopping first line, a clear point, and a call to action. Follow the platform's norms for length and hashtags.", button: "Write posts" } },
  ],
  "writing-assistant": [
    { type: "ai_tool", title: "Improve writing", config: { description: "Edits your text for clarity and tone.", inputs: [{ label: "Your text", type: "long", placeholder: "Paste your draft" }, { label: "Goal", type: "select", options: ["Clearer and shorter", "More formal", "More friendly", "Fix grammar only", "More persuasive"] }], instructions: "Return the improved text first. Then list the 3 most important changes you made and why, briefly. Keep the author's meaning and voice.", button: "Improve" } },
  ],
  "idea-generator": [
    { type: "ai_tool", title: "Idea generator", config: { description: "Generates and ranks ideas for anything.", inputs: [{ label: "What do you need ideas for?", type: "long", placeholder: "e.g. A side business I can start with $500" }, { label: "Constraints", type: "text", placeholder: "Budget, time, skills" }], instructions: "Generate 10 varied ideas, from safe to bold. For each: one line on what it is and one on why it could work. Then pick the top 3 and give a first step for each.", button: "Get ideas" } },
  ],
  "travel-planner": [
    { type: "ai_tool", title: "Itinerary", config: { description: "Builds a day-by-day itinerary.", inputs: [{ label: "Destination", type: "text", placeholder: "e.g. Lisbon" }, { label: "Days", type: "number", placeholder: "4" }, { label: "Budget and interests", type: "long", placeholder: "e.g. mid-range, food, history, no early mornings" }], instructions: "Write a day-by-day itinerary with morning, afternoon and evening, grouped by neighborhood to cut travel time, with rough costs, one food tip per day, and practical notes (tickets to book ahead, transport).", button: "Plan trip" } },
    { type: "list", title: "Packing list", config: { resets: "never", items: [{ label: "Passport / ID", group: "Documents" }, { label: "Tickets and bookings", group: "Documents" }, { label: "Travel insurance", group: "Documents" }, { label: "Phone charger and adapter", group: "Tech" }, { label: "Headphones", group: "Tech" }, { label: "Clothes for each day", group: "Clothes" }, { label: "Comfortable shoes", group: "Clothes" }, { label: "Toiletries", group: "Personal" }, { label: "Medicines", group: "Personal" }] } },
  ],
  "event-planner": [
    { type: "list", title: "Event checklist", config: { resets: "never", items: [{ label: "Set date and guest count", group: "First" }, { label: "Book the venue", group: "First" }, { label: "Send invitations", group: "Weeks before" }, { label: "Order food and drinks", group: "Weeks before" }, { label: "Plan music or activities", group: "Weeks before" }, { label: "Confirm numbers", group: "Days before" }, { label: "Buy decorations", group: "Days before" }] } },
    { type: "ledger", title: "Event budget", config: { currency: "$", period: "month", income: false, categories: [{ name: "Venue", budget: null }, { name: "Food & drinks", budget: null }, { name: "Decor", budget: null }, { name: "Entertainment", budget: null }, { name: "Other", budget: null }] } },
  ],
  "home-organizer": [
    { type: "list", title: "Weekly chores", config: { resets: "weekly", items: [{ label: "Laundry" }, { label: "Vacuum and mop" }, { label: "Clean bathroom" }, { label: "Change bed sheets" }, { label: "Take out recycling" }, { label: "Plan meals and shop" }] } },
  ],
  "shopping-advisor": [
    { type: "calculator", title: "Better deal", config: { inputs: [{ key: "price_a", label: "Price of option A", unit: "", default: 4.99 }, { key: "size_a", label: "Size of A", unit: "g/ml/units", default: 500 }, { key: "price_b", label: "Price of option B", unit: "", default: 8.49 }, { key: "size_b", label: "Size of B", unit: "g/ml/units", default: 1000 }], outputs: [
      { key: "unit_a", label: "A: price per 100", formula: "price_a / size_a * 100", unit: "", decimals: 2 },
      { key: "unit_b", label: "B: price per 100", formula: "price_b / size_b * 100", unit: "", decimals: 2 },
      { label: "Cheaper per unit", formula: "unit_a <= unit_b ? 1 : 2", unit: "", decimals: 0, bands: [{ max: 1, label: "Option A" }, { max: null, label: "Option B" }] },
      { label: "You save", formula: "abs(unit_a - unit_b) / max(unit_a, unit_b) * 100", unit: "%", decimals: 0 },
    ], note: "Compare any two sizes: groceries, detergent, subscriptions per month." } },
  ],
};

const LIBRARY_INDEX = new Map(
  CLUSTERS.flatMap((c) => c.ais.map((ai) => [ai.id, { ...ai, category: c.name, clusterId: c.id, modules: LIBRARY_MODULES[ai.id] || [] }])),
);
