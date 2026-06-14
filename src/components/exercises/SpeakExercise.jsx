import { useState } from 'react';
import { motion } from 'framer-motion';
import { Volume2, Loader2, CheckCircle2, Ear, WifiOff } from 'lucide-react';
import { VoiceRecorder } from '../VoiceRecorder';
import { checkAnswer } from '../../utils/fuzzyMatch';
import { playPhraseAudio } from '../../utils/audioUtils';
import { ai } from '../../utils/aiApi';

/**
 * Speaking / pronunciation exercise — the exam's graded A2 skill.
 * Records the learner, transcribes via the local ASR, and gives formative
 * feedback. Speaking is NEVER punitive (ASR is imperfect): it always lets the
 * learner advance without losing a heart, and is skippable if the engine is off.
 */
export function SpeakExercise({ exercise, onAnswer }) {
  const [phase, setPhase] = useState('idle'); // idle | scoring | result | error
  const [heard, setHeard] = useState('');
  const [pass, setPass] = useState(false);

  const advance = (heardText) =>
    // Always non-punitive: report correct so a heart is never lost on speech.
    setTimeout(() => onAnswer(true, heardText || '(spoken)', exercise.prompt), 1200);

  const handleRecording = async (blob) => {
    setPhase('scoring');
    try {
      const text = await ai.asr(blob);
      setHeard(text || '');
      const { isCorrect, isClose } = checkAnswer(text || '', exercise.prompt);
      setPass(!!(isCorrect || isClose));
      setPhase('result');
      advance(text);
    } catch {
      setPhase('error');
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2 flex items-center gap-1.5">
        <Ear size={15} /> {exercise.promptLabel || 'Say it in Luxembourgish'}
      </p>

      {/* Target phrase + listen-first */}
      <div className="flex items-center gap-3 mb-1">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white" lang="lb">
          {exercise.prompt}
        </h2>
        <button
          onClick={() => playPhraseAudio(exercise.prompt)}
          className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors shrink-0"
          aria-label="Listen first"
        >
          <Volume2 size={18} />
        </button>
      </div>
      {exercise.english && (
        <p className="text-sm text-gray-400 dark:text-gray-500 mb-8">{exercise.english}</p>
      )}

      {/* Recorder / state */}
      <div className="flex-1 flex flex-col items-center justify-center gap-4">
        {(phase === 'idle' || phase === 'result') && (
          <VoiceRecorder onRecordingComplete={handleRecording} />
        )}

        {phase === 'scoring' && (
          <div className="flex items-center gap-2 text-gray-500 dark:text-gray-400">
            <Loader2 size={18} className="animate-spin" /> Checking your pronunciation…
          </div>
        )}

        {phase === 'result' && (
          <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
            className={`text-center px-4 py-3 rounded-2xl border ${
              pass
                ? 'bg-green-50 dark:bg-green-900/20 border-green-300 dark:border-green-700'
                : 'bg-amber-50 dark:bg-amber-900/20 border-amber-300 dark:border-amber-700'
            }`}>
            <p className={`font-semibold flex items-center justify-center gap-1.5 ${
              pass ? 'text-green-700 dark:text-green-300' : 'text-amber-700 dark:text-amber-300'}`}>
              {pass ? <><CheckCircle2 size={18} /> Well said!</> : <>Close — keep practising</>}
            </p>
            {heard && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                Heard: <span lang="lb">“{heard}”</span>
              </p>
            )}
          </motion.div>
        )}

        {phase === 'error' && (
          <div className="text-center">
            <div className="flex items-center justify-center gap-2 text-gray-500 dark:text-gray-400 mb-3">
              <WifiOff size={18} /> Speech engine unavailable
            </div>
            <p className="text-xs text-gray-400 mb-4 max-w-xs">
              Speaking needs the local tutor engine running (./run.sh). You can continue for now.
            </p>
            <button onClick={() => onAnswer(true, '(skipped)', exercise.prompt)}
              className="px-6 py-3 rounded-xl bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-medium">
              Continue
            </button>
          </div>
        )}

        {phase === 'idle' && (
          <button onClick={() => onAnswer(true, '(skipped)', exercise.prompt)}
            className="text-xs text-gray-400 hover:text-gray-500 mt-2">
            Can't speak right now? Skip
          </button>
        )}
      </div>
    </div>
  );
}
