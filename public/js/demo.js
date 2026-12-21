// Demo engine: used when no AI is available. Builds complete, working solutions from templates.

function demoTopic(problem) {
  const t = problem.toLowerCase();
  if (/(interview|public speaking|presentation|speech|speak|spoken|accent|pronunciation|conversation|fluent|stammer|stutter|confidence talking|language|english|spanish|french|german|hindi)/.test(t)) return "speaking";
  if (/(skin|acne|pimple|rash|eczema|plant|garden|balcony|crop|leaf|meal|calorie|food photo|posture|hair|wound|scar|mould|mold)/.test(t)) return "visual";
  if (/(eye|eyes|glasses|specs|spectacle|vision|eyesight|myopia|lens|squint|blurry|short.?sight|long.?sight)/.test(t)) return "eyes";
  if (/(weight|kg|lbs|fat|gym|fit|workout|exercise|muscle|run|belly)/.test(t)) return "fitness";
  if (/(sleep|insomnia|tired|stress|anxious|anxiety|calm|burnout|wake)/.test(t)) return "sleep";
  if (/(money|budget|save|saving|debt|spend|salary|expense|delivery)/.test(t)) return "money";
  if (/(study|exam|thesis|procrastinat|focus|learn|homework|course|productive|distract)/.test(t)) return "focus";
  return "generic";
}

function demoQuestions(problem, facts) {
  const topic = demoTopic(problem);
  const Q = {
    eyes: [
      { question: "Do you know your current prescription?", placeholder: "e.g. -2.25 both eyes", options: ["Mild (up to -2)", "Moderate (-2 to -5)", "High (beyond -5)", "Don't know"] },
      { question: "How many hours a day are you on screens?", placeholder: "e.g. 9 hours", options: ["Under 4", "4-8", "8-12", "12+"] },
      { question: "Which matters most to you?", placeholder: "", options: ["Stop wearing glasses", "Stop my eyes getting worse", "Less eye strain", "All of these"] },
      { question: "Would you consider laser surgery or special lenses if you qualify?", placeholder: "", options: ["Yes", "Maybe, tell me more", "No, natural only"] },
    ],
    fitness: [
      { question: "What's your current weight and target?", placeholder: "e.g. 82 kg → 74 kg", options: [] },
      { question: "How much time can you exercise on most days?", placeholder: "", options: ["10-15 min", "30 min", "45-60 min"] },
      { question: "Where will you work out?", placeholder: "", options: ["At home, no equipment", "Gym", "Outdoors"] },
      { question: "Any injuries or limits?", placeholder: "e.g. bad knee", options: ["None", "Knees", "Back", "Other"] },
    ],
    sleep: [
      { question: "What time do you go to bed and wake up now?", placeholder: "e.g. 1:30 am / 8:00 am", options: [] },
      { question: "What keeps you up?", placeholder: "", options: ["Phone / scrolling", "Racing thoughts", "Work late", "Noise / light"] },
      { question: "What time do you need to wake up?", placeholder: "e.g. 6:30", options: ["6:00", "7:00", "8:00"] },
    ],
    money: [
      { question: "What's your monthly take-home income?", placeholder: "e.g. 3,000", options: [] },
      { question: "Where does most money go that you'd like to cut?", placeholder: "", options: ["Food delivery", "Shopping", "Subscriptions", "Going out"] },
      { question: "What are you saving for, and how much?", placeholder: "e.g. 5,000 emergency fund", options: [] },
    ],
    focus: [
      { question: "What do you need to get done, and by when?", placeholder: "e.g. thesis draft by March 15", options: [] },
      { question: "What usually pulls you away?", placeholder: "", options: ["Phone", "YouTube / social media", "Don't know where to start", "Low energy"] },
      { question: "When do you have the most energy?", placeholder: "", options: ["Morning", "Afternoon", "Evening", "Late night"] },
      { question: "How long can you focus right now before drifting?", placeholder: "", options: ["5-10 min", "20-30 min", "45+ min"] },
    ],
    speaking: [
      { question: "What exactly do you need to speak for, and when?", placeholder: "e.g. a job interview on the 20th", options: [] },
      { question: "What happens when you speak now?", placeholder: "", options: ["I freeze or blank", "I ramble", "I say 'um' a lot", "Nervous voice"] },
      { question: "Which language?", placeholder: "", options: ["English", "Spanish", "Hindi", "Other"] },
    ],
    visual: [
      { question: "What do you want checked, and what does it look like now?", placeholder: "e.g. acne on my cheeks, red bumps", options: [] },
      { question: "How long has it been like this?", placeholder: "", options: ["Under a month", "1-6 months", "Over 6 months"] },
      { question: "What have you tried already?", placeholder: "e.g. face wash, cream", options: ["Nothing yet", "Products from a shop", "A professional"] },
    ],
    generic: [
      { question: "Where are you right now with this?", placeholder: "e.g. just starting, tried before", options: ["Just starting", "Tried before, got stuck", "Making progress"] },
      { question: "How much time can you give it each day?", placeholder: "", options: ["10-15 minutes", "30 minutes", "1 hour+"] },
      { question: "What would success look like, and by when?", placeholder: "e.g. in 2 months I want to...", options: [] },
    ],
  };
  return { known: facts.slice(-3).map((f) => f.text), questions: Q[topic] || Q.generic };
}

