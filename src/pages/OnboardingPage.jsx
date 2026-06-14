import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, Target, Sparkles, Check } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { Button } from '../components/ui';
import { DAILY_GOALS } from '../data/dailyGoals';
import curriculum from '../data/curriculum.json';

const steps = [
  {
    id: 'welcome',
    render: ({ onNext }) => (
      <div className="flex flex-col items-center justify-center min-h-screen px-8 text-center">
        <motion.div
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ type: 'spring', duration: 0.8 }}
          className="w-24 h-24 rounded-2xl bg-primary flex items-center justify-center mb-8 shadow-pop"
        >
          <BookOpen size={40} className="text-on-primary" />
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-headline font-extrabold text-content mb-3"
        >
          Welcome to LuxLearn
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-content-muted mb-12 max-w-sm"
        >
          Build the Luxembourgish to pass the <b>Sproochentest</b> — interactive
          lessons, spaced repetition, and an AI tutor you can actually talk to.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="w-full max-w-xs"
        >
          <Button variant="primary" size="lg" fullWidth onClick={onNext}>
            Get Started
          </Button>
        </motion.div>
      </div>
    ),
  },
  {
    id: 'goal',
    render: ({ onNext, selectedGoal, setSelectedGoal }) => (
      <div className="flex flex-col items-center justify-center min-h-screen px-8 text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', duration: 0.5 }}
          className="w-16 h-16 rounded-2xl bg-success-soft flex items-center justify-center mb-6"
        >
          <Target size={32} className="text-success" />
        </motion.div>
        <h1 className="text-title font-extrabold text-content mb-2">
          Set Your Daily Goal
        </h1>
        <p className="text-content-muted mb-8">
          How much would you like to practice?
        </p>
        <div className="w-full max-w-sm space-y-3 mb-10">
          {DAILY_GOALS.map((goal, i) => (
            <motion.button
              key={goal.value}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.1 * i }}
              onClick={() => setSelectedGoal(goal.value)}
              className={`w-full min-h-[44px] flex items-center gap-4 p-4 rounded-lg border-2 transition-all duration-200 text-left ${
                selectedGoal === goal.value
                  ? 'border-primary bg-success-soft shadow-card'
                  : 'border-border hover:border-border-strong'
              }`}
            >
              <span className="text-2xl">{goal.emoji}</span>
              <div className="flex-1">
                <span className="font-bold text-content">
                  {goal.label}
                </span>
                <span className="block text-footnote text-content-muted">
                  {goal.minutes} &middot; {goal.value} XP
                </span>
              </div>
              {selectedGoal === goal.value && (
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  className="w-6 h-6 rounded-full bg-primary flex items-center justify-center shrink-0"
                >
                  <Check size={14} className="text-on-primary" strokeWidth={3} />
                </motion.div>
              )}
            </motion.button>
          ))}
        </div>
        <div className="w-full max-w-xs">
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={onNext}
            disabled={!selectedGoal}
          >
            Continue
          </Button>
        </div>
      </div>
    ),
  },
  {
    id: 'ready',
    render: ({ onFinish }) => (
      <div className="flex flex-col items-center justify-center min-h-screen px-8 text-center">
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', duration: 0.6 }}
          className="text-display mb-8"
        >
          🎉
        </motion.div>
        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="text-headline font-extrabold text-content mb-3"
        >
          You're All Set!
        </motion.h1>
        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="text-content-muted mb-12 max-w-sm"
        >
          Let's jump into your first lesson. Tip: the ✨ Tutor tab lets you
          practise <b>speaking</b> for the oral exam whenever you're ready.
        </motion.p>
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          className="w-full max-w-xs"
        >
          <Button
            variant="primary"
            size="lg"
            fullWidth
            onClick={onFinish}
            leftIcon={<Sparkles size={20} />}
          >
            Start Learning
          </Button>
        </motion.div>
      </div>
    ),
  },
];

export function OnboardingPage() {
  const navigate = useNavigate();
  const { completeOnboarding, setDailyGoal } = useAppStore();
  const [stepIndex, setStepIndex] = useState(0);
  const [selectedGoal, setSelectedGoal] = useState(20);

  const handleNext = () => {
    if (stepIndex < steps.length - 1) {
      setStepIndex(stepIndex + 1);
    }
  };

  const handleFinish = () => {
    setDailyGoal(selectedGoal);
    completeOnboarding();
    // Drop straight into the first lesson instead of a cold home screen.
    const firstSkill = curriculum.skills?.[0];
    navigate(firstSkill ? `/lesson/${firstSkill.id}/0` : '/', { replace: true });
  };

  const currentStep = steps[stepIndex];

  return (
    <div className="min-h-screen bg-background">
      {/* Progress dots */}
      <div className="fixed top-6 left-0 right-0 z-10 flex justify-center gap-2">
        {steps.map((_, i) => (
          <div
            key={i}
            className={`h-1.5 rounded-pill transition-all duration-300 ${
              i === stepIndex
                ? 'w-8 bg-primary'
                : i < stepIndex
                ? 'w-1.5 bg-primary-300'
                : 'w-1.5 bg-surface-sunken'
            }`}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={currentStep.id}
          initial={{ opacity: 0, x: 50 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -50 }}
          transition={{ duration: 0.3 }}
        >
          {currentStep.render({
            onNext: handleNext,
            onFinish: handleFinish,
            selectedGoal,
            setSelectedGoal,
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
