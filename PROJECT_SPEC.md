# CHINESE MASTERY
## Full-Stack Chinese Learning Platform — HSK 3.0 & HSK 4 Complete Course

Act as a senior full-stack developer, UX/UI designer, database architect, Chinese language curriculum designer, and learning-science specialist.

Your task is to build a complete, functional Chinese learning web application inspired by Hanzio, expanding its vocabulary-learning methodology into a comprehensive Mandarin learning and HSK examination preparation platform.

IMPORTANT: This is the actual application, not a prototype, landing page, or visual mockup.

I want the entire platform implemented with working functionality, persistent data, real learning exercises, a complete HSK 4 course, adaptive spaced repetition, and a personalized study plan.

Do not stop after creating the homepage or presenting a development plan. Build the application.

---

# 1. NON-NEGOTIABLE REQUIREMENTS

## A. HSK 3.0 ONLY

Use exclusively the new HSK 3.0 syllabus published in November 2025.

Do not include:
- HSK 2.0.
- Old HSK vocabulary lists.
- Legacy HSK 1–6 classifications.
- Mixed or incompatible vocabulary datasets.

The curriculum must follow the official HSK 3.0 structure:

- HSK 1.
- HSK 2.
- HSK 3.
- HSK 4.
- HSK 5.
- HSK 6.
- HSK 7–9 advanced band.

Use the official syllabus as the source of truth for vocabulary, characters, grammar, topics, communication tasks, and examination requirements.

Reference:
https://www.chinesetest.cn/syllabus

Official syllabus PDF:
https://hsk-studio.com/api/storage/file?key=public%2Fresources%2Fhsk-3%2Fhsk-3-syllabus.pdf

The November 2025 syllabus specifies the following cumulative vocabulary:

| Level | Cumulative vocabulary |
|---|---:|
| HSK 1 | 300 |
| HSK 2 | 500 |
| HSK 3 | 1,000 |
| HSK 4 | 2,000 |
| HSK 5 | 3,600 |
| HSK 6 | 5,400 |
| HSK 7–9 | 11,000 |

HSK 4 therefore introduces 1,000 additional words beyond HSK 3.

Preserve the distinction between vocabulary introduced at each level and cumulative vocabulary.

Do not invent missing official content.

## B. SIMPLIFIED CHINESE ONLY

The entire platform must use simplified Chinese.

This is an absolute requirement.

- All vocabulary must use simplified characters.
- All reading texts must use simplified characters.
- All writing exercises must require simplified characters.
- All example sentences must use simplified characters.
- All character animations must use simplified characters.
- All audio must correspond to Mandarin pronunciation.
- No traditional Chinese characters.
- No traditional-character learning mode.
- No traditional-character toggle.
- No traditional-character vocabulary database.

Spanish must be the primary interface and explanation language.

Pinyin must always be available.

## C. MY LEARNING OBJECTIVE

The platform should help me consolidate HSK 3 and progress toward HSK 4.

My approximate starting point:
- I have studied Chinese for several years.
- My self-assessed level is approximately HSK 3.
- My vocabulary retention is weaker than expected.
- I need to strengthen grammar.
- I want to improve reading, listening, writing, and active vocabulary recall.

Do not assume that I have mastered all HSK 1–3 content.

Start with a placement assessment and identify gaps before designing my course.

---

# 2. TECHNOLOGY STACK

Inspect the existing repository before modifying anything.

Preferred stack:

Frontend:
- React.
- TypeScript.
- Vite.
- Tailwind CSS.
- Lucide icons.

Backend:
- Supabase.
- PostgreSQL.
- Supabase Authentication.
- Row Level Security.

Learning and visualization:
- Hanzi Writer.
- HTML Canvas or SVG.
- FSRS spaced repetition.
- Web Speech API or an appropriate Mandarin TTS service.
- Audio playback.
- Recharts for statistics.

Architecture:
- Modular components.
- Reusable UI.
- Typed services.
- Separate learning engine.
- Separate vocabulary database.
- Separate curriculum data.
- Database migrations.
- Automated tests.

