# Next-day personalisation of items (`personal-v1`)

Code: `src/domain/itemHistory.ts` (rules), `src/hooks/usePersonalisedOrder.ts` (used by the activities),
`src/services/personalisedPools.ts` (the items each activity can show today), and the Today's Plan card.

Prompt 7 decides **how hard** each activity is today. This decides **which items** are shown:
which photos, objects, patterns, stories and routine steps. Both are deterministic and explained,
and neither judges the person.

## Rules

Each item's history comes from its recorded answers, per item and per patient day:

| What happened | Effect |
|---|---|
| Right first time, no clue | Moves up a box; returns after 1 → 2 → 4 → 7 days |
| Needed a clue, a second try, or was answered wrongly | Box 1: comes back **the next day**, with "A clue is ready if you would like it" on the hint button |
| Speech recognition failed, caregiver helped, no answer in time, skipped, left | No change |

Several answers on one day count once. A day with a mix of results counts as practice.

### Today's order
1. Items due for practice, at most half of the session (rounded up).
2. Items not practised yet, least recently seen first.
3. Familiar items due for review.
4. Other familiar items.
5. Practice items over the cap.
6. Items already shown today, so "Play again" brings something different.

When a caregiver note says today is affected (see ADAPTATION.md), familiar items come first and at most one practice item is included.

The clue is **never shown automatically**: only the button's wording and outline change. A clue the patient asks for counts as help, so results stay honest. The order is fixed when an activity opens, and answers during the session don't reshuffle it.

## Per activity
- **Photo & Memory Recall:** the photo asked about is the next in the personalised order (a photo linked to the current conversation topic still comes first). The other photos shown are the next ones in that order, in shuffled positions.
- **Object Recognition, Pattern Sequence:** items in personalised order (patterns at today's level come first).
- **Story Reminiscence:** story order; a story with a question that needed help comes back first.
- **Daily Routine:** questions about routine steps that needed help are asked first.
- **Guided session (Patient Profile):** what the patient practises in any activity (Photo Recall, Routine, Object, Story) becomes a topic for the next session's conversation questions, and the picture step shows the caregiver's photos in this same order, asking "Who is with you?" first for a person being practised (recorded as Photo Recall). See [PERSONAL_QUESTIONS.md](PERSONAL_QUESTIONS.md).

## Caregiver view
Today's Plan shows a line per activity, e.g. "Items: practising 1 again (a clue is offered early), 2 new."

## Tests
`src/domain/itemHistory.test.ts` (15) covers:
- the box rules;
- which outcomes count and which don't;
- one result per day;
- the patient's time zone, other patients and activities, technical failures and duplicates;
- story grouping;
- each step of the order;
- the practice cap;
- easier days;
- "play again";
- determinism and exclusions;
- conversation rotation;
- the synthetic Day 0–2 journey.

Mutation checks confirmed that the clue rule, neutral outcomes, the cap, "shown today" and caregiver help are each caught by a test.
