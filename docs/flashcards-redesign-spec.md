# Spec: Flashcards Navigation and Card Detail Redesign

## Objective
Make flashcards easier to navigate and more memorable without replacing the existing broad vocabulary library.

The current flashcards flow is chapter-first, but after a user opens a chapter, study always starts from card 1. This is frustrating when the user wants to resume around a later card, such as card 50. The redesign keeps the chapter dashboard, adds a simple second dashboard inside each chapter, and lets the user start review from any selected card.

## Confirmed Intent
- Preserve the current broad vocabulary library.
- Do not add search/filter for version 1 of this redesign.
- Keep the Flashcards tab as a topic/chapter dashboard.
- Add a second dashboard inside each topic/chapter that lists all cards.
- Let the user start from any card in the chapter.
- If the user starts from card 50, review continues card 50 -> 51 -> 52 -> end only.
- Do not wrap back to card 1 after reaching the end.
- Show only English on the second dashboard to avoid spoiling the Luxembourgish answer.
- Show a small subtle progress state on each card row: new, learning, mastered.
- On the flipped card, show the Luxembourgish word, then a short Luxembourgish sentence, then the English sentence translation.
- Show an approved image below the sentence when the card has one.
- Images are selective, not required for every card.
- Image assignment must be approved before images are added to cards.
- New words and sentences will be supplied by the owner and added directly to app data files; no in-app word editor is needed for version 1.

## User Flow
```text
Flashcards tab
  -> Topic dashboard
     -> Topic card dashboard
        -> Review mode starting from selected card
```

### Topic Dashboard
The Flashcards tab remains a dashboard of topics/chapters:

```text
Flashcards
Choose a chapter to practice

1  Greetings & Basic Phrases
   57 cards

2  Countries, Family, Languages
   78 cards

...
```

The topic dashboard may continue to show existing chapter-level progress counts, but it should not become a search/filter screen in this version.

### Topic Card Dashboard
After tapping a topic, the user sees every card in that topic:

```text
Greetings & Basic Phrases
57 cards

[ Study from beginning ]

1. hello                  new
2. goodbye                learning
3. thank you              mastered
...
50. water                 learning
```

Rules:
- Each row shows card number, English only, and subtle progress state.
- Do not show the Luxembourgish word on this dashboard.
- Do not show sentence/image badges on this dashboard.
- Tapping a row starts review from that card.
- `Study from beginning` starts from card 1.

### Review Mode
If the user taps card 50, review starts from card 50 and continues to the end:

```text
50 -> 51 -> 52 -> end
```

The front side should show English:

```text
water
```

The flipped side should show:

```text
Waasser

Ech drénke Waasser.
I drink water.

[approved image, if selected]

[audio]

[Hard] [Good] [Easy]
```

## Content Rules
### Short Sentences
Every useful flashcard should eventually have a very short example sentence. Sentences are meant as memory anchors, not full grammar lessons.

Guidelines:
- Prefer short A1/A2 sentences.
- Use natural, exam-useful Luxembourgish.
- Include English translation.
- Keep sentences close to the target word.

Example:

```json
{
  "english": "water",
  "luxembourgish": "Waasser",
  "sentence": {
    "lb": "Ech drénke Waasser.",
    "en": "I drink water."
  }
}
```

### Images
Images are only added to selected cards after approval.

Process:
1. Propose candidate words that would benefit from images.
2. Owner approves which cards get images.
3. Owner confirms the specific image or image direction.
4. App data is updated.

No generic placeholders should appear for cards without images.

## Tech Stack
Existing stack:
- React 19
- Vite
- Tailwind CSS v4
- Zustand
- Node test runner

## Commands
- Run tests: `npm test`
- Build app: `npm run build`
- Lint: `npm run lint`
- Full backend-served app: `HOST=0.0.0.0 PORT=8010 ./run.sh`

## Project Structure
Likely relevant files:

```text
src/pages/FlashcardPage.jsx
src/pages/CardListPage.jsx
src/components/Flashcard.jsx
src/components/SRSControls.jsx
src/data/data.json
src/data/cardImages.json
src/stores/useProgressStore.js
src/utils/srs.js
test/srs.test.mjs
```

## Code Style
Follow existing React component style in the repo:
- Named exports.
- Functional components and hooks.
- Existing design tokens and utility classes.
- Keep navigation state URL-addressable where useful.
- Keep card progress logic in existing progress/SRS store paths.

## Testing Strategy
Add deterministic tests where logic changes:
- Starting a chapter review from a selected index uses that card as the first card.
- Review from selected card continues to the end only.
- No wraparound occurs after the final card.
- Progress state maps to new/learning/mastered correctly for dashboard display.

Runtime verification:
- Open Flashcards tab.
- Open a topic.
- Tap a later card.
- Confirm review starts at that card.
- Confirm the next button advances forward only.
- Confirm finishing returns to the topic card dashboard.
- Confirm flipped card shows sentence and image placement correctly.

## Boundaries
- Always preserve the broad vocabulary library.
- Always avoid showing the Luxembourgish answer on the topic card dashboard.
- Always keep image usage selective and approval-based.
- Ask first before removing vocabulary from the source library.
- Ask first before changing the SRS rating model.
- Never add unapproved images to cards.
- Never use generated/uncertain Luxembourgish sentences without review if they are being taught as correct.

## Success Criteria
- User can open Flashcards and still see chapter/topic dashboard.
- User can open any topic and see a numbered list of cards.
- Topic card list shows English only plus subtle progress state.
- User can start review from any listed card.
- Starting from card N reviews N through the end only.
- Flipped card shows Luxembourgish word, short sentence, English sentence translation, optional approved image below sentence, audio, and rating controls.
- `npm test` and `npm run build` pass.

## Open Questions
- Which existing cards should receive short example sentences first?
- Which cards should be proposed for images first?
- Should the topic card dashboard include a `Resume from last studied` button later, or is direct card selection enough?