The application must be responsive and work on desktop, tablet, and mobile.

Do not build the entire application in one component.

---

# 3. COMPLETE APPLICATION NAVIGATION

Create a persistent sidebar.

Sections:

1. Dashboard.
2. Learn Vocabulary.
3. Daily Review.
4. Practice.
5. Dictionary.
6. HSK Course.
7. Reading.
8. Grammar.
9. Listening.
10. Writing.
11. My Decks.
12. Study Plan.
13. Statistics.
14. Settings.

All sections must be connected.

For example:
- A word discovered in a story can be added to a vocabulary deck.
- A vocabulary error can create a recommended practice activity.
- A grammar lesson can generate writing exercises.
- Completing an exercise updates the dashboard.
- The study plan must automatically consider overdue reviews.

---

# 4. DASHBOARD

Create a personalized dashboard.

Show:

- Current estimated HSK level.
- Current HSK 4 course progress.
- Total vocabulary learned.
- Vocabulary mastered.
- Vocabulary pending.
- Daily reviews.
- New words scheduled.
- Current streak.
- Daily goal.
- Weekly goal.
- Study time.
- Accuracy by skill.
- Upcoming reviews.
- Weekly activity calendar.

Include a prominent "Continue studying" button.

Create a daily activity recommendation based on actual learning progress.

Never display fake statistics.

---

# 5. VOCABULARY AND DICTIONARY

Create a comprehensive searchable Mandarin dictionary.

Target architecture: 150,000+ vocabulary entries.

Every entry should support:

- Simplified Chinese.
- Pinyin with tone marks.
- Pinyin with tone numbers.
- Spanish definition.
- English definition when available.
- Part of speech.
- HSK 3.0 level.
- Frequency ranking.
- Frequency score.
- Character decomposition.
- Radical.
- Stroke count.
- Stroke-order data.
- Example sentences.
- Audio pronunciation.
- Synonyms.
- Related words.
- Mnemonics.
- Personal notes.

Do not include a traditional-character field.

## HSK classification

Allow filtering by HSK 1–6 and HSK 7–9.

For HSK 4, clearly distinguish:

- Words introduced in HSK 4.
- Words inherited from HSK 1–3.
- Total cumulative vocabulary.

## Frequency classification

Create an independent frequency system.

Allow filtering by:
- Most frequent words.
- Frequency bands.
- Frequency rank.
- HSK level.
- Part of speech.
- Topic.

Do not treat HSK level as a substitute for frequency.

Use properly licensed frequency datasets.

## Dictionary search

Search by:
- Chinese.
- Pinyin.
- Spanish meaning.
- English meaning.

Support favorites, custom lists, filters, and sorting.

## Word detail screen

Display:
- Large Chinese characters.
- Pinyin.
- Audio.
- Spanish meaning.
- HSK level.
- Frequency rank.
- Example sentences.
- Character decomposition.
- Radicals.
- Stroke order.
- Synonyms.
- Related words.
- Mnemonics.
- Add to deck.
- Start learning.

Clicking a character should open its character detail screen.

---

# 6. HANZIO-STYLE VOCABULARY LEARNING

This is the central feature.

Implement the four independent learning dimensions.

## MODE 1 — MEANING

Display a Chinese word.

Ask the learner to recall and type its Spanish meaning.

Validate the answer and provide feedback.

## MODE 2 — PINYIN

Display the Chinese word.

Ask the learner to write its pinyin.

Validate:
- Initials.
- Finals.
- Tones.
- Tone marks.
- Tone numbers.

Incorrect tones must not be silently accepted.

## MODE 3 — WRITING

Display the Spanish meaning or pinyin.

Ask the learner to write the corresponding simplified Chinese characters from memory.

Integrate Hanzi Writer.

Support:
- Stroke animation.
- Stroke-order quizzes.
- Guided writing.
- Freehand writing.
- Replay.
- Retry.
- Stroke count.
- Stroke direction.

## MODE 4 — AUDIO

Play a Mandarin pronunciation.

