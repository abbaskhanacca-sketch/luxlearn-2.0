/**
 * Generates exercises dynamically from vocabulary data.
 * Takes a list of vocabIds and the full vocabulary array,
 * and produces a mix of exercise types.
 */

function shuffle(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// A fill-in template ("Ech heeschen ...") can't be graded as a typed/spoken answer.
function isTemplate(item) {
  const has = (s) => /\.\.\.|…/.test(s || '');
  return has(item.luxembourgish) || has(item.english);
}

function getDistractors(correctItem, allVocab, count = 3) {
  const norm = (s) => (s || '').trim().toLowerCase();
  // Exclude the answer itself AND any same-meaning entry (synonyms would be
  // valid alternate answers, making the question ambiguous).
  const usable = allVocab.filter(
    (v) =>
      v.id !== correctItem.id &&
      norm(v.english) !== norm(correctItem.english) &&
      norm(v.luxembourgish) !== norm(correctItem.luxembourgish)
  );
  const sameChapter = usable.filter((v) => v.chapter === correctItem.chapter);
  const otherChapter = usable.filter((v) => v.chapter !== correctItem.chapter);
  const pool = shuffle([...sameChapter, ...otherChapter]);
  return pool.slice(0, count);
}

function createMultipleChoice(vocabItem, allVocab, direction) {
  const distractors = getDistractors(vocabItem, allVocab, 3);

  const isEnToLb = direction === 'en_to_lb';
  const prompt = isEnToLb ? vocabItem.english : vocabItem.luxembourgish;
  const correctAnswer = isEnToLb ? vocabItem.luxembourgish : vocabItem.english;

  const options = shuffle([
    { text: correctAnswer, isCorrect: true },
    ...distractors.map((d) => ({
      text: isEnToLb ? d.luxembourgish : d.english,
      isCorrect: false,
    })),
  ]);

  return {
    type: 'multiple_choice',
    vocabId: vocabItem.id,
    direction,
    prompt,
    correctAnswer,
    options,
    promptLabel: isEnToLb ? 'Translate to Luxembourgish' : 'Translate to English',
  };
}

function createTypeTranslation(vocabItem, direction) {
  const isEnToLb = direction === 'en_to_lb';
  return {
    type: 'type_translation',
    vocabId: vocabItem.id,
    direction,
    prompt: isEnToLb ? vocabItem.english : vocabItem.luxembourgish,
    correctAnswer: isEnToLb ? vocabItem.luxembourgish : vocabItem.english,
    promptLabel: isEnToLb
      ? 'Type in Luxembourgish'
      : 'Type in English',
  };
}

function createListeningExercise(vocabItem, allVocab) {
  const distractors = getDistractors(vocabItem, allVocab, 3);

  const options = shuffle([
    { text: vocabItem.luxembourgish, isCorrect: true },
    ...distractors.map((d) => ({
      text: d.luxembourgish,
      isCorrect: false,
    })),
  ]);

  return {
    type: 'listening',
    vocabId: vocabItem.id,
    phrase: vocabItem.luxembourgish,
    correctAnswer: vocabItem.luxembourgish,
    englishHint: vocabItem.english,
    options,
    promptLabel: 'What do you hear?',
  };
}

function createMatchingPairs(vocabItems) {
  const pairs = vocabItems.slice(0, 4).map((v) => ({
    id: v.id,
    left: v.luxembourgish,
    right: v.english,
  }));

  return {
    type: 'matching_pairs',
    // No single vocabId — MatchingPairs records SRS for ALL matched words itself.
    pairs: shuffle(pairs),
    leftItems: shuffle(pairs.map((p) => ({ id: p.id, text: p.left }))),
    rightItems: shuffle(pairs.map((p) => ({ id: p.id, text: p.right }))),
    promptLabel: 'Match the pairs',
  };
}

function createFillInBlank(vocabItem, allVocab) {
  const distractors = getDistractors(vocabItem, allVocab, 2);
  const word = vocabItem.luxembourgish;

  // Simple template: "___" means {word} = {english}
  const sentence = `___ = ${vocabItem.english}`;

  const options = shuffle([
    { text: word, isCorrect: true },
    ...distractors.map((d) => ({ text: d.luxembourgish, isCorrect: false })),
  ]);

  return {
    type: 'fill_blank',
    vocabId: vocabItem.id,
    sentence,
    correctAnswer: word,
    options,
    promptLabel: 'Fill in the blank',
  };
}

function createSentenceBuilder(vocabItem) {
  // Skip single words, fill-in templates, and slash-alternatives (unbuildable).
  if (isTemplate(vocabItem) || vocabItem.luxembourgish.includes('/')) return null;
  const words = vocabItem.luxembourgish.split(/\s+/);
  if (words.length < 2) return null; // Can't do sentence builder with single words

  return {
    type: 'sentence_builder',
    vocabId: vocabItem.id,
    correctSentence: vocabItem.luxembourgish,
    scrambledWords: shuffle(words),
    englishHint: vocabItem.english,
    promptLabel: 'Arrange the words',
  };
}

function createSpeakExercise(vocabItem) {
  return {
    type: 'speak',
    vocabId: vocabItem.id,
    prompt: vocabItem.luxembourgish,
    english: vocabItem.english,
    promptLabel: 'Say it in Luxembourgish',
  };
}

/**
 * Generate a set of exercises from vocab IDs.
 *
 * @param {number[]} vocabIds - IDs of vocabulary items for this lesson
 * @param {object[]} allVocab - Full vocabulary array from data.json
 * @param {object} options - Optional config
 * @param {number} options.maxExercises - Max exercises to generate (default: 15)
 * @param {boolean} options.reviewMode - If true, simpler mix focused on recall
 */
export function generateExercisesFromVocab(vocabIds, allVocab, options = {}) {
  const { maxExercises = 15, reviewMode: _reviewMode = false } = options;

  const vocabItems = vocabIds
    .map((id) => allVocab.find((v) => v.id === id))
    .filter(Boolean);

  if (vocabItems.length === 0) return [];

  const exercises = [];

  // Round 1: Multiple choice for each word (recognition)
  for (const item of vocabItems) {
    if (exercises.length >= maxExercises) break;
    exercises.push(
      createMultipleChoice(item, allVocab, Math.random() > 0.5 ? 'en_to_lb' : 'lb_to_en')
    );
  }

  // Round 2: Mix of exercise types
  const shuffledItems = shuffle(vocabItems);

  for (const item of shuffledItems) {
    if (exercises.length >= maxExercises) break;

    const rand = Math.random();
    if (rand < 0.25) {
      exercises.push(isTemplate(item)
        ? createMultipleChoice(item, allVocab, Math.random() > 0.5 ? 'en_to_lb' : 'lb_to_en')
        : createTypeTranslation(item, Math.random() > 0.5 ? 'en_to_lb' : 'lb_to_en'));
    } else if (rand < 0.45) {
      exercises.push(createListeningExercise(item, allVocab));
    } else if (rand < 0.6) {
      exercises.push(createFillInBlank(item, allVocab));
    } else if (rand < 0.8) {
      exercises.push(isTemplate(item)
        ? createMultipleChoice(item, allVocab, 'lb_to_en')
        : createSpeakExercise(item));
    } else {
      // Try sentence builder for multi-word phrases
      const sb = createSentenceBuilder(item);
      if (sb) {
        exercises.push(sb);
      } else {
        exercises.push(
          createMultipleChoice(item, allVocab, 'lb_to_en')
        );
      }
    }
  }

  // Round 3: If we still have room, add matching pairs
  if (exercises.length < maxExercises && vocabItems.length >= 4) {
    const groups = [];
    for (let i = 0; i < vocabItems.length; i += 4) {
      if (vocabItems.slice(i, i + 4).length === 4) {
        groups.push(vocabItems.slice(i, i + 4));
      }
    }
    for (const group of groups) {
      if (exercises.length >= maxExercises) break;
      exercises.push(createMatchingPairs(group));
    }
  }

  // Shuffle final exercises and trim to max
  const final = shuffle(exercises).slice(0, maxExercises);

  // Guarantee at least one SPEAKING exercise — speaking is the exam's graded A2
  // skill, and a learner must never reach lesson-complete without practising it.
  if (final.length > 0 && !final.some((e) => e.type === 'speak')) {
    const phrase =
      vocabItems.find((v) => /\s/.test(v.luxembourgish) && !isTemplate(v)) ||
      vocabItems.find((v) => !isTemplate(v)) ||
      vocabItems[0];
    final[final.length - 1] = createSpeakExercise(phrase);
  }
  return final;
}

// ---------------------------------------------------------------------------
// Non-vocab lesson generators
//
// Grammar + exam-topic lessons produce a *fixed, ordered* sequence (no shuffle,
// no random mix) so the teaching narrative reads top-to-bottom. None of these
// exercises carry a `vocabId`: the SRS/heart path in LessonPage already guards
// on `exercise?.vocabId`, and the non-graded cards always call onAnswer(true),
// so they can never cost a heart or touch card progress.
// ---------------------------------------------------------------------------

/**
 * Build a grammar-module lesson.
 *
 * Emits, in order:
 *   1. one {type:"concept"} card per `sections[]` entry (read + Continue), and
 *   2. each `practice[]` item as a standard {type:"multiple_choice"} object
 *      (reusing the existing MultipleChoice renderer — NO new grammar MC).
 *
 * Grammar MC objects deliberately carry NO `vocabId` and NO `direction`
 * (so MultipleChoice won't auto-play audio for a non-vocab string). The
 * content's `options:[{text, correct}]` shape is mapped to the renderer's
 * expected `options:[{text, isCorrect}]`, and `correctAnswer` is derived.
 *
 * @param {string} grammarId  e.g. "n-rule" | "adjective-agreement"
 * @param {object} grammarData  the full grammar.json object (keyed by grammarId)
 * @returns {object[]} ordered exercise objects (empty array if module missing)
 */
export function generateGrammarLesson(grammarId, grammarData) {
  const mod = grammarData?.[grammarId];
  if (!mod) return [];

  const exercises = [];

  // 1. Concept cards — one per teaching section.
  for (const section of mod.sections || []) {
    exercises.push({
      type: 'concept',
      title: section.heading || mod.title || mod.title_lb || '',
      body: section.body || '',
      examples: Array.isArray(section.examples) ? section.examples : [],
      status: mod.status, // e.g. "needs_review" -> pending-review badge
    });
  }

  // 2. Practice — standard multiple_choice objects (no vocabId).
  for (const item of mod.practice || []) {
    const options = (item.options || []).map((o) => ({
      text: o.text,
      isCorrect: !!o.correct,
    }));
    const correct = options.find((o) => o.isCorrect);
    exercises.push({
      type: 'multiple_choice',
      // No vocabId, no direction (avoids MultipleChoice's en_to_lb audio play).
      prompt: item.prompt,
      promptLabel: 'Choose the correct answer',
      options,
      correctAnswer: correct?.text ?? '',
      explanation: item.explanation,
    });
  }

  return exercises;
}

/**
 * Build an exam-topic (theme) lesson.
 *
 * Emits, in order:
 *   1. one {type:"concept"} intro card listing the topic's `key_phrases`,
 *   2. one {type:"exam_prompt"} per `questions[]` entry (question + scaffold +
 *      non-punitive "say it aloud"), and
 *   3. a final {type:"exam_handoff"} card that links to the live /exam.
 *
 * Every object is non-graded (always onAnswer(true)) and carries no `vocabId`.
 *
 * @param {string} topicId  a theme id (see app/data/themes.json)
 * @param {object} examTopicsData  the full examTopics.json object (keyed by topicId)
 * @returns {object[]} ordered exercise objects (empty array if topic missing)
 */
export function generateExamTopicLesson(topicId, examTopicsData) {
  // Support both the flat shape ({ "<topicId>": {...} }) and the nested shape
  // the content file actually ships ({ _meta, topics: { "<topicId>": {...} } }).
  const topic =
    examTopicsData?.topics?.[topicId] ?? examTopicsData?.[topicId];
  if (!topic) return [];

  const title = topic.title_en || topic.title_lb || topicId;
  const exercises = [];

  // 1. Intro concept card — frame the topic + surface its key phrases as examples.
  const keyPhrases = Array.isArray(topic.key_phrases) ? topic.key_phrases : [];
  exercises.push({
    type: 'concept',
    title: topic.title_lb || title,
    body:
      topic.note ||
      `Useful phrases and questions for talking about ${title} in the oral exam.`,
    examples: keyPhrases.map((p) => ({ lb: p.lb, en: p.en })),
    status: topic.needs_review ? 'needs_review' : undefined,
  });

  // 2. One exam prompt per question, carrying its model-answer scaffold.
  for (const q of topic.questions || []) {
    exercises.push({
      type: 'exam_prompt',
      question: { lb: q.lb, en: q.en },
      follow_ups: Array.isArray(q.follow_ups) ? q.follow_ups : [],
      // The model answer's scaffold gives the learner a structure to speak from.
      scaffold: Array.isArray(topic.model_answer?.scaffold)
        ? topic.model_answer.scaffold
        : [],
    });
  }

  // 3. Hand-off card -> practise this topic live in the exam simulator.
  exercises.push({
    type: 'exam_handoff',
    topicId,
    topicTitle: topic.title_lb || title,
  });

  return exercises;
}
