# Flashcard Content Correctness Review

## Scope

This reviews the current app vocabulary plus the Chapter 2-8 sentence candidate files. It does not modify app data.

I cannot honestly certify this as a native-speaker review. Treat this as a Luxembourgish content QA pass: grammar, naturalness, English meaning, and obvious source-data risks.

## Verdict

Do not approve all cards as-is.

The base vocabulary is broadly usable, but many generated sentence candidates are not ready to teach. The main problems are:

- template sentences that are grammatical English placeholders but bad Luxembourgish examples
- phrase-only candidates where you asked for a proper sentence
- source English labels that are rough or misleading
- a few likely Luxembourgish spelling/word-choice issues

## Rewrite Status

The flagged sentence-candidate rows have now been rewritten in the Chapter 2-8 approval files and in `docs/flashcard-simple-template-sentence-review.md`.

This review still applies to the source vocabulary issues in `src/data/data.json`; those have not been changed yet.

## Mostly Safe Groups

These groups are broadly safe after minor English copy edits:

- Chapter 2 country sentences, IDs 58-67
- Chapter 2 family sentences, IDs 68-88, with normal review of gendered forms
- Chapter 2 language sentences, IDs 89-115, except placeholder/phrase rows noted below
- Chapter 3 day-of-week sentences, IDs 167-174
- Chapter 4 month/birthday sentences, IDs 197-208
- Chapter 4 single-word examples, IDs 224-234, after the last rewrite
- Chapter 6 frequency examples, IDs 368-376, with English copy edits
- Chapter 7 frequency examples, IDs 383-392, with English copy edits

## Must Fix Before Approval

| Area | IDs | Issue | Recommendation |
| --- | ---: | --- | --- |
| Chapter 2 placeholders | 117 | `Ech kommen aus Tom.` is not a real use of the ellipsis card. | Use a real country: `Ech kommen aus England.` or keep the phrase card only if it already exists elsewhere. |
| Chapter 2 phrase-only rows | 121-127 | These are valid phrases, but not real memory sentences. | Accept if phrase cards are allowed; otherwise put each phrase into a short dialogue line. |
| Chapter 3 numbers | 150-151 | Source/candidate spelling risk: `eent-an-zwanzeg` is likely not the normal spelling; `dräisseg` vs `drësseg` is inconsistent. | Verify and standardize before teaching. I would use `eenanzwanzeg` and `drësseg`, pending final source check. |
| Chapter 3 shopping nouns | 154-164 | `Ech hunn de Verkeefer`, `Ech hunn d'Keess`, etc. are unnatural or wrong for the meaning. | Rewrite with shopping context: `Ech bezuelen un der Keess.`, `De Verkeefer ass frëndlech.`, etc. |
| Chapter 3 adjectives | 165-166 | `Ech hunn bëlleg/deier` is wrong. | Use `Dat ass bëlleg.` and `Dat ass deier.` |
| Chapter 3 single words/infinitives | 175-179, 187-191 | Rows like `haut.`, `goen.`, `akafen.` are not proper sentences. | Replace with short full sentences. |
| Chapter 3 placeholders | 182-183 | `Dat kascht Tom.` and `Ech hätt gär Tom.` are not good examples. | Use concrete nouns/prices: `Dat kascht drësseg Cent.`, `Ech hätt gär eng Tut.` |
| Chapter 4 time nouns/adverbs | 209-223 | `Ech léieren de Moien`, `Ech léieren moies`, etc. are unnatural for these meanings. | Rewrite as real time sentences: `De Moien ass roueg.`, `Moies drénken ech Kaffi.` |
| Chapter 4 time phrase cards | 243-246, 249-254 | `Auer.`, `Hallef.`, `Mëtternuecht.` are not proper sentences. | Use clock examples: `Et ass zwou Auer.`, `Et ass halwer dräi.`, etc. |
| Chapter 4 placeholder | 242 | `Et ass Tom.` is not useful for `It is ...`. | Use `Et ass spéit.` or `Et ass Mëtteg.` |
| Chapter 4 ordinals | 258-261 | `Dat ass den éischten` is incomplete/unnatural without a noun/date. | Use date examples: `Haut ass den éischten Abrëll.` |
| Chapter 4 pronouns after `fir` | 263-269 | `fir mir`, `fir dir`, `fir him`, `fir hinnen` teach the wrong case for "for me/you/him/them". | Use accusative forms: `fir mech`, `fir dech`, `fir hien`, `fir hatt`, `fir ons/eis`, `fir iech`, `fir si`. |
| Chapter 5 phone terms | 270-271 | Phrase-only, not proper sentence. | Use `Meng Handysnummer ass kuerz.` or better a reusable number example. |
| Chapter 5 weather | 280-282 | `schneiegy` and `andecht waarm` look wrong; `Haut ass et d'Donnerwieder` is unnatural. | Use `Et schneit.`, `Haut ass et ganz waarm.`, `Et gëtt en Donnerwieder.` |
| Chapter 5 seasons | 284-287 | `Haut ass et de Summer` etc. is unnatural with the article. | Use `Elo ass Summer.` / `Elo ass Wanter.` |
| Chapter 5 profession sentences | 296-320 | Luxembourgish is mostly OK, but punctuation has `Apdikter .`; English translations are uneven. | Clean punctuation and English. Consider whether male-only profession examples are acceptable. |
| Chapter 5 workplace phrases | 327-336 | `an enger Bank.` and similar are fragments, not full sentences. | Use `Ech schaffen an enger Bank.` etc. |
| Chapter 5 placeholders | 274, 323, 326 | `Meng Nummer ass Tom.`, `Ech si(nn) Tom.`, `Ech schaffen Tom.` are placeholders. | Replace with realistic examples. |
| Chapter 6 transport nouns | 351-353 | `Ech gesinn zu Fouss` is wrong; `Ech gesinn d'Aarbecht` is awkward. | Use `Ech ginn zu Fouss.`, `Ech ginn op d'Schaff.`, `Ech ginn an d'Schoul.` |
| Chapter 6 verbs | 357-364, 367 | Bare infinitive templates after `Ech` are wrong: `Ech opstoen`, `Ech sech duschen`, etc. | Conjugate: `Ech stinn op.`, `Ech dusche mech.`, `Ech doen mech un.`, `Ech ginn akafen.`, `Ech raumen op.` |
| Chapter 6 English typo | 371 | `rarily` should be `rarely`. | Fix source English. |
| Chapter 7 places/sports | 393-397 | `Ech ginn an all Dag/de Weekend/de Fussball` is wrong. | Use frequency or sports verbs: `Ech spillen all Dag.`, `Um Weekend spillen ech Fussball.`, `Ech spillen Tennis.` |
| Chapter 7 cycling | 411 | `Ech Vëlo fueren gären` has wrong word order. | Use `Ech fuere gäre Vëlo.` / `Ech fueren net gäre Vëlo.` |
| Chapter 7 capitalization/spelling | 424-425 | `liers`/`liere` and lowercase `lëtzebuergesch` should be checked. | Use `léiers`/`léieren` forms consistently and capitalize `Lëtzebuergesch`. |
| Chapter 8 food nouns | 426-453 | Most sentences force dictionary article/slash forms into `Ech hätt gär ...`, which is unnatural. | Rewrite with natural quantities: `eng Zopp`, `eng Zalot`, `e Stéck Kuch`, `e Glas Waasser`, `e Pak Mëllech`, etc. |
| Chapter 8 source article | 453 | `d'Kilo` looks wrong for `the kilo`. | Verify; likely `de Kilo`. |
| Chapter 8 dish rows | 470-473 | Mostly usable, but `Ech iesse Eisekuchen / Eisekuch` should not include slash forms in a sentence. | Pick one form per sentence. |

