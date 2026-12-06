/* =========================================================
   QUARTER 2 BOSS FIGHT: QUESTION BANK
   This is the file you edit as the quarter goes on.

   Each question is one object:

     { q:     "What the player reads above the game.",
       right: "The correct answer (keep it short).",
       wrong: ["Wrong 1", "Wrong 2", "Wrong 3"],
       why:   "One sentence shown after the player answers." }

   Tips
   - Keep every answer under about 16 characters. Each answer is
     written on a flying word-block, so long answers get tiny.
   - Use 2 to 4 wrong answers. More blocks means a harder round.
   - Replace these starter questions with the quizzes your group
     writes for each other. Those are the real SAT-prep proof.
   - Separate questions with a comma, and keep the last one's
     closing brace before the closing bracket.
   ========================================================= */

window.Q2_CONFIG = {
  rounds: 10,   // questions per run (the last one is the boss round)
  lives: 5      // lives at the start of a run
};

window.Q2_QUESTIONS = [

  /* ---------- vocabulary ---------- */

  { q: "Which word means the same as LUCID?",
    right: "clear",
    wrong: ["gloomy", "ancient", "reluctant"],
    why: "Lucid means clear and easy to understand." },

  { q: "Which word means the same as EPHEMERAL?",
    right: "short-lived",
    wrong: ["enormous", "stubborn", "secret"],
    why: "Ephemeral things last only a short time." },

  { q: "Which word means the same as BENEVOLENT?",
    right: "kindly",
    wrong: ["jealous", "careless", "hasty"],
    why: "Benevolent means well-meaning and kind." },

  { q: "Which word means the same as UBIQUITOUS?",
    right: "everywhere",
    wrong: ["rare", "fragile", "feared"],
    why: "Ubiquitous means present everywhere at once." },

  { q: "Which word means the same as CANDID?",
    right: "honest",
    wrong: ["secretive", "polite", "nervous"],
    why: "Candid means open and truthful." },

  { q: "Which word means the same as METICULOUS?",
    right: "careful",
    wrong: ["bored", "loud", "generous"],
    why: "Meticulous means very careful about details." },

  { q: "Which word means the same as MITIGATE?",
    right: "lessen",
    wrong: ["delay", "imitate", "ignore"],
    why: "To mitigate is to make something less severe." },

  { q: "Which word means the same as PRAGMATIC?",
    right: "practical",
    wrong: ["dreamy", "angry", "outdated"],
    why: "Pragmatic means dealing with things realistically." },

  { q: "Which word means the same as TENACIOUS?",
    right: "persistent",
    wrong: ["fragile", "timid", "wasteful"],
    why: "Tenacious means holding on and not giving up." },

  { q: "Which word means the same as AMBIGUOUS?",
    right: "unclear",
    wrong: ["obvious", "detailed", "boring"],
    why: "Ambiguous means open to more than one meaning." },

  { q: "Which word means the same as SCRUTINIZE?",
    right: "examine",
    wrong: ["skim", "forget", "praise"],
    why: "To scrutinize is to examine closely." },

  { q: "Which word means the same as RETICENT?",
    right: "reserved",
    wrong: ["eager", "gullible", "rude"],
    why: "Reticent means reluctant to speak." },

  /* ---------- grammar ---------- */

  { q: "Fill the blank: The list of ingredients ___ on the counter.",
    right: "is",
    wrong: ["are", "were", "have been"],
    why: "The subject is “list” (singular), not “ingredients.”" },

  { q: "Fill the blank: Maya and ___ went to the library.",
    right: "I",
    wrong: ["me", "myself", "mine"],
    why: "Drop “Maya and”: “I went” works, “me went” doesn’t." },

  { q: "Keep the list parallel: She enjoys hiking, swimming, and ___.",
    right: "biking",
    wrong: ["to bike", "she bikes", "bikes too"],
    why: "Hiking, swimming, biking: all three are -ing forms." },

  { q: "Fill the blank: There were ___ mistakes in the final draft than in the first.",
    right: "fewer",
    wrong: ["less", "lesser", "least"],
    why: "Use “fewer” with things you can count." },

  { q: "Fill the blank: The new schedule will ___ every student.",
    right: "affect",
    wrong: ["effect", "affects", "effects"],
    why: "“Affect” is the verb that means to influence." },

  { q: "Fill the blank: The dog wagged ___ tail.",
    right: "its",
    wrong: ["it's", "its'", "it is"],
    why: "“Its” shows possession. “It's” means “it is.”" }

];
