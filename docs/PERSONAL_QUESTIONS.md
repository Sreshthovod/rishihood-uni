# Personal conversation and picture questions

The guided session (Patient Profile) asks a warm built-in opener, then **two personal questions**, then
shows **one of the caregiver's photos with a question about that moment**. Questions are made from what
the caregiver entered and from how the patient did before: something the patient got wrong (or needed a
clue for) in any activity comes up again in the next session as a relaxed chat. Since 2026-10-23 Gemini
questions are **asked automatically, without caregiver approval**, and since 2026-10-24 **as Gemini writes them**: the owner removed SNEHA's wording checks (see Checks below).

Code:
- `src/shared/questions/`: shared by the device and the server.
- `src/services/questionService.ts` and `src/hooks/useTodayQuestions.ts`.
- `src/services/practiceTopics.ts`: what the patient is practising, from every activity.
- `src/services/autoQuestions.ts` and `src/hooks/useAutoQuestions.ts`: the automatic Gemini runs.
- `src/services/sessionPhotos.ts` and `src/hooks/useSessionPhoto.ts`: the picture step.
- `server/questions.ts`, with the route `POST /api/questions/generate`.
- `src/components/caregiver/QuestionBankPanel.tsx`, on the Caregiver Setup page.

## Where questions come from
1. **Rule-based (always on, offline):** one question per thing the caregiver entered: family members, hometown, past work, festivals, food, music, interests, routine steps, and caregiver-confirmed memories. They use fixed, warm templates in English, Hindi, Assamese and Mizo, and need no approval because they only restate the caregiver's own entries. **Assamese and Mizo wording needs native-speaker review.**
2. **Google Gemini (automatic, with consent):** made in the background when the app opens, when the patient view opens, after every finished activity session, and when the caregiver's entries change. A new run happens only when something changed (a new day, a new thing to practise, new photos or topics, a harder day), at most 4 times a day. Questions are asked straight away as Gemini wrote them; there is no review queue and no wording check. The caregiver sees every automatic question under **Asked automatically** and can **Stop using** any of them, or turn the feature off by withdrawing consent. Automatic questions never asked within 14 days are retired. Older questions still waiting for review are asked too.
3. **Built-in questions:** used only when there isn't enough personal information yet.

## Consent (shown in the app, version 3)
> I agree that SNEHA may send the details I entered about this person (names, relationships, places, interests, festivals, food, music, routines, confirmed memories and what I wrote about their photos, plus a summary of recent activity results such as "needed help 2 of last 3 times") to Google Gemini through the SNEHA server, to create conversation and picture questions. Gemini's questions are asked automatically, as Gemini writes them, without my review and without SNEHA filtering their wording; I can see every question asked and stop any of them, and I can withdraw this consent at any time. Photos, notes and recordings are not sent.

The consent is stored per patient on the device (version, who gave it, when), and it can be withdrawn. Without it, only the rule-based and built-in questions are used and the server refuses the request. A caregiver who agreed to version 1 ("I will review every suggestion") or version 2 ("questions that pass SNEHA's safety checks") is asked once to agree to version 3; until then nothing is made automatically.

**What is sent:**
- the topics (names and short details);
- the topics to avoid;
- which topics are being practised, were asked recently, or weren't understood;
- why a topic is being practised, as counts only ("Photo Recall: needed practice on 2 of the last 3 days");
- for up to 12 photos, the caregiver's words about the moment (Memory Bank title and description; family member, relationship and "favourite shared memory"), at most 160 characters each;
- whether today is a harder day.

**What is not sent:** caregiver notes, photos, recordings, record ids and transcripts.

**What the server keeps:** nothing about the person. The audit log records only the caregiver, the model and the number of suggestions kept and rejected.

For real patients, use a paid or data-protected Gemini tier: free tiers may use prompts to improve Google's products.

## Checks (owner decision 2026-10-24: wording is no longer filtered)
SNEHA's safety checks were dropping Gemini questions, so the owner asked for them to be removed. Gemini's questions are now kept as written. A question is left out only when the app cannot use it:
- it isn't about one of the topics sent (a picture question must be about one of the photos sent), so the app would not know when or with which photo to ask it;
- it is missing a question, hint, reply or the 3 tap-answers, or a field is too long;
- it is an exact duplicate.

**No longer checked:** topics to avoid, "do you remember…" and quiz wording, clinical words, health, medicine, hospitals, death and loss, more than one question at once, the script for Hindi and Assamese, and gentleness on a harder day. Topics to avoid are still never *sent* to Gemini as topics, and the prompt still asks Gemini to follow all of these rules, but nothing enforces them. The spoken replies of the voice conversation (`src/shared/voice/turn.ts`) still use the old checks.

The prompt tells Gemini to:
- use only the facts given;
- ask open questions (what, how, "tell me"), never yes/no;
- never quiz, never ask whether they remember, never mention health, death or the topics to avoid.

Caregiver edits are refused only when empty or over 200 characters.

**Limits:** 20 suggestion requests per caregiver per day. The model gets up to 40 s, with one retry if Google is briefly overloaded; if the main model (`gemini-3.5-flash`) is still busy (HTTP 503/429) or too slow, SNEHA tries `gemini-3.6-flash`, then `gemini-3.5-flash-lite` (added 2026-10-24 after a live "model service answered HTTP 503"). Real check the same day (synthetic profile, English): 4 questions in 9 s, 2 of them picture questions about the moments described, none left out.

## What counts as practice (all activities)
An item is practised when its last result was wrong, or right only after a clue or a second try (`src/domain/itemHistory.ts`). Skips, timeouts, speech not understood and caregiver help never count.

| Activity | Becomes the topic |
|---|---|
| Photo Recall, and "Who is with you?" in the picture step | the person or memory in the photo |
| Routine Recall | the routine step (e.g. "Morning tea") |
| Object Recognition | the object (e.g. "Traditional Rain Umbrella"), as an extra topic |
| Story Recall | the story, as an extra topic |
| Pattern Sequence | left out: numbers and shapes are not something to chat about |

Gemini is told to bring the topic up naturally ("How do you like your morning tea?"), never to mention the activity, say they got something wrong, or test. Without Gemini, rule-based questions exist for objects and stories too.

## The picture step
- One of the caregiver's photos (confirmed Memory Bank photos and family members with a photo, the same photos as Photo Recall), never a stranger. The photo the patient is practising comes first, then new ones, then reviews (spaced practice). Photos are never sent to Gemini.
- **Question about the moment:** Gemini's question for that photo, written from the caregiver's words ("Morning tea in the garden with Rina" → "What did you and Rina do in the garden that morning?"), else a rule-based one ("This picture is from Morning tea in the garden. What was happening that day?"). Open answers, unscored, like the conversation.
- **"Who is with you in this picture?"** comes first only for a person the patient got wrong or needed a clue for before (in the very next session, even the same day; not on a harder day; not again once named right today), with 2–4 name choices (today's Photo Recall level) and a clue button (the relationship, never the name). It is recorded as Photo Recall, so it feeds spaced practice, analytics and reports. Feedback never says wrong: "Yes — this is Rina, your daughter" or "This is Rina, your daughter", then the question about the moment. A spoken answer counts only if it clearly names one choice; otherwise SNEHA asks the patient to tap.
- No photos yet: the built-in pictures are shown as before (open chat).

## Choosing today's questions (deterministic)
1. Up to two questions (one on a harder day) about what the patient is practising, most recent first.
2. Then new Gemini questions that have not been asked yet, newest first, so questions made with **Make new questions now** (or by a background run) are used in today's list straight away, even on topics talked about before. The button always asks Gemini, even if nothing changed since the last run (the server's 20-a-day limit still applies).
3. Next come topics least recently talked about (never first). Approved AI questions come before rule-based ones on the same topic. There is one question per topic.
4. A question that wasn't understood or got no answer last time is asked later, and anything asked today goes last.
5. On a harder day (caregiver note), only gentle topics are used: festivals, food, music, interests, places, routine.
6. Topics to avoid, and excluded or unconfirmed memories, are never used.

The list is fixed once the conversation moves past the opener. A clue the patient asks for is now recorded, as it is in the games. Built-in questions keep their tailored replies and tap-answers; personal questions bring their own.

## Real Gemini check (synthetic profile, 2026-10-23, `gemini-3.5-flash`)
| Language | Questions | Rejected | Time |
|---|---|---|---|
| English | 5 | 0 | 11 s |
| Hindi | 5 | 0 | 11 s |
| Assamese | 5 | 0 | 25 s (one retry after "overloaded") |

The first run invented details (for example "tea gardens" for a hometown), so the prompt now forbids adding facts. In the second run the questions used only the entered details.

## Tests
- `src/shared/questions/questions.test.ts` (24): context, the remaining topic check, that wording is no longer filtered, rules in 4 languages, selection rules, prompt contents.
- `src/services/questionService.test.ts` (7): consent v2, device re-check, automatic approval, older suggestions re-checked, stopped questions, picture questions kept out of the chat, edits, the practice link.
- `src/services/practiceTopics.test.ts` (5): every activity maps to its topic; what counts and what never counts; notes are counts only; two practice questions (one on a harder day).
- `src/services/autoQuestions.test.ts` (5): runs only with consent v2, signed in, online; saves without approval; runs again only on a change; 4 a day; failures change nothing; stale questions retired.
- `src/services/sessionPhotos.test.ts` (7): caregiver photos only; practised person first with "Who is with you?" (also in the next session the same day; not on a harder day; not again once named right today); choices; spoken-name matching; feedback never says wrong; Gemini or rule-based question about the moment.
- `server/questions.test.ts` (5): sign-in, consent, bounded input (notes and photo descriptions too), the daily limit, model failure or unusable output, picture questions only for photos sent, and nothing stored but counts.
- **Mutation checks (2026-10-23, picture step and automatic mode):** treating a skip as practice, running automatically with v1 consent, feedback saying "wrong", asking "Who is with you?" without a past mistake, two practice questions on a harder day, and accepting a picture question for an unknown photo each make a test fail.
- **Mutation checks:**

  | Gate disabled | Tests failing |
  |---|---|
  | Avoid-topics filter | 4 |
  | Approval gate | 3 |
  | Consent check | 1 |
  | Daily limit | 1 |