## Source Data Issues To Clean Separately

These are not just sentence-candidate issues; they are source card issues in `src/data/data.json`.

| ID | Current | Concern |
| ---: | --- | --- |
| 20 | `I'm fine` / `et geet` | More accurately "I'm okay" / "it's going"; not strongly positive. |
| 50 | `yes please` / `Jo, merci` | Usually closer to "yes, thank you" depending on context. |
| 57 | `Wat léiere(n) mir haut?` | Optional spelling in a learner card is confusing. Pick one form. |
| 117 | `Ech kommen aus ...` | Good phrase, but sentence candidates should not replace `...` with `Tom`. |
| 123 | English: `It's pleasure to get to know you` | Should be "Pleased/Nice to meet you." |
| 135 | English word order | Should be "Can you speak more slowly, please?" |
| 150 | `eent-an-zwanzeg` | Likely should be standardized as `eenanzwanzeg`. |
| 151 | `dräisseg` | Likely should be `drësseg`; candidate already uses `drësseg`. |
| 280 | `schneiegy` | Looks wrong; use a safer sentence like `Et schneit.` |
| 282 | `andecht waarm` | Looks wrong; use `ganz waarm` or another verified phrase. |
| 371 | `rarily` | Typo: `rarely`. |
| 424-425 | `liers`, `liere lëtzebuergesch` | Check verb spelling and capitalize `Lëtzebuergesch`. |
| 453 | `d'Kilo` | Likely wrong article; verify before teaching. |

## Recommendation

Do not apply Chapter 2-8 sentences to app data yet.

Next safe step: rewrite the flagged rows in the candidate Markdown files first, then approve chapter by chapter. Chapter 2 can probably be fixed quickly. Chapters 3, 4, 6, 7, and 8 need targeted rewriting. Chapter 5 needs both weather cleanup and placeholder removal.