Ask the learner to identify the corresponding Chinese word.

Include distractors with similar sounds when appropriate.

## Independent progress

Each word must maintain four independent learning states.

Example:

A word can be:
- Meaning: mastered.
- Pinyin: learning.
- Writing: weak.
- Audio: mastered.

Never mark a word completely mastered because only one exercise was answered correctly.

---

# 7. SPACED REPETITION ENGINE

Implement a real adaptive spaced-repetition system using FSRS or an equivalent documented algorithm.

Track each of the four learning dimensions separately.

Store:
- Review date.
- Review history.
- Accuracy.
- Difficulty.
- Stability.
- Consecutive successes.
- Learning state.
- Next review date.

Include four response ratings:
- Again.
- Hard.
- Good.
- Easy.

Failed answers should return sooner.

Successful answers should receive progressively longer intervals.

The engine must:
- Automatically generate daily reviews.
- Prioritize difficult vocabulary.
- Avoid unnecessary repetitions.
- Consider overdue cards.
- Support configurable daily limits.
- Generate future review forecasts.

---

# 8. COMPLETE HSK 4 COURSE

This is a major requirement.

Do not build only a vocabulary list labeled HSK 4.

Create an actual structured educational course.

The course must follow the official HSK 3.0 HSK 4 syllabus.

Organize it into units, lessons, and assessments.

## A. HSK 4 vocabulary

Include the complete 1,000 new words introduced at HSK 4, plus access to the 1,000 cumulative words from HSK 1–3.

Each word must have:
- Simplified characters.
- Pinyin.
- Spanish translation.
- Part of speech.
- Example sentences.
- Audio.
- Frequency.
- Character information.
- Learning exercises.

Group vocabulary into meaningful thematic units.

Possible themes:
- Daily life.
- Education.
- Work.
- Society.
- Communication.
- Travel.
- Health.
- Relationships.
- Environment.
- Technology.
- Culture.
- Opinions and abstract concepts.

Use the official syllabus classification wherever available.

## B. HSK 4 grammar

Include the complete set of grammar points required by the official HSK 4 curriculum.

The official syllabus introduces 95 additional grammar points at this level.

For each grammar point, provide:

1. Name.
2. Structure.
3. Explanation in Spanish.
4. When to use it.
5. Sentence formula.
6. Positive examples.
7. Negative examples.
8. Questions.
9. Common mistakes.
10. Comparison with similar structures.
11. Practice exercises.

Explanations must be detailed enough for someone who needs to rebuild their understanding from the beginning.

Do not provide superficial definitions.

## C. HSK 4 characters

Include the official character requirements.

Distinguish:
- Characters introduced for recognition.
- Characters introduced for writing.
- Characters already introduced at earlier levels.

For every character, provide:
- Meaning.
- Pinyin.
- Radical.
- Components.
- Stroke count.
- Stroke animation.
- Writing practice.
- Example words.

## D. HSK 4 lesson structure

Each unit should include:

1. Vocabulary introduction.
2. Character practice.
3. Grammar explanation.
4. Reading passage.
5. Listening exercise.
6. Writing activity.
7. Speaking or pronunciation activity.
8. Integrated exercises.
9. Unit review.
10. Unit assessment.

## E. HSK 4 progress

Track completion independently for:
- Vocabulary.
- Grammar.
- Characters.
- Reading.
- Listening.
- Writing.
- Speaking.

Allow units to unlock progressively.

Allow revision of earlier units.

---

# 9. PERSONALIZED PLACEMENT TEST

Before generating my study plan, create an initial diagnostic evaluation.

The test must assess:

- Vocabulary recognition.
- Vocabulary recall.
- Pinyin.
- Tone recognition.
- Grammar.
- Reading comprehension.
- Listening comprehension.
- Character recognition.
- Character writing.

Include questions from HSK 1, 2, 3, and 4.

Do not simply ask me what level I think I am.

Measure my actual performance.

At the end, generate:

- Estimated level.
- Vocabulary gaps.
- Grammar weaknesses.
- Writing weaknesses.
- Listening weaknesses.
- Reading weaknesses.
- Recommended starting unit.

Do not force me to repeat material I have genuinely mastered.

Use diagnostic results to personalize the course.

---

# 10. PERSONALIZED REALISTIC STUDY PLAN

Build an intelligent study planner.

The plan must be generated from:

- Placement test results.
- Current vocabulary knowledge.
- Grammar weaknesses.
- Available study time.
- Desired examination date.
- Learning speed.
- Review workload.

During onboarding, ask:

1. How many days per week can I study?
2. How many minutes or hours per day can I realistically dedicate?
3. Do I have a target HSK examination date?
4. Which skills are most difficult for me?

Use 90 minutes per day, five days per week as a suggested initial schedule, but make every parameter editable.

Allow longer study sessions, including a five-hour daily target, without making that the default minimum.

Do not promise that I will pass HSK 4 in an arbitrary number of weeks.

Calculate the estimated course duration based on actual workload and performance.

## Daily schedule

A typical 90-minute session could include:

- 20 minutes: spaced repetition.
- 20 minutes: new vocabulary.
- 15 minutes: grammar.
- 15 minutes: reading.
- 10 minutes: listening.
- 10 minutes: writing.

These proportions must adapt to my weaknesses.

## Weekly schedule

Create a structured weekly calendar.

Include:
- New vocabulary.
- Grammar units.
- Reading stories.
- Listening exercises.
- Writing practice.
- Revision.
- Weekly assessment.

Include one lighter review day and an optional rest day.

## Adaptive planning

The system must automatically adjust the plan.

Examples:

If I repeatedly fail grammar exercises:
- Increase grammar practice.
- Recommend the relevant lesson.
- Generate additional examples.

If I cannot remember characters:
- Increase writing practice.
- Schedule more stroke quizzes.
- Reintroduce forgotten vocabulary.

If I have too many overdue reviews:
- Reduce the number of new words.
- Prioritize existing reviews.

If I consistently perform well:
- Gradually increase difficulty.

Display:
- Today's tasks.
- Weekly objectives.
- Completed activities.
- Upcoming milestones.
- Estimated course completion.
- Readiness assessment.

Allow the user to regenerate the plan whenever circumstances change.

---

# 11. READING LIBRARY

Create a complete graded-reading section.

Organize original stories by HSK level.

Prioritize HSK 3 and HSK 4 content.

Each story must include:
- Chinese title.
- Spanish title.
- Chinese text in simplified characters.
- Pinyin.
- Spanish translation.
- Audio.
- Estimated reading time.
- Vocabulary list.
- Grammar points.
- Comprehension exercises.

Reading interface:

- Toggle pinyin.
- Toggle translation.
- Play full audio.
- Play individual sentences.
- Adjust audio speed.
- Repeat sentences.
- Highlight unknown vocabulary.

Clicking any Chinese word must open its dictionary detail.

Allow unknown words to be added directly to a deck and the spaced-repetition engine.

Include:
- Multiple-choice questions.
- True or false.
- Sentence ordering.
- Fill in the blanks.
- Short-answer questions.

Stories must be original and appropriate for their assigned level.

Do not copy copyrighted graded readers.

---

# 12. GRAMMAR LIBRARY

Build a complete structured grammar library.

Organize it by HSK 1–9.

Prioritize the HSK 3 and HSK 4 grammar needed for my course.

Each entry must include:
- Explanation in Spanish.
- Chinese structure.
- Pinyin.
- Examples.
- Translation.
- Positive and negative forms.
- Question forms.
- Similar structures.
- Common mistakes.
- Exercises.

Include:
- Sentence completion.
- Word ordering.
- Translation.
- Error correction.
- Sentence construction.
- Free production.

Allow saving grammar points as favorites.

Track mastery independently for each grammar point.

---

# 13. WRITING AND HANZI PRACTICE

Create a dedicated writing environment.

Use Hanzi Writer for character animations and stroke quizzes.

Include:

