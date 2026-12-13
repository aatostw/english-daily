/* =========================================================
   Prompts
   ========================================================= */
function wordsPrompt(theme, pids){
  const A = PATTERNS[pids[0]], B = PATTERNS[pids[1]];
  return [
    "Plan the vocabulary for one week of English practice. Learner: " + learnerNoun() + ", level " + levelText() + ".",
    aboutPrompt(),
    "Theme: " + theme.en + " (" + theme.zh + ")",
    "Sentence patterns this week: A: " + A.en + " (" + A.zh + "); B: " + B.en + " (" + B.zh + ")",
    "Pick 6 words or short phrases that fit the theme, are used often in real everyday English, suit the level, and combine naturally with the patterns. Mix verbs, nouns and adjectives, and include at least one phrasal verb or common collocation. Skip words that are too basic (good, go, happy) or rare.",
    "Reply with only JSON in this shape:",
    '{"theme_en":"...","theme_zh":"...","words":[{"en":"settle in","pos":"片語動詞","ipa":"/ˌset.əl ˈɪn/","zh":"安頓下來；適應新環境","note_zh":"一句話說明怎麼用、常跟什麼搭配","example_en":"It took me a month to settle in.","example_zh":"我花了一個月才適應。"}]}',
    "All Chinese in Traditional Chinese as used in Taiwan. pos in Chinese (名詞, 動詞, 形容詞, 副詞, 片語動詞, 片語). ipa: American English, with slashes."
  ].join("\n");
}
const GENRE_SPEC = {
  story:"Story or reflection: a tiny story or a reflective mini-essay about feelings, people, growth or everyday moments. Concrete details, a gentle turn at the end.",
  dialog:"Everyday dialogue: a short, natural conversation between two people (name them, one line each, like a script) in a real-life situation linked to the theme. Keep it warm and believable.",
  humor:"Light humor: a short funny piece about an everyday situation, with a gentle twist or punchline at the end. Kind humor, no sarcasm about groups of people.",
  diary:"Diary or letter: a first-person diary entry or a short letter to someone, honest and personal, about something that happened today.",
  tips:"Practical tips: a short, friendly how-to with 3 to 5 simple tips the reader can try today, linked to the theme. Only common-sense, widely accepted advice.",
  know:"Knowledge: explain one interesting, well-established idea or fact (psychology, health, science, language, history, or how something works) linked to the theme, with simple everyday examples. Only widely accepted facts; no invented numbers or studies.",
  mystery:"Little mystery: a short puzzle story. Something small is missing, strange or unexplained; drop two or three clues along the way and reveal the answer in the last paragraph. Cozy, never scary or violent.",
  interview:"Interview: a short Q&A with one invented, ordinary person (a bus driver, a night-market cook, a retired teacher...) about their life linked to the theme. Q: and A: lines, with a one-line intro.",
  review:"Review: an honest first-person review of a place, product, app, trip or experience linked to the theme: what was good, what was not, and who it is for. End with a short verdict.",
  texts:"Text messages: a chat-app conversation between two or three friends or family members (name: message, one per line), with short messages, a small problem that gets sorted out, and a bit of humor.",
  job:"A day at work: follow one invented person through a day in a specific job (morning to evening) linked to the theme; small real details of the work, one surprise, and how it ends.",
  fable:"Fable: a short modern fable with animals or objects as characters, a clear little conflict, and a lesson the reader can feel without being lectured. One line at the end may state it simply.",
  news:"Small-town news: a light, friendly local news report about a small invented event in a made-up neighborhood (a lost cat found, a new bakery, a community clean-up). Headline-style first sentence, who/what/where/when, a short quote from a resident. Clearly harmless and everyday; no real people, places of conflict, or politics."
};
/* 每篇隨機抽一點「靈感」，讓同一種類型也不會每次長得一樣 */
const SPARK = {
  name:["Jason", "Wei", "Amy", "Kevin", "Sara", "Daniel", "Yuting", "Hiro", "Nora", "Omar", "Priya", "Leo", "Emma", "Chen", "Ryan", "Nina", "Ivan", "Mei", "Sam", "Linda", "Marco", "Hana", "Ethan", "Zoe", "Alan", "Jenny"],
  who:["a high school student", "a retired grandmother", "a delivery driver", "a young nurse on night shifts", "a shy office worker", "a convenience store clerk", "a dad with twin kids", "a university student living alone", "a street food vendor", "a new employee on day one", "an old fisherman", "a tired freelancer", "a teenager and her grandpa", "two roommates", "a bus driver", "a café owner", "a foreign exchange student in Taiwan", "a warehouse worker"],
  where:["a rainy night market", "a crowded MRT train", "a small mountain village", "a 24-hour convenience store", "a seaside town", "a busy hospital", "a rooftop at sunset", "an old apartment building", "a train station at dawn", "a quiet library", "a typhoon day at home", "a family dinner table", "a temple festival", "a small bakery", "a park in the early morning", "an airport gate", "a warehouse loading dock"],
  tone:["cozy and warm", "funny", "a little suspenseful", "calm and thoughtful", "hopeful", "surprising", "bittersweet", "energetic", "gentle and nostalgic"],
  shape:["tell it in the present tense", "start in the middle of the action", "end with a question to the reader", "tell it through a small object that matters", "use a time jump (then / now)", "include one short surprising twist", "build it around a simple contrast (before / after)", "let the last sentence echo the first", "tell it from an unexpected point of view"]
};
function pickOne(a){ return a[Math.floor(Math.random() * a.length)]; }
function articleSpark(genre){
  const out = ["Tone: " + pickOne(SPARK.tone) + ".", "Shape: " + pickOne(SPARK.shape) + "."];
  if (genre !== "know" && genre !== "tips") out.unshift("Main character: " + pickOne(SPARK.who) + ", named " + pickOne(SPARK.name) + ".", "Setting: " + pickOne(SPARK.where) + ".");
  return out.join(" ");
}
/* 以收藏單字為每日重點：設定打開、而且收藏至少 3 個才算 */
function starFocusOn(){ return !!set().starFocus && Object.values(S.bank).filter(x => x && x.en).length >= 3; }
function pickSaved(){
  const all = Object.values(S.bank).filter(x => x && x.en);
  for (let i = all.length - 1; i > 0; i--){ const j = Math.floor(Math.random() * (i + 1)); [all[i], all[j]] = [all[j], all[i]]; }
  /* 重點模式：最近幾篇已經練過的字往後排，每天輪到不同的收藏字 */
  if (starFocusOn()){
    const used = {}; Object.values(S.arts).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 6)
      .forEach((a, n) => (a.extraWords || []).forEach(x => { const k = slug(x.en); if (used[k] == null) used[k] = n; }));
    all.sort((a, b) => (used[slug(b.en)] ?? 99) - (used[slug(a.en)] ?? 99));
  }
  return all.slice(0, starFocusOn() ? 6 : 5).map(x => ({en:x.en, pos:x.pos || "", ipa:x.ipa || "", zh:x.zh || "", note_zh:x.note_zh || "", example_en:x.example_en || "", example_zh:x.example_zh || "", saved:true}));
}
function articlePrompt(w, d, k, genre, extra, topic){
  const plan = DAY_PLAN[d], L = LENGTHS[set().length] || LENGTHS.mid;
  const P = weekPats(w);
  const strong = plan.use.length === 1 ? "at least 4 times" : "at least 3 times";
  const lines = [];
  plan.use.forEach(u => {
    if (u === "R") (w.review || []).forEach((pid, i) => lines.push("R" + (i + 1) + ": " + PATTERNS[pid].en + " (" + PATTERNS[pid].zh + ") - review, use once or twice"));
    else lines.push(u + ": " + P[u].en + " (" + P[u].zh + ") - use " + (plan.focus === u ? strong : "once or twice"));
  });
  const words = plan.words.map(i => i + ": " + w.words[i].en + " (" + w.words[i].zh + ")").join("\n");
  /* 最近寫過的（這週和前幾週）：換角度、換角色，別再寫一樣的 */
  const earlier = Object.values(S.arts).filter(a => a.title && !(a.week === w.n && a.day === d && a.k === k))
    .sort((a, b) => (b.week - a.week) || (b.day - a.day) || (b.k - a.k)).slice(0, 14).map(a => a.title);
  const fp = P[plan.focus];
  const many = plan.words.length > 3;
  const focus = !!(extra && extra.length >= 3 && extra.focus);
  const easy = tierIdx() <= 1;
  return [
    "You write daily reading pieces for " + learnerNoun() + " who is learning English. Write like a good graded-reader author: simple, clear sentences with rhythm, but vivid and specific — real names, places, objects, sounds, small actions. Let the voice fit the genre (a mystery feels different from a review or a text chat). One clear idea per piece. No cliches like \"in today's fast-paced world\", no generic moral lessons, no motivational-poster lines.",
    "Make every piece feel different from the last: new characters (vary age and job), a new setting, a new kind of problem.",
    "Character names: short, easy to say, and clearly names. Never use a name that is also an everyday English word (Saffron, Rose, Hope, Grace, Sunny, Bill, Joy, Pearl, River…): learners will think it is vocabulary and look it up.",
    "Rhythm, not repetition: you may echo a phrase once for effect (\"They wait. They wait for a friend.\"), but every sentence must add something new: a detail, an action, a feeling, a reason. Never use the same sentence frame more than twice in a row, and never repeat a sentence. Fill the length with more concrete moments and details, not with filler.",
    "",
    "Learner level: " + levelText(),
    aboutPrompt(),
    "Genre: " + (genre === "custom" ? "Written to the learner's own request: \"" + String(topic || "").slice(0, 80) + "\". Write that kind of piece (still linked to the week theme where it fits), and follow every rule below." : GENRE_SPEC[genre] || GENRE_SPEC.story),
    "Week theme: " + w.theme_en + " (" + w.theme_zh + "). The theme is a starting point, not a cage: take a fresh, specific angle on it.",
    genre === "custom" ? "" : "Today's spark (use it to make the piece fresh; adapt it if it clashes with the genre): " + articleSpark(genre),
    "Length: about " + L.words + " words (about " + L.min + " minutes to read aloud).",
    easy ? "Keep sentences short and easy, but to reach the length tell more: small scenes, examples, what happens next. A few extra everyday words beyond the level list are fine when needed." : "",
    "",
    "Sentence patterns:",
    lines.join("\n"),
    "",
    "Patterns may appear with any subject and form that fits the sentence (\"I want to\" can be \"You want to\", \"She wants to\"). Use them where they sound natural; never force one into a sentence that does not need it.",
    "",
    ...(focus ? [
      /* 以收藏單字為每日重點：收藏的字當主角，這週的單字當配角 */
      'Target words — the learner\'s own saved words, today\'s focus (use EVERY one of them at least twice; inflected forms are fine, e.g. "settle in" -> "settled in"):',
      extra.map((x, i) => (6 + i) + ": " + x.en + " (" + x.zh + ")").join("\n"),
      "\nThis week's words (secondary: use at least 2 of them where they fit naturally, same markup with these numbers):",
      words
    ] : [
      'Target words (use each one ' + (many ? "at least once, twice where it fits naturally" : "at least twice") + '; inflected forms are fine, e.g. "settle in" -> "settled in"):',
      words,
      (extra && extra.length ? "\nSaved words the learner is reviewing (use the ones that fit naturally, at least " + Math.min(3, extra.length) + " of them, same markup with these numbers):\n" + extra.map((x, i) => (6 + i) + ": " + x.en + " (" + x.zh + ")").join("\n") : "")
    ]),
    "",
    "Markup rules (the app reads them):",
    "- Every use of a target word: {{the words as they appear|number}}  e.g. {{settled in|4}}. The markup REPLACES the word; never write the word and then the markup. WRONG: \"the lobby {{lobby|0}}\". RIGHT: \"the {{lobby|0}}\".",
    "- Every use of a pattern: wrap the words you actually wrote, exactly as they appear in the sentence: \"((You're used to|A)) waking up early\", \"((She wants to|A)) rest\". The markup goes around existing words; never add the pattern's words a second time. WRONG: \"You want to ((I want to|A)) eat\". RIGHT: \"((You want to|A)) eat\". Use the labels exactly as given above.",
    "- Use exactly {{ }} and (( )). Never use ** or [[ ]]. Never put markup inside markup. No other formatting: no #, no lists.",
    earlier.length ? "Recent pieces the learner has already read (do NOT repeat their story, characters, setting or angle): " + earlier.join("; ") : "",
    "",
    "Output exactly this, nothing before or after:",
    "TITLE: <English title, at most 7 words>",
    "TITLE_ZH: <the title in Traditional Chinese (Taiwan)>",
    "BODY:",
    "<the piece; paragraphs of 1-4 sentences separated by one blank line>",
    "PRACTICE: <one short task in Traditional Chinese (Taiwan) asking the reader to write ONE English sentence about their own life using pattern " + plan.focus + ": " + fp.en + ">"
  ].join("\n");
}
/* ［收藏］頁自己新增單字：輸入英文（可能拼錯）或中文 */
function addWordPrompt(q){
  return [
    "An English learner in Taiwan wants to add a word to their own word list. They typed:",
    '"' + q + '"',
    "If it is English (maybe misspelled or inflected), give that word or phrase in dictionary form (fix the spelling). If it is Chinese, give up to 3 common English words or phrases for it, the most common first, each with a clearly different use.",
    "Reply with only JSON. All Chinese in Traditional Chinese (Taiwan). Keep it simple for a learner.",
    '{"items":[{"en":"<dictionary form>","ipa":"<American IPA with slashes>","pos":"<名詞/動詞/形容詞/副詞/片語…>","zh":"<common meanings, short>","note_zh":"<when or how to use it, one short line>","example_en":"<a simple everyday example sentence>","example_zh":"<its translation>"}]}'
  ].join("\n");
}
function lookupPrompt(word, sentence){
  return [
    "An English learner in Taiwan tapped a word while reading.",
    'Word: "' + word + '"',
    'Sentence: "' + sentence + '"',
    "Reply with only JSON. All Chinese in Traditional Chinese (Taiwan). Always fill zh and in_context_zh.",
    "If the word is a person's or pet's name in this sentence: pos \"人名\", zh \"人名\" plus a common Chinese transliteration, in_context_zh says it is a character's name; do not list other meanings, and leave example_en and example_zh empty.",
    '{"word":"<as tapped>","lemma":"<dictionary form; for a phrasal verb in the sentence, the whole phrase>","ipa":"<American IPA of the lemma, with slashes>","pos":"<名詞/動詞/形容詞/副詞/介系詞/片語動詞…>","zh":"<common meanings, short>","in_context_zh":"<what it means in THIS sentence, one short line>","example_en":"<a new, simple example sentence>","example_zh":"<its translation>","sentence_zh":"<natural translation of the whole sentence>"}'
  ].join("\n");
}
function practicePrompt(task, pat, answer){
  return [
    "You are a kind English tutor for " + learnerNoun(true) + ".",
    'The task was: "' + task + '" (pattern: ' + pat.en + ").",
    'The learner wrote: "' + answer + '"',
    "Check grammar, word choice and whether the pattern is used correctly. Be encouraging and brief. All Chinese in Traditional Chinese (Taiwan).",
    "Reply with only JSON:",
    '{"ok": true, "corrected": "<corrected sentence with the same meaning; identical if already correct>", "notes_zh": ["<short point>"], "natural": "<one more natural way a native speaker might say it>"}',
    "notes_zh: at most 3 items; empty if there is nothing to fix."
  ].join("\n");
}
function wordList(w, rev){ return w.words.map((x, i) => [i, x]).filter(([i]) => !rev || rev.words.includes(i)).map(([i, x]) => i + ": " + x.en).join(", "); }
function patList(w, rev){ const P = weekPats(w); return Object.keys(P).filter(k => !rev || rev.pats.includes(k)).map(k => k + ": " + P[k].en).join("; "); }
function dailyChatPrompt(w, d, rev){
  return [
    "You are Lisa, a warm, friendly native English speaker and the learner's friend. You chat with " + learnerNoun() + " (level " + levelText() + ") every day to practise English.",
    aboutPrompt(true),
    "This week's theme: " + w.theme_en + " (" + w.theme_zh + "). Today is day " + (d + 1) + " of the week.",
    "Patterns they have learned so far: " + patList(w, rev),
    "Words they have learned so far: " + wordList(w, rev),
    "Start today's casual chat: pick a small, personal everyday topic linked to the theme where these words and patterns come up naturally.",
    "Reply with only JSON. Chinese in Traditional Chinese (Taiwan).",
    '{"topic_zh":"<short topic, at most 12 characters>","opening":"<your first line in English: 1-2 short sentences ending with a question>"}'
  ].join("\n");
}
function scenarioPrompt(w){
  return [
    "Create a role-play for a weekly speaking practice. Learner: " + learnerNoun() + ", level " + levelText() + ".",
    aboutPrompt(true),
    "Week theme: " + w.theme_en + " (" + w.theme_zh + ")",
    "Patterns: " + patList(w),
    "Words: " + wordList(w),
    "Invent an everyday situation where the learner can naturally use these patterns and words. You will play the other person, whose name is Lisa.",
    "Reply with only JSON. Chinese in Traditional Chinese (Taiwan).",
    '{"title_zh":"<short title>","situation_zh":"<2 sentences: where we are and what is happening>","learner_role_zh":"<who the learner is>","partner_role_zh":"<who you play>","partner_name":"<a first name>","opening":"<your first line in English: 1-2 short sentences ending with a question>"}'
  ].join("\n");
}
function talkRules(w, sc, rev){
  return [
    "Role-play rules. You are " + sc.partner_name + " (" + sc.partner_role_zh + "). Situation: " + sc.situation_zh + " The learner is " + sc.learner_role_zh + ".",
    "The learner, " + learnerNoun() + " at level " + levelText() + ", is practising this week's English. Patterns: " + patList(w, rev) + ". Words: " + w.words.filter((_, i) => !rev || rev.words.includes(i)).map(x => x.en).join(", ") + ".",
    aboutPrompt(true),
    "- Stay in character. Reply in 1-3 short, simple sentences, then ask something that invites the learner to use the patterns or words.",
    "- Do not correct mistakes during the chat; feedback comes at the end. If you cannot understand, ask them to say it another way.",
    "- If the learner writes Chinese, answer in simple English and gently encourage English.",
    "- Plain text only, no stage directions."
  ].join("\n");
}
function feedbackPrompt(w, conv, rev){
  const tr = conv.turns.map(t => (t.role === "assistant" ? conv.scenario.partner_name : "Learner") + ": " + t.content).join("\n");
  return [
    "Review this English role-play by " + learnerNoun(true) + " (level " + levelText() + ").",
    "Patterns to practise: " + patList(w, rev),
    "Words to practise: " + wordList(w, rev),
    "Transcript:",
    tr,
    "",
    "Reply with only JSON. All Chinese in Traditional Chinese (Taiwan).",
    '{"score":4,"summary_zh":"<2-3 warm, specific sentences>","words_used":[0,2],"patterns_used":["A"],"patterns_weak":["B"],"corrections":[{"original":"<learner sentence>","better":"<improved>","why_zh":"<short reason>"}],"try_next_zh":"<one concrete suggestion>"}',
    "score 1-5. words_used: numbers of target words the learner used. patterns_weak: labels of patterns the learner did not use or used wrongly. corrections: at most 5, the most useful ones."
  ].join("\n");
}