const DEMO_TEMPLATES = {
  eyes: (p, a) => ({
    title: "Clear Sight Plan", icon: "eye", color: "teal", category: "Health",
    tagline: "Test, protect and improve your eyesight",
    summary: "Exercises can't change your prescription, so this plan does what actually helps: it measures your vision regularly, cuts eye strain, slows further worsening, and walks you through the proven ways to stop needing glasses (laser surgery or ortho-k lenses) with an optometrist.",
    modules: [
      { type: "vision_test", title: "Eye test", config: {} },
      { type: "routine", title: "Eye care", config: { items: [
        { label: "Take 20-20-20 breaks", time: "", detail: "Every 20 minutes of screen time, look 20 feet away for 20 seconds." },
        { label: "Do your eye exercise session", time: "19:00", detail: "Five minutes to relax focusing muscles after work." },
        { label: "Spend 1 hour outdoors in daylight", time: "", detail: "Daylight is linked to slower myopia progression." },
        { label: "Keep screens at arm's length", time: "", detail: "Raise text size instead of leaning in." },
        { label: "Screens off 30 minutes before bed", time: "22:30", detail: "Gives tired eyes a rest and helps sleep." },
      ] } },
      { type: "session", title: "Eye exercises", config: { sessions: [
        { name: "Eye relax (5 min)", steps: [
          { label: "Palming", seconds: 60, instruction: "Rub your hands warm and cup them over closed eyes. Breathe slowly." },
          { label: "Blink reset", seconds: 30, instruction: "Blink gently every 2 seconds to re-wet your eyes." },
          { label: "Near-far focus", seconds: 90, instruction: "Hold a thumb 25 cm away. Focus on it for 5 s, then on something far for 5 s. Repeat." },
          { label: "Figure eights", seconds: 60, instruction: "Trace a large sideways 8 on the wall with your eyes, slowly." },
          { label: "Look far away", seconds: 60, instruction: "Look out of a window at the farthest point you can see." },
        ] },
      ] } },
      { type: "reminders", title: "Reminders", config: { items: [
        { label: "20-20-20 break", time: "11:00", days: [1, 2, 3, 4, 5], message: "Look 20 feet away for 20 seconds." },
        { label: "20-20-20 break", time: "15:00", days: [1, 2, 3, 4, 5], message: "Eyes off the screen: look far away for 20 seconds." },
        { label: "Eye exercises", time: "19:00", days: [0, 1, 2, 3, 4, 5, 6], message: "Time for your 5-minute eye relax session." },
        { label: "Weekly eye test", time: "10:00", days: [0], message: "Retake your eye test to track changes." },
      ] } },
      { type: "tracker", title: "Eye log", config: { frequency: "daily", metrics: [
        { label: "Screen time", unit: "h", type: "number", min: 0, max: 18, goal: 6, better: "lower" },
        { label: "Eye strain", unit: "/10", type: "scale", min: 1, max: 10, goal: 3, better: "lower" },
        { label: "Time outdoors", unit: "min", type: "number", min: 0, max: 600, goal: 60, better: "higher" },
      ] } },
      { type: "recommendations", title: "Options", config: { items: [
        { title: "Book a full eye exam with an optometrist", why: "Gets your exact prescription and corneal thickness, which decide what will work for you.", type: "professional", effort: "low" },
        { title: "Ask about laser surgery (LASIK, SMILE or PRK)", why: "The most reliable way to stop wearing glasses if your eyes are stable and you're over 18.", type: "professional", effort: "high" },
        { title: "Ask about ortho-k night lenses", why: "Reshape the cornea overnight so you can see clearly without glasses during the day.", type: "product", effort: "medium" },
        { title: "Try daily contact lenses", why: "A quick way to go glasses-free day to day while you decide.", type: "product", effort: "low" },
        { title: "Raise text size and lower brightness", why: "Reduces squinting and strain on long screen days.", type: "habit", effort: "low" },
        { title: "Eat leafy greens and oily fish", why: "Lutein and omega-3s support eye health (they won't change your prescription).", type: "food", effort: "low" },
      ] } },
      { type: "milestones", title: "Roadmap", config: { items: [
        { title: "Record your baseline eye test", detail: "Test each eye in this app.", week: 1 },
        { title: "Get a professional eye exam", detail: "Ask for your prescription and whether you're a candidate for surgery or ortho-k.", week: 2 },
        { title: "Eye-care routine 5 days a week", detail: "Build the habit before judging results.", week: 4 },
        { title: "Decide on your glasses-free option", detail: "Compare surgery, ortho-k and contacts with your optometrist.", week: 6 },
        { title: "Retest and compare", detail: "Check your eye test history for changes.", week: 8 },
      ] } },
      { type: "guide", title: "Guide", config: { cards: [
        { title: "Can exercises remove glasses?", body: "No. Short-sightedness comes from the eye's shape, which exercises can't change. They do relieve strain and tired eyes." },
        { title: "What actually removes the need", body: "Laser surgery permanently reshapes the cornea. Ortho-k lenses do it temporarily overnight. Contact lenses replace glasses day to day." },
        { title: "Slowing it down", body: "Time outdoors, regular breaks from close work and good lighting are linked to slower worsening, especially in younger people." },
        { title: "See a doctor if", body: "You notice sudden blurry vision, flashes, floaters, a curtain over your vision, eye pain or wavy lines on the Amsler grid." },
      ] } },
    ],
    coach_prompt: `You are ${p.name}'s eye-care coach. Their goal: ${a}. Be honest that eye exercises do not cure refractive errors; focus on strain relief, slowing progression, regular testing, and real options (optometrist exam, LASIK/SMILE/PRK, ortho-k, contacts). Use their eye test results and logs. Recommend a professional for any sudden change.`,
    first_message: `Hi ${p.name}! Let's start by measuring where you are: open **Eye test** and test each eye. Then book a professional eye exam this week (it's your first milestone).`,
    starters: ["How do I read my eye test result?", "Am I a candidate for laser surgery?", "What should I ask the optometrist?", "My eyes feel tired today"],
    memory: ["Wants to stop needing glasses"],
  }),
  fitness: (p, a) => ({
    title: "Fit From Home", icon: "dumbbell", color: "orange", category: "Fitness",
    tagline: "Workouts, food habits and weight tracking",
    summary: "Short workouts that fit your day, simple food habits and a weekly weigh-in so you can see the trend instead of daily noise.",
    modules: [
      { type: "tracker", title: "Progress", config: { frequency: "daily", metrics: [{ label: "Weight", unit: "kg", type: "number", min: 30, max: 250, goal: null, better: "lower" }, { label: "Steps", unit: "steps", type: "number", min: 0, max: 40000, goal: 8000, better: "higher" }] } },
      { type: "calculator", title: "Calories", config: { inputs: [{ key: "weight", label: "Weight", unit: "kg", default: 75 }, { key: "height", label: "Height", unit: "cm", default: 172 }, { key: "age", label: "Age", unit: "years", default: 30 }, { key: "male", label: "Male = 1, female = 0", unit: "", default: 1 }, { key: "activity", label: "Activity (1.2 desk - 1.9 very active)", unit: "", default: 1.4 }], outputs: [
        { key: "bmi", label: "BMI", formula: "weight / (height / 100) ^ 2", unit: "", decimals: 1, bands: [{ max: 18.49, label: "Underweight" }, { max: 24.99, label: "Healthy" }, { max: 29.99, label: "Overweight" }, { max: null, label: "Obese" }] },
        { key: "bmr", label: "Calories at rest (BMR)", formula: "10 * weight + 6.25 * height - 5 * age + if(male, 5, -161)", unit: "kcal", decimals: 0 },
        { key: "tdee", label: "Daily calories to maintain", formula: "bmr * activity", unit: "kcal", decimals: 0 },
        { label: "To lose ~0.5 kg a week", formula: "max(tdee - 500, if(male, 1500, 1200))", unit: "kcal", decimals: 0 },
        { label: "Protein target", formula: "weight * 1.6", unit: "g/day", decimals: 0 },
      ], note: "Estimates from the Mifflin-St Jeor formula. Real needs vary; adjust after 2-3 weeks of weigh-ins." } },
      { type: "photo_check", title: "Form check", purpose: "Snap your posture or exercise form and get specific corrections.", config: { description: "Photograph your posture or a held exercise position and get specific form corrections.", what_to_photograph: "you side-on, full body, holding the exercise position (or standing naturally for posture)", instructions: "Assess alignment: head, shoulders, spine, hips, knees. Rate form 1-10 and give the 2 most important corrections.", metrics: [{ label: "Form", unit: "/10", better: "higher" }], camera: "front" } },
      { type: "counter", title: "Water", config: { items: [{ label: "Glasses of water", unit: "", goal: 8, better: "higher", step: 1 }] } },
      { type: "session", title: "Workouts", config: { sessions: [{ name: "20-minute full body", steps: [
        { label: "Warm-up", seconds: 120, instruction: "March in place, arm circles." }, { label: "Squats", seconds: 45, instruction: "Hips back, chest up." }, { label: "Rest", seconds: 15, instruction: "" },
        { label: "Push-ups", seconds: 45, instruction: "Knees down is fine." }, { label: "Rest", seconds: 15, instruction: "" }, { label: "Glute bridges", seconds: 45, instruction: "Squeeze at the top." },
        { label: "Rest", seconds: 15, instruction: "" }, { label: "Plank", seconds: 40, instruction: "Straight line, breathe." }, { label: "Cool-down", seconds: 120, instruction: "Stretch legs and chest." },
      ] }] } },
      { type: "routine", title: "Daily habits", config: { items: [
        { label: "Protein with every meal", time: "", detail: "Eggs, dal, chicken, tofu or Greek yoghurt." },
        { label: "Walk 8,000 steps", time: "", detail: "Take calls walking." }, { label: "Workout", time: "18:30", detail: "Your 20-minute session." },
        { label: "No food after 9 pm", time: "21:00", detail: "Brush your teeth after dinner." },
      ] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Workout time", time: "18:30", days: [1, 2, 3, 4, 5], message: "20 minutes. Press play." }, { label: "Weekly weigh-in", time: "08:00", days: [1], message: "Weigh yourself before breakfast and log it." }] } },
      { type: "milestones", title: "Roadmap", config: { items: [{ title: "First 3 workouts done", detail: "", week: 1 }, { title: "Lose the first 2 kg", detail: "", week: 4 }, { title: "Workout 4x a week for a month", detail: "", week: 6 }, { title: "Halfway to target", detail: "", week: 10 }] } },
    ],
    coach_prompt: `You are ${p.name}'s fitness coach. Goal: ${a}. Use their logged weight and steps. Encourage steady loss of 0.5-1 kg per week.`,
    first_message: `Welcome, ${p.name}! Log today's weight in **Progress**, then do your first 20-minute workout in **Workouts**.`,
    starters: ["Give me a cheap high-protein meal plan", "I missed two workouts", "My weight went up this week"], memory: [],
  }),
  sleep: (p, a) => ({
    title: "Better Sleep", icon: "moon", color: "violet", category: "Mind & Sleep",
    tagline: "A wind-down routine that sticks",
    summary: "A fixed wake time, a calm wind-down and a sleep log so you can see what actually helps you sleep.",
    modules: [
      { type: "tracker", title: "Sleep log", config: { frequency: "daily", metrics: [{ label: "Hours slept", unit: "h", type: "number", min: 0, max: 14, goal: 7.5, better: "higher" }, { label: "Sleep quality", unit: "/10", type: "scale", min: 1, max: 10, goal: 7, better: "higher" }, { label: "Mood", unit: "/10", type: "scale", min: 1, max: 10, goal: 7, better: "higher" }] } },
      { type: "session", title: "Wind-down", config: { sessions: [{ name: "10-minute wind-down", steps: [
        { label: "Phone away", seconds: 30, instruction: "Put it on charge outside reach." }, { label: "4-7-8 breathing", seconds: 120, instruction: "In 4, hold 7, out 8." },
        { label: "Body scan", seconds: 240, instruction: "Relax each part from toes to head." }, { label: "Brain dump", seconds: 180, instruction: "Write tomorrow's worries on paper." },
      ] }] } },
      { type: "routine", title: "Sleep routine", config: { items: [{ label: "Same wake time", time: "07:00", detail: "Even on weekends." }, { label: "No caffeine after 2 pm", time: "14:00", detail: "" }, { label: "Wind-down session", time: "22:30", detail: "" }, { label: "Lights out", time: "23:00", detail: "" }] } },
      { type: "checkup", title: "Sleep check", config: { intro: "How has your sleep been this week?", retake_days: 7, questions: [
        { text: "How long does it take you to fall asleep?", options: [{ label: "Under 15 min", score: 0 }, { label: "15-30 min", score: 1 }, { label: "30-60 min", score: 2 }, { label: "Over an hour", score: 3 }] },
        { text: "How often do you wake up at night?", options: [{ label: "Rarely", score: 0 }, { label: "Once", score: 1 }, { label: "2-3 times", score: 2 }, { label: "Many times", score: 3 }] },
        { text: "How do you feel when you wake up?", options: [{ label: "Refreshed", score: 0 }, { label: "OK", score: 1 }, { label: "Tired", score: 2 }, { label: "Exhausted", score: 3 }] },
        { text: "Do you feel sleepy during the day?", options: [{ label: "No", score: 0 }, { label: "Sometimes", score: 1 }, { label: "Often", score: 2 }, { label: "Always", score: 3 }] },
      ], bands: [{ min: 0, max: 3, label: "Good sleep", advice: "Keep your routine steady." }, { min: 4, max: 7, label: "Some trouble", advice: "Focus on the fixed wake time and wind-down." }, { min: 8, max: 12, label: "Poor sleep", advice: "If this lasts more than a month, talk to a doctor." }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Start winding down", time: "22:30", days: [0, 1, 2, 3, 4, 5, 6], message: "Phone away, start your wind-down session." }] } },
      { type: "journal", title: "Journal", config: { prompt: "What's on your mind tonight?" } },
    ],
    coach_prompt: `You are ${p.name}'s sleep coach. Goal: ${a}. Use CBT-I principles and their sleep log.`,
    first_message: `Hi ${p.name}. Take the **Sleep check** to get your baseline, then do the wind-down session tonight at 22:30.`,
    starters: ["I can't stop thinking at night", "I slept badly, what now?"], memory: [],
  }),
  money: (p, a) => ({
    title: "Money Reset", icon: "wallet", color: "green", category: "Money",
    tagline: "Spend less, save on autopilot",
    summary: "A spending ledger with budgets per category, a savings calculator, a weekly money check and a roadmap that make overspending visible and saving automatic.",
    modules: [
      { type: "ledger", title: "Spending", config: { currency: "$", period: "month", income: true, categories: [{ name: "Rent & bills", budget: 1200 }, { name: "Groceries", budget: 350 }, { name: "Eating out", budget: 150 }, { name: "Transport", budget: 120 }, { name: "Shopping", budget: 100 }, { name: "Fun", budget: 80 }] } },
      { type: "calculator", title: "Savings plan", config: { inputs: [{ key: "income", label: "Monthly income", unit: "$", default: 3000 }, { key: "spending", label: "Monthly spending", unit: "$", default: 2400 }, { key: "goal", label: "Savings goal", unit: "$", default: 5000 }, { key: "saved", label: "Already saved", unit: "$", default: 500 }], outputs: [
        { key: "monthly", label: "You can save per month", formula: "max(income - spending, 0)", unit: "$", decimals: 0 },
        { key: "rate", label: "Savings rate", formula: "income > 0 ? monthly / income * 100 : 0", unit: "%", decimals: 0, bands: [{ max: 9.99, label: "Low" }, { max: 19.99, label: "Healthy" }, { max: null, label: "Excellent" }] },
        { label: "Months to reach your goal", formula: "monthly > 0 ? ceil(max(goal - saved, 0) / monthly) : 0", unit: "months", decimals: 0 },
        { label: "Saving 50/30/20 would be", formula: "income * 0.2", unit: "$/month", decimals: 0 },
      ], note: "The 50/30/20 rule: about 50% needs, 30% wants, 20% savings. Change any number to see your plan update." } },
      { type: "routine", title: "Money habits", config: { items: [{ label: "Log every expense", time: "21:00", detail: "Two minutes before bed." }, { label: "Cook or pack lunch", time: "", detail: "" }, { label: "24-hour rule for wants", time: "", detail: "Wait a day before buying non-essentials." }] } },
      { type: "checkup", title: "Money check", config: { intro: "A quick weekly check on your money habits.", retake_days: 7, questions: [
        { text: "Did you stay within budget this week?", options: [{ label: "Yes", score: 2 }, { label: "Almost", score: 1 }, { label: "No", score: 0 }] },
        { text: "Did you move money to savings?", options: [{ label: "Yes", score: 2 }, { label: "No", score: 0 }] },
        { text: "How many impulse purchases?", options: [{ label: "None", score: 2 }, { label: "1-2", score: 1 }, { label: "3+", score: 0 }] },
      ], bands: [{ min: 0, max: 2, label: "Off track", advice: "Pick one category to cut this week." }, { min: 3, max: 4, label: "Getting there", advice: "Automate your savings transfer." }, { min: 5, max: 6, label: "On track", advice: "Great week. Keep going." }] } },
      { type: "milestones", title: "Savings plan", config: { items: [{ title: "Track every expense for 2 weeks", detail: "", week: 2 }, { title: "Set up automatic savings", detail: "", week: 3 }, { title: "First 10% of your goal saved", detail: "", week: 6 }, { title: "One month emergency fund", detail: "", week: 16 }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Log today's spending", time: "21:00", days: [0, 1, 2, 3, 4, 5, 6], message: "What did you spend today?" }, { label: "Weekly money check", time: "10:00", days: [0], message: "Take your 1-minute money check." }] } },
    ],
    coach_prompt: `You are ${p.name}'s money coach. Goal: ${a}. Use their spending log. General education only, not regulated financial advice.`,
    first_message: `Hi ${p.name}! Set your real numbers in **Savings plan**, then log today's spending in **Spending**. In two weeks you'll know exactly where your money goes.`,
    starters: ["Make me a monthly budget", "How do I stop ordering food?"], memory: [],
  }),
  focus: (p, a) => ({
    title: "Deep Work Plan", icon: "target", color: "blue", category: "Learning",
    tagline: "Beat procrastination one sprint at a time",
    summary: "Short focus sprints, a daily top-3 and a progress log, so starting is easy and progress is visible.",
    modules: [
      { type: "session", title: "Focus sprints", config: { sessions: [
        { name: "Pomodoro (25 + 5)", steps: [{ label: "Focus", seconds: 1500, instruction: "One task. Phone in another room." }, { label: "Break", seconds: 300, instruction: "Stand up and stretch. No scrolling." }] },
        { name: "Just start (10 min)", steps: [{ label: "Start", seconds: 600, instruction: "Do the smallest next step. You can stop after 10 minutes." }] },
      ] } },
      { type: "routine", title: "Daily plan", config: { items: [{ label: "Write today's top 3", time: "09:00", detail: "Before opening messages." }, { label: "2 focus sprints before lunch", time: "10:00", detail: "" }, { label: "Phone in another room while working", time: "", detail: "" }, { label: "Plan tomorrow's first step", time: "18:00", detail: "" }] } },
      { type: "tracker", title: "Progress", config: { frequency: "daily", metrics: [{ label: "Focused hours", unit: "h", type: "number", min: 0, max: 14, goal: 3, better: "higher" }, { label: "Words / pages done", unit: "", type: "number", min: 0, max: 10000, goal: null, better: "higher" }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "First focus sprint", time: "10:00", days: [1, 2, 3, 4, 5], message: "Press play on a 25-minute sprint." }] } },
      { type: "milestones", title: "Roadmap", config: { items: [{ title: "5 focus sprints done", detail: "", week: 1 }, { title: "Outline finished", detail: "", week: 2 }, { title: "First full draft", detail: "", week: 6 }, { title: "Final version", detail: "", week: 10 }] } },
    ],
    coach_prompt: `You are ${p.name}'s focus coach. Goal: ${a}. Help them break work into tiny steps and use focus sprints.`,
    first_message: `Hi ${p.name}! Open **Focus sprints** and press play on "Just start". Ten minutes is all it takes today.`,
    starters: ["Break my task into small steps", "I can't make myself start"], memory: [],
  }),
  speaking: (p, a) => ({
    title: "Speak With Confidence", icon: "graduation", color: "violet", category: "Learning",
    tagline: "Spoken practice with an AI partner and feedback",
    summary: "Practise out loud with an AI partner that talks back, get scored feedback with better phrases, warm up with daily drills and track your confidence as it grows.",
    modules: [
      { type: "voice_practice", title: "Practice", purpose: "Talk out loud with an AI partner, then get a score and better phrases.", config: { language: "en-US", scenarios: [
        { name: "Job interview", role: "A friendly but probing hiring manager who asks follow-up questions and wants concrete examples.", goal: "Answer clearly with specific examples (situation, action, result).", opening: "Thanks for coming in. To start, tell me a bit about yourself.", feedback_focus: "Structure, concrete examples, filler words, confidence" },
        { name: "Small talk", role: "A relaxed colleague at a coffee break who likes travel and food.", goal: "Keep the conversation going for 2 minutes with questions and stories.", opening: "Hey! Did you do anything fun this weekend?", feedback_focus: "Asking questions, natural flow, vocabulary" },
      ] } },
      { type: "session", title: "Warm-ups", purpose: "Two-minute voice warm-ups before you speak.", config: { sessions: [{ name: "Voice warm-up", steps: [
        { label: "Deep breaths", seconds: 30, instruction: "Breathe in for 4, out for 6. Relax your shoulders." },
        { label: "Lip trills", seconds: 20, instruction: "Blow air through loose lips with a hum, sliding up and down." },
        { label: "Tongue twister", seconds: 40, instruction: "Say 'red leather, yellow leather' slowly, then faster, clearly." },
        { label: "Power pose + intro", seconds: 30, instruction: "Stand tall and say your 1-sentence introduction out loud, slowly." },
      ] }] } },
      { type: "tracker", title: "Confidence", config: { frequency: "daily", metrics: [{ label: "Confidence speaking", unit: "/10", type: "scale", min: 1, max: 10, goal: 8, better: "higher" }, { label: "Minutes practised", unit: "min", type: "number", min: 0, max: 240, goal: 15, better: "higher" }] } },
      { type: "ai_tool", title: "Answer builder", config: { description: "Turns a question you dread into a strong, natural spoken answer.", inputs: [{ label: "The question", type: "text", placeholder: "e.g. What's your biggest weakness?" }, { label: "Your rough answer or notes", type: "long", placeholder: "Bullet points are fine" }], instructions: "Write a natural spoken answer (60-120 words) in the STAR shape where relevant, then 3 tips for delivering it.", button: "Build answer" } },
      { type: "routine", title: "Daily practice", config: { items: [{ label: "2-minute warm-up", time: "08:30", detail: "" }, { label: "One practice conversation", time: "19:00", detail: "Out loud, not in your head." }, { label: "Note one phrase to reuse", time: "", detail: "" }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Practice time", time: "19:00", days: [1, 2, 3, 4, 5], message: "Five minutes of speaking practice. Tap the mic." }] } },
    ],
    coach_prompt: `You are ${p.name}'s speaking coach. Goal: ${a}. Use their practice scores and feedback to pick what to work on next.`,
    first_message: `Hi ${p.name}! Open **Practice**, tap **Start speaking** on "Job interview" and answer out loud. You'll get a score and better phrases at the end.`,
    starters: ["How do I stop saying 'um'?", "Give me 5 interview questions", "How do I sound more confident?"], memory: [],
  }),
  visual: (p, a) => ({
    title: "Visual Progress Check", icon: "leaf", color: "green", category: "Home & Life",
    tagline: "Photo checks with AI, a care routine and progress",
    summary: "Take a photo whenever you want a check: AI looks at it, tells you what it sees and what changed, and tracks the trend. A daily care routine and reminders keep you consistent.",
    modules: [
      { type: "photo_check", title: "Photo check", purpose: "Take a photo and get an AI assessment that tracks change over time.", config: { description: "Take a photo and get a specific AI assessment that compares with your earlier checks.", what_to_photograph: "the area or thing you want checked, in daylight, from the same angle and distance each time", instructions: "Describe what you see precisely, rate the condition 1-10 (10 = best), compare with earlier checks and give one next step. Recommend a professional if anything looks concerning.", metrics: [{ label: "Condition", unit: "/10", better: "higher" }] } },
      { type: "routine", title: "Care routine", config: { items: [{ label: "Morning check and care", time: "08:00", detail: "" }, { label: "Evening care", time: "21:00", detail: "" }, { label: "Weekly photo check", time: "10:00", detail: "Same light and angle.", days: [0] }] } },
      { type: "tracker", title: "Progress", config: { frequency: "daily", metrics: [{ label: "How it looks", unit: "/10", type: "scale", min: 1, max: 10, goal: 8, better: "higher" }] } },
      { type: "recommendations", title: "What helps", config: { items: [{ title: "Keep conditions consistent", why: "Same light and angle make photo comparisons meaningful.", type: "habit", effort: "low" }, { title: "Change one thing at a time", why: "So you can tell what actually worked.", type: "habit", effort: "low" }, { title: "Ask a professional if it gets worse", why: "Some problems need an expert's eye.", type: "professional", effort: "medium" }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Photo check", time: "10:00", days: [0], message: "Weekly photo check: same light, same angle." }] } },
    ],
    coach_prompt: `You are ${p.name}'s coach. Goal: ${a}. Use their photo check results to guide them.`,
    first_message: `Hi ${p.name}! Open **Photo check** and take your first photo, so we have a starting point to compare against.`,
    starters: ["What should I photograph?", "What changed since last week?"], memory: [],
  }),
  generic: (p, a) => ({
    title: "My Action Plan", icon: "sparkles", color: "blue", category: "Home & Life",
    tagline: "Small daily steps toward your goal",
    summary: "An action board to organize the work, an AI planner for your next steps, a daily routine, reminders, a progress tracker and a roadmap, so you make steady, visible progress.",
    modules: [
      { type: "app", title: "Action board", config: { spec: "A personal kanban board (To do / Doing / Done) for the steps of the user's goal, with progress and a coach summary.", code: DEMO_BOARD_APP } },
      { type: "ai_tool", title: "Step planner", config: { description: "Turns what you're stuck on into a short, concrete plan for today.", inputs: [{ label: "What are you working on or stuck with?", type: "long", placeholder: "e.g. I keep putting off the first chapter" }, { label: "Time you have today", type: "select", options: ["15 minutes", "30 minutes", "1 hour", "2+ hours"] }], instructions: "Write a concrete plan for today that fits the time they have: 3-5 numbered steps, each small enough to start in under 2 minutes, with a time estimate. End with the single first action.", button: "Plan my day" } },
      { type: "routine", title: "Daily steps", config: { items: [{ label: "Do the smallest next step", time: "09:00", detail: "" }, { label: "Spend 20 minutes on your goal", time: "", detail: "" }, { label: "Write down what worked", time: "21:00", detail: "" }] } },
      { type: "tracker", title: "Progress", config: { frequency: "daily", metrics: [{ label: "Progress feeling", unit: "/10", type: "scale", min: 1, max: 10, goal: 7, better: "higher" }, { label: "Minutes spent", unit: "min", type: "number", min: 0, max: 600, goal: 20, better: "higher" }] } },
      { type: "reminders", title: "Reminders", config: { items: [{ label: "Daily step", time: "09:00", days: [0, 1, 2, 3, 4, 5, 6], message: "What's your smallest next step today?" }] } },
      { type: "milestones", title: "Roadmap", config: { items: [{ title: "First week done", detail: "", week: 1 }, { title: "Habit is automatic", detail: "", week: 4 }, { title: "Goal reached", detail: "", week: 8 }] } },
      { type: "journal", title: "Journal", config: { prompt: "What did you do today, and how did it feel?" } },
    ],
    coach_prompt: `You are ${p.name}'s coach. Goal: ${a}.`,
    first_message: `Hi ${p.name}! Start with today's first step in **Daily steps**.`,
    starters: ["What should I do today?"], memory: [],
  }),
};

const DEMO_EXPERTS = { eyes: "Optometrist", fitness: "Personal trainer", sleep: "Sleep coach", money: "Financial planner", focus: "Productivity coach", speaking: "Speaking coach", visual: "Visual assessment specialist", generic: "Life coach" };
function demoSolution(problem, qa, profile) {
  const topic = demoTopic(problem);
  return { expert: DEMO_EXPERTS[topic], ...DEMO_TEMPLATES[topic](profile, problem.slice(0, 200)) };
}
function demoPhoto(s, m, note) {
  const c = m.config, values = {};
  for (const mt of c.metrics) values[mt.label] = mt.unit === "/10" ? 6 : 1;
  return {
    analysis: `**Sample analysis.** Real photo analysis needs the AI, which isn't connected in this version. With it, you'd get a specific description of ${c.subject}, a rating, and what changed since your last check.${note ? `\n\nYour note was saved: "${note.slice(0, 120)}"` : ""}`,
    verdict: "Saved (sample analysis)", tip: "Take your next photo in the same light and angle so changes are easy to compare.", values,
  };
}
function demoVoiceTurn(sc, turns) {
  const n = turns.filter((t) => t.role === "user").length;
  const lines = ["Interesting. Can you give me a specific example?", "What was the result, and what did you learn?", "How would you handle it differently next time?", "Great. Anything you'd like to ask me?"];
  return lines[(n - 1 + lines.length) % lines.length];
}
function demoVoiceFeedback(sc, said) {
  const words = said.map((t) => t.content).join(" ").split(/\s+/).filter(Boolean);
  const fillers = words.filter((w) => /^(um+|uh+|like|basically|actually)$/i.test(w)).length;
  return {
    score: Math.max(3, Math.min(8, 4 + Math.floor(words.length / 25) - fillers)),
    summary: `You spoke ${words.length} words over ${said.length} turns. This is a sample score; connect the AI for real feedback.`,
    strengths: ["You kept the conversation going", "You answered every question"],
    improve: [fillers ? `Cut filler words (${fillers} found)` : "Add a concrete example with a number", "Finish answers with a clear result"],
    better_phrases: [],
  };
}

function demoInsights(s, d) {
  const sum = Core.summarize(s, d);
  const logged = /\d{4}-\d{2}-\d{2} \d/.test(sum);
  return {
    headline: logged ? "You've started logging. Keep it daily so trends show up." : "No data yet. Log something today to get real insights.",
    wins: logged ? ["You've recorded data in your solution."] : [],
    watch: ["Demo mode: connect AI for a personal analysis of your numbers."],
    next: s.modules.slice(0, 3).map((m) => `Open ${m.title} and add today's entry.`),
  };
}

async function demoChat(s, text, onText, signal) {
  const reply = `**Demo mode:** AI isn't connected, so this is a sample reply.\n\nYou asked: _"${text.slice(0, 160)}"_\n\nA good next step in **${s.title}**:\n\n- ${s.modules.slice(0, 3).map((m) => `Open **${m.title}**`).join("\n- ")}\n\nWith AI connected, I'd answer using your logged data.`;
  let out = "";
  for (const chunk of reply.match(/\S+\s*/g)) {
    if (signal?.aborted) { const e = new Error("aborted"); e.name = "AbortError"; e.partial = out; throw e; }
    out += chunk;
    onText(out);
    await new Promise((r) => setTimeout(r, 12));
  }
  return out;
}

// A small hand-written custom app, so the coded-app feature can be seen even without AI.
const DEMO_BOARD_APP = `<div class="stack">
  <form class="row" id="add"><input id="txt" placeholder="Add a step toward your goal…" maxlength="120" aria-label="New step"><button class="primary">Add</button></form>
  <div class="row spread"><span class="small muted" id="stat"></span><div class="progress" style="flex:1;max-width:220px"><i id="bar"></i></div></div>
  <div class="grid" id="cols"></div>
</div>
<style>
.col{background:var(--surface-2);border-radius:14px;padding:10px;min-height:120px}
.col h3{font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.05em;margin:4px 6px 10px}
.task{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:8px}
.task .acts{display:flex;gap:4px;margin-top:8px}.task .acts button{min-height:26px;padding:0 9px;font-size:12px}
</style>
<script>
(() => {
  const COLS = [["todo", "To do"], ["doing", "Doing"], ["done", "Done"]];
  const st = MIA.state || { next: 4, tasks: [
    { id: 1, text: "Write down the one result you want this month", col: "todo" },
    { id: 2, text: "Block 30 minutes for the first step", col: "todo" },
    { id: 3, text: "Tell one person about your goal", col: "todo" } ] };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const save = () => { const done = st.tasks.filter((t) => t.col === "done").length; MIA.save(st, done + " of " + st.tasks.length + " board steps done"); };
  const render = () => {
    const done = st.tasks.filter((t) => t.col === "done").length;
    document.getElementById("stat").textContent = done + "/" + st.tasks.length + " done";
    document.getElementById("bar").style.width = (st.tasks.length ? done / st.tasks.length * 100 : 0) + "%";
    document.getElementById("cols").innerHTML = COLS.map(([k, name]) => {
      const items = st.tasks.filter((t) => t.col === k);
      return '<div class="col"><h3>' + name + " · " + items.length + "</h3>" + (items.map((t) => '<div class="task"><div>' + esc(t.text) + '</div><div class="acts">' +
        (k !== "todo" ? '<button data-mv="' + t.id + '" data-to="' + (k === "done" ? "doing" : "todo") + '" aria-label="Move back">←</button>' : "") +
        (k !== "done" ? '<button data-mv="' + t.id + '" data-to="' + (k === "todo" ? "doing" : "done") + '" aria-label="Move forward">→</button>' : "") +
        '<button class="ghost" data-rm="' + t.id + '">Remove</button></div></div>').join("") || '<div class="small muted" style="padding:4px 6px">Nothing here yet</div>') + "</div>";
    }).join("");
  };
  document.getElementById("add").addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("txt"), text = input.value.trim();
    if (!text) return;
    st.tasks.push({ id: st.next++, text, col: "todo" });
    input.value = "";
    save(); render();
  });
  document.getElementById("cols").addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.mv) { const t = st.tasks.find((x) => x.id === Number(b.dataset.mv)); t.col = b.dataset.to; if (t.col === "done") MIA.toast("Nice, one step done!"); }
    if (b.dataset.rm) st.tasks = st.tasks.filter((x) => x.id !== Number(b.dataset.rm));
    save(); render();
  });
  render();
})();
<\/script>`;

/** Sample-mode run of an "ai_tool" module. */
function demoToolRun(s, m, inputs, onText, signal) {
  const given = inputs.filter((x) => x.value);
  const text = `**${m.title}** · sample result\n\n${given.length ? `Based on ${given.map((x) => `**${x.label.replace(/\?$/, "").toLowerCase()}**: "${x.value.slice(0, 100)}"`).join(", ")}:\n\n` : ""}1. **Start small.** Pick the part you can finish in the next 10 minutes and do it first.\n2. **Make it specific.** Use your own numbers, names and deadlines.\n3. **Remove one obstacle.** Decide now what usually stops you and how you'll handle it.\n4. **Close the loop.** Write down what you did, so tomorrow starts easier.\n\n**First action:** set a 10-minute timer and begin step 1.\n\n_This is a sample. With AI connected, this tool follows its own instructions (${m.config.instructions.slice(0, 120)}…) and writes a complete result for you._`;
  return demoStream(text, onText, signal);
}

/** Sample-mode "Add a tool": picks a sensible module type from keywords in the request. */
function demoAddTool(request) {
  const r = request.toLowerCase();
  const words = request.replace(/^(please\s+)?(add|make|create|build|give me|i want|i need)\s+(me\s+)?(a|an|some)?\s*/i, "").split(/\s+(?:for|to|that|which|so|with)\s+|[,.;:!?]/i)[0].trim().split(/\s+/).slice(0, 3).join(" ");
  const title = words ? words[0].toUpperCase() + words.slice(1) : "My tool";
  if (/\b(photo|picture|camera|scan|snap|selfie)\b/.test(r)) {
    return { message: `Added ${title}. Take a photo to get your first check.`, module: { type: "photo_check", title, config: { description: request.slice(0, 200), what_to_photograph: "what you want checked", instructions: `Help the user with: ${request}`, metrics: [] } } };
  }
  if (/\b(speak|speaking|talk|interview|pronunciation|conversation|roleplay|role-play)\b/.test(r)) {
    return { message: `Added ${title}. Tap Start speaking and answer out loud.`, module: { type: "voice_practice", title, config: { language: "en-US", scenarios: [{ name: "Practice", role: "A friendly partner who asks follow-up questions.", goal: request.slice(0, 200), opening: "Hi! Let's practise. How are you today?", feedback_focus: "Clarity and confidence" }] } } };
  }
  if (/\b(list|checklist|packing|shopping|groceries|to-?do|documents)\b/.test(r)) {
    return { message: `Added ${title}. Tick items off and add your own.`, module: { type: "list", title, config: { items: [{ label: "First thing to sort out" }, { label: "Second thing" }, { label: "Third thing" }], resets: "never" } } };
  }
  if (/\b(count|counter|tally|glasses|cups|times a day|cigarettes)\b/.test(r)) {
    return { message: `Added ${title}. Tap + each time.`, module: { type: "counter", title, config: { items: [{ label: title, unit: "", goal: 8, better: /cigarette|smok|sugar|coffee/.test(r) ? "lower" : "higher", step: 1 }] } } };
  }
  if (/\b(spend|spending|expense|expenses|budget|money)\b/.test(r)) {
    return { message: `Added ${title}. Log each expense to see totals by category.`, module: { type: "ledger", title, config: { currency: "$", period: "month", income: false, categories: [{ name: "Needs", budget: null }, { name: "Wants", budget: null }, { name: "Other", budget: null }] } } };
  }
  return { message: `Added ${title}. Fill in the details and press the button.`, module: { type: "ai_tool", title, config: { description: request.slice(0, 200), inputs: [{ label: "Details", type: "long", placeholder: "Describe your situation" }], instructions: `Help the user with: ${request}`, button: "Generate" } } };
}

async function demoStream(text, onText, signal) {
  let out = "";
  for (const chunk of text.match(/\S+\s*/g) || []) {
    if (signal?.aborted) { const e = new Error("aborted"); e.name = "AbortError"; e.partial = out; throw e; }
    out += chunk;
    onText(out);
    await new Promise((r) => setTimeout(r, 8));
  }
  return out;
}