A. Character practice.
- Stroke order.
- Stroke direction.
- Stroke count.
- Radical.
- Guided writing.
- Freehand writing.

B. Vocabulary writing.
- Show meaning.
- Ask for the Chinese word.
- Validate the answer.

C. Dictation.
- Play audio.
- Ask the learner to write the word or sentence.

D. Sentence writing.
- Build sentences.
- Translate Spanish into Chinese.
- Correct grammar.

E. Free writing.
- Write paragraphs.
- Write short compositions.
- Receive feedback on vocabulary and grammar.

Clearly distinguish automated stroke-order validation from advanced handwriting recognition.

---

# 14. LISTENING AND PRONUNCIATION

Include:

- Word recognition.
- Tone recognition.
- Minimal pairs.
- Sentence listening.
- Conversations.
- Dictation.
- Listening comprehension.
- Shadowing.
- Audio repetition.

Teach all Mandarin tones and relevant tone-sandhi patterns.

Support native or high-quality Mandarin audio.

Allow different playback speeds.

Where supported, let users record themselves and compare pronunciation.

Do not claim precise pronunciation scoring if the selected speech service cannot provide it.

---

# 15. CUSTOM VOCABULARY DECKS

Allow unlimited custom decks.

Features:
- Create.
- Rename.
- Delete.
- Add words.
- Import CSV.
- Export CSV.
- Add from dictionary.
- Add from reading.
- Add from grammar lessons.
- Add mistakes automatically.

A word can belong to several decks while retaining a single learning history.

Create thematic collections and HSK collections.

---

# 16. STATISTICS AND PROGRESS

Create a detailed statistics section.

Measure:

- Total vocabulary learned.
- Total vocabulary mastered.
- Vocabulary by HSK level.
- Vocabulary by frequency.
- Character mastery.
- Pinyin accuracy.
- Meaning accuracy.
- Writing accuracy.
- Listening accuracy.
- Reading comprehension.
- Grammar mastery.
- Study time.
- Review consistency.
- Weekly activity.
- Monthly activity.

Include charts and a calendar heatmap.

Identify the learner's weakest skills.

Generate recommendations from real performance data.

---

# 17. GAMIFICATION

Include:
- XP.
- Levels.
- Daily goals.
- Weekly goals.
- Streaks.
- Achievements.
- Milestones.

Gamification should encourage consistent study without replacing actual learning assessment.

---

# 18. OCR AND CHINESE TEXT IMPORT

Prepare an OCR module.

Allow uploading an image containing simplified Chinese.

The system should:
- Recognize Chinese text.
- Extract sentences.
- Segment words.
- Display pinyin.
- Display Spanish meanings.
- Identify unknown vocabulary.
- Save words to decks.

Use an actual OCR solution.

---

# 19. DATA SOURCES

Use documented and legally usable resources.

Recommended:

CC-CEDICT:
https://www.mdbg.net/chinese/dictionary

Make Me a Hanzi:
https://github.com/skishore/makemeahanzi

Hanzi Writer:
https://hanziwriter.org/

Official HSK:
https://www.chinesetest.cn/syllabus

Use:
- Official HSK 3.0 vocabulary.
- Official HSK 3.0 character lists.
- Official HSK 3.0 grammar.
- Properly licensed word-frequency data.
- Original reading content.
- Licensed audio or appropriate TTS.

Maintain source provenance for every imported dataset.

Document:
- Source.
- Version.
- License.
- Import date.

Do not invent vocabulary definitions or official HSK classifications.

If a dataset provides Chinese and pinyin but not Spanish definitions, enrich it through a separate, clearly identified translation process.

Keep official syllabus data separate from supplementary educational content.

Build import scripts for JSON and CSV.

---

# 20. DATABASE AND USER DATA

Use Supabase and PostgreSQL.

Create normalized tables for:

- Users.
- Vocabulary.
- Characters.
- Radicals.
- Character components.
- Vocabulary examples.
- Synonyms.
- Frequency.
- HSK levels.
- HSK vocabulary.
- Grammar.
- Lessons.
- Units.
- Stories.
- Story vocabulary.
- Audio.
- Decks.
- Deck words.
- Learning progress.
- Review history.
- Review sessions.
- Writing attempts.
- Listening attempts.
- Daily statistics.
- Study plans.
- Study tasks.
- Achievements.

Store progress independently by user, word, and learning dimension.

Use appropriate Row Level Security.

Support persistent progress and data export.

---

# 21. DESIGN AND USER EXPERIENCE

Create a sophisticated, minimal educational product.

Design direction:
- Modern.
- Elegant.
- Professional.
- Minimal.
- Calm.
- Excellent typography.
- Generous whitespace.
- Clear navigation.
- Beautiful Chinese character presentation.

Suggested palette:

- Deep navy: #17212F.
- Dark blue: #243449.
- Warm white: #F8F7F3.
- Light gray: #E8E9E7.
- Muted green: #88A795.
- Soft gold: #D9B879.

Include light and dark modes.

Make learning screens distraction-free.

The Chinese characters must be the visual focus of vocabulary cards.

Do not make the application look like a children's game.

---

# 22. FUNCTIONAL REQUIREMENTS

Every button must work.

Every navigation item must lead to a functional section.

Every exercise must:
- Accept input.
- Validate responses.
- Display feedback.
- Update learning progress.
- Update statistics.
- Schedule future reviews when appropriate.

All data must persist.

No fake statistics.

No non-functional buttons.

No empty pages presented as finished features.

No hardcoded fake vocabulary pretending to be a complete database.

If an external API requires configuration, create the integration and clearly document the necessary environment variables.

Do not expose API keys in frontend code.

---

# 23. IMPLEMENTATION STRATEGY

Inspect the existing repository.

Preserve useful existing code.

Then implement the complete product in a logical order:

1. Foundation and design system.
2. Supabase database and authentication.
3. HSK 3.0 data import.
4. Vocabulary dictionary.
5. Four independent learning modes.
6. Spaced-repetition engine.
7. Hanzi writing system.
8. HSK 4 course.
9. Placement assessment.
10. Personalized study planner.
11. Reading library.
12. Grammar library.
13. Listening.
14. Writing.
15. Decks.
16. Statistics.
17. OCR.
18. Gamification.
19. Testing and deployment.

This order is for development organization, not permission to omit later modules.

All requested modules must be implemented.

Keep the application runnable throughout development.

Do not stop after writing a plan. Continue implementing, testing, and fixing errors.

---

# 24. ACCEPTANCE CRITERIA

Before declaring the application complete, verify:

- The interface uses simplified Chinese exclusively.
- The curriculum uses HSK 3.0 exclusively.
- HSK 4 contains the correct official vocabulary.
- HSK 4 grammar is represented accurately.
- HSK 4 character requirements are included.
- The placement test works.
- The personalized study plan is generated.
- The four vocabulary learning modes work independently.
- FSRS schedules actual reviews.
- Hanzi Writer animations work.
- Writing exercises accept input.
- Reading stories work.
- Interactive dictionary works inside stories.
- Audio plays correctly.
- Grammar exercises work.
- Custom decks persist.
- Statistics reflect real activity.
- User data persists after refreshing.
- Authentication and database security work.
- The interface is responsive.

Do not declare a module complete unless its core functionality has been tested.

# FINAL INSTRUCTION

Build Chinese Mastery as a complete personal Mandarin learning environment.

The central objective is not to memorize thousands of isolated vocabulary entries.

It is to develop the ability to:
- Recognize Chinese.
- Understand meaning.
- Recall vocabulary.
- Read naturally.
- Hear and understand Mandarin.
- Pronounce words correctly.
- Write simplified characters.
- Construct grammatically correct sentences.
- Communicate confidently.
- Prepare effectively for HSK 4.

The platform must adapt to the learner rather than forcing the learner through a rigid generic course.

Start by inspecting the repository and identifying the implementation requirements.

Then immediately begin building the application.

Do not finish with a proposal or a static mockup. Deliver working software.