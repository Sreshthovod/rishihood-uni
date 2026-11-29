# Voice conversation (Prompt 11)

In the guided conversation (Stage 1 of the patient session), SNEHA **speaks** today's personal question, **listens** to the answer, **understands** it, **replies personally** with at most two gentle follow-ups, and then moves on. Today's questions are still chosen from the caregiver's entries and recent performance (see [PERSONAL_QUESTIONS.md](PERSONAL_QUESTIONS.md)).

## When it is used
It needs all four of these: the caregiver is **signed in** to the SNEHA cloud account, the device is **online**, the caregiver has given **voice consent** (Caregiver Setup → personal questions panel → "Voice conversation with Gemini"), and the browser **can record audio**. If any of them is missing, or Gemini fails during a turn, SNEHA uses the previous behaviour: the device voice, browser speech recognition and fixed replies. Tap answers always work.

## One turn
```
SNEHA speaks the question (Gemini voice, cached on the device)
 → records until a 2.5 s pause (no speech for 12 s = no answer; 25 s at most)
 → "SNEHA is thinking…" (a short spoken filler)
 → POST /api/voice/turn: Gemini hears the audio and returns
   {transcript, understood, mood, wants_to_stop, reply, follow_up, mentions}
 → safety checks → SNEHA speaks the reply → follow-up? listen again : next question
```

| Situation | What happens | Recorded as |
|---|---|---|
| Answer understood | Personal reply; a follow-up if allowed | open answer |
| Follow-ups | At most **2 per question**, **1 on a harder day** (caregiver note). None after distress or "I want to stop" | each follow-up is its own item (`<question>#f1`, `#f2`) |
| Not understood | "Could you say that once more?" **once**, then the hint and tap answers | `recognition_failed`, **never wrong** |
| No answer | One gentle re-prompt, then the existing timeout | `timeout`, never wrong |
| Seems upset | A fixed comforting line, no follow-up, flagged for the caregiver | open answer, mood `distressed` |
| Gemini busy or failing | The turn falls back to the device path | as today |

The mic button can end a recording early, or interrupt SNEHA. The on-screen status line reads Speaking / Listening… / SNEHA is thinking… and is announced to screen readers.

## Safety checks (before anything is spoken)
`checkTurn` in `src/shared/voice/turn.ts` uses the same rules as the personal questions (`src/shared/questions/validate.ts`):
- no quizzing or "do you remember" (English, Hindi, Assamese and Mizo patterns);
- no health, medicine, death or clinical words;
- nothing about the caregiver's "topics to avoid";
- the reply contains no question; the follow-up is one question;
- the right script for Hindi and Assamese; length limits.

A failing reply is replaced by the question's own approved fixed reply; a failing follow-up is dropped. The model gets only the question, the patient's first name/honorific, the last few lines of this question's conversation and the topics to avoid.

## What is stored
- **Audio is never stored**, on the device or the server. It is sent to Gemini only for that turn.
- The **text** of each line (SNEHA's and the patient's) is kept in `conversation_turns` (Dexie v7) and synced as an append-only record (migration `0003_conversation_turns.sql`). The Evidence Timeline shows it per question, labelled as a transcription that may contain mistakes, with distress highlighted.
- People, places, food and events the patient mentions become **unconfirmed** Memory Bank suggestions (`source: patient_conversation`), deduplicated, and never used until the caregiver confirms them.
- The server audit log records counts only.

## SNEHA's voice
Device clip cache (Dexie `voice_cache`, 300 clips, least-recently used removed first) → Gemini TTS (online + signed in + consent; questions, hints and phrases are prefetched when the session opens so they also play later offline) → the device's own voice for that language → text on screen.

## Server
| Route | Limit | Notes |
|---|---|---|
| `POST /api/voice/turn` | 300/day per caregiver; audio ≤ 2 MB base64; 12 s | consent v1 required; 503 `voice_not_configured` without a key; 502 on model failure (the device falls back) |
| `POST /api/voice/speak` | 400/day per caregiver; text ≤ 400; 15 s | returns WAV (base64) |

Models (server env, comma lists allowed): `GEMINI_VOICE_MODELS` (default `gemini-flash-lite-latest,gemini-3.1-flash-lite`), `GEMINI_TTS_MODEL` (default `gemini-3.8-flash-lite-tts,gemini-3.8-flash-tts`), `GEMINI_TTS_VOICE` (default `Kore`). The next model is tried when one is busy or slow.

**Quota:** on 2026-10-23 a free Gemini key allowed only **10 lite-TTS requests a day**. Daily use needs billing enabled on the Google project. The clip cache keeps repeat use low.

## Languages (synthetic test, 2026-10-23)
`scripts/voice-language-check.ts` has Gemini speak fixed, non-personal sentences and sends them through the turn route. No real recordings were used. See [LANGUAGE_SUPPORT.md](LANGUAGE_SUPPORT.md).

| Language | Character error | Listen | Speak | Status |
|---|---|---|---|---|
| English | 0% | — | — | works |
| Hindi | 0.8% | — | — | works |
| Assamese | 6.9% (3 sentences) | 2.1 s | 2.8 s | works; **needs native-speaker review** |
| Mizo | 13.4% | 1.9 s | 3.3 s | **experimental**: one sentence misheard |

## Tests
- `src/services/voice/voice.test.ts`: pause detector, turn state machine (follow-up caps, harder day, retry once, distress, silence, outcomes never wrong).
- `src/shared/voice/turn.test.ts`: request schema, safety checks, Indian-language memory-test patterns.
- `server/voice.test.ts`: sign-in, consent, limits, 503/502, nothing stored but counts.
- `supabase/tests/conversation.test.ts`: migration 0003, append-only, row-level security.
- `src/services/sync/engine.test.ts`: turns upload once, download on another device, and wait until 0003 is applied.

## Manual check (needs a microphone; automated browsers have none)
1. Sign in, give voice consent, open the patient session on a phone or laptop with a microphone.
2. The first question is spoken in a natural voice; the status shows "Listening…".
3. Answer in a sentence and pause: "SNEHA is thinking…", then a reply that refers to what you said.
4. Answer the follow-up; after at most two, the next question comes.
5. Mumble once: SNEHA asks once more, then offers the tap answers.
6. Stay silent: one gentle re-prompt, then it moves on.
7. Say "I'm tired, I want to stop": a comforting line, no follow-up.
8. Caregiver → Evidence Timeline: the conversation appears; mentioned names appear as suggestions in the Memory Bank.
9. Turn off Wi-Fi: SNEHA continues with cached clips or the device voice and tap answers.

## Not included
Caregiver dictation, Gemini Live streaming, storing audio, voice conversation in Stages 2 and 3 (they only share the new voice), and native-speaker validation for Assamese and Mizo.
