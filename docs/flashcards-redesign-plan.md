# Implementation Plan: Flashcards Navigation and Card Detail Redesign

## Overview
Implement the confirmed flashcards redesign in small slices. The key behavior is start-from-any-card inside a topic, preserving the existing chapter dashboard and SRS flow.

## Architecture Decisions
- Keep the existing Flashcards tab chapter dashboard.
- Treat the topic card dashboard as the main navigation improvement.
- Use the URL or route state to enter study mode at a specific card index.
- Keep the review deck linear from selected card to chapter end.
- Add sentence/image rendering to the existing `Flashcard` component rather than creating a separate review system.

## Phase 1: Navigation Behavior
### Task 1: Support starting review from a selected card
**Description:** Update flashcard routing/state so a topic card row can launch study mode at a chosen card index instead of always starting from card 1.

**Acceptance criteria:**
- [ ] Tapping `Study from beginning` starts at card 1.
- [ ] Tapping card N starts review at card N.
- [ ] Review proceeds N -> N+1 -> end.
- [ ] Review does not wrap back to card 1.

**Verification:**
- [ ] Add or update a deterministic test for selected start index behavior.
- [ ] Manual check in browser using a later card in a chapter.
- [ ] Build succeeds: `npm run build`.

**Dependencies:** None

**Files likely touched:**
- `src/pages/CardListPage.jsx`
- `src/pages/FlashcardPage.jsx`
- `src/router.jsx`

**Estimated scope:** Medium

### Task 2: Simplify topic card dashboard rows
**Description:** Make the topic card dashboard show numbered English-only rows with subtle progress state.

**Acceptance criteria:**
- [ ] Each card row shows number and English only.
- [ ] Luxembourgish answer is not visible on the dashboard.
- [ ] Each row shows subtle progress state: new, learning, mastered.
- [ ] No sentence/image badges are shown.

**Verification:**
- [ ] Manual browser check confirms no answer spoilage.
- [ ] Component behavior works on mobile and desktop widths.

**Dependencies:** Task 1

**Files likely touched:**
- `src/pages/CardListPage.jsx`
- `src/stores/useProgressStore.js`

**Estimated scope:** Small

## Checkpoint: Navigation
- [ ] User can choose a topic, choose a card, and begin review from that card.
- [ ] Existing SRS rating still updates card progress.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.

## Phase 2: Card Memory Aids
### Task 3: Add short sentence support to flashcard data
**Description:** Define and support a sentence shape on vocabulary entries, then add a small initial set of reviewed sentences.

**Acceptance criteria:**
- [ ] Flashcard data can include Luxembourgish and English sentence fields.
- [ ] Cards without sentences still render cleanly.
- [ ] Initial cards with supplied sentences show them on the flipped card.

**Verification:**
- [ ] Add a data integrity test for sentence fields where present.
- [ ] Manual check a card with and without a sentence.

**Dependencies:** None

**Files likely touched:**
- `src/data/data.json`
- `src/components/Flashcard.jsx`
- `test/flashcards.test.mjs`

**Estimated scope:** Medium

### Task 4: Place sentence and image on flipped card
**Description:** Update the flipped card layout so the Luxembourgish word appears first, then short sentence, English sentence translation, approved image, audio, and SRS controls.

**Acceptance criteria:**
- [ ] Sentence appears directly below the Luxembourgish word.
- [ ] English sentence translation appears below the Luxembourgish sentence.
- [ ] Approved image appears below the sentence area.
- [ ] Cards without images do not show placeholders.
- [ ] Audio and SRS controls remain usable.

**Verification:**
- [ ] Manual browser check for cards with sentence + image.
- [ ] Manual browser check for cards with sentence only.
- [ ] Responsive check at mobile and desktop widths.
- [ ] Build succeeds: `npm run build`.

**Dependencies:** Task 3

**Files likely touched:**
- `src/components/Flashcard.jsx`
- `src/data/cardImages.json`

**Estimated scope:** Medium

## Checkpoint: Memory Aids
- [ ] Flipped card presents word, sentence, translation, optional approved image, audio, and ratings in the confirmed order.
- [ ] Cards without sentence/image degrade cleanly.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.

## Phase 3: Content Governance
### Task 5: Create sentence/image candidate workflow
**Description:** Add a lightweight documentation file for how new words, sentences, and approved images are added.

**Acceptance criteria:**
- [ ] Workflow states owner supplies new words and sentences.
- [ ] Workflow states images are proposed and approved before inclusion.
- [ ] Data shape for sentence and image entries is documented.

**Verification:**
- [ ] Documentation matches implemented data shape.

**Dependencies:** Tasks 3-4

**Files likely touched:**
- `docs/flashcard-content-workflow.md`

**Estimated scope:** Small

## Checkpoint: Complete
- [ ] All success criteria in `docs/flashcards-redesign-spec.md` are met.
- [ ] `npm test` passes.
- [ ] `npm run build` passes.
- [ ] Browser check verifies start-from-card flow and flipped card layout.

## Risks and Mitigations
| Risk | Impact | Mitigation |
| --- | --- | --- |
| Route changes break existing chapter study flow | Medium | Keep `Study from beginning` behavior as explicit acceptance criterion. |
| Sentence data shape conflicts with existing JSON | Medium | Add support that degrades cleanly when sentence fields are missing. |
| Images crowd the flipped card | Medium | Place images below sentence and render only approved cards. |
| Luxembourgish sentence quality is uncertain | High | Only add owner-supplied or reviewed sentences; mark uncertain content for review. |
| Lint is already failing in repo | Medium | Do not treat unrelated lint debt as part of this task; verify tests/build and note lint baseline separately. |

## Open Questions
- Which chapter should be used as the first implementation/test chapter?
- Should we add a `Resume from last studied` button after the start-from-card flow ships?

