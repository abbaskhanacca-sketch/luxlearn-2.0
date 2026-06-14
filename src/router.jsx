import { lazy, Suspense } from 'react';
import { createBrowserRouter, Navigate, useRouteError } from 'react-router-dom';
import { AppLayout } from './layouts/AppLayout';
import { LessonLayout } from './layouts/LessonLayout';
import { useAppStore } from './stores/useAppStore';

// Lazy load pages for code splitting
const HomePage = lazy(() => import('./pages/HomePage').then((m) => ({ default: m.HomePage })));
const FlashcardPage = lazy(() => import('./pages/FlashcardPage').then((m) => ({ default: m.FlashcardPage })));
const CardListPage = lazy(() => import('./pages/CardListPage').then((m) => ({ default: m.CardListPage })));
const LessonPage = lazy(() => import('./pages/LessonPage').then((m) => ({ default: m.LessonPage })));
const LessonCompletePage = lazy(() => import('./pages/LessonCompletePage').then((m) => ({ default: m.LessonCompletePage })));
const ReviewPage = lazy(() => import('./pages/ReviewPage').then((m) => ({ default: m.ReviewPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const TutorPage = lazy(() => import('./pages/TutorPage').then((m) => ({ default: m.TutorPage })));
const ExamPage = lazy(() => import('./pages/ExamPage').then((m) => ({ default: m.ExamPage })));
const GrammarPage = lazy(() => import('./pages/GrammarPage').then((m) => ({ default: m.GrammarPage })));
const WeakSpotsPage = lazy(() => import('./pages/WeakSpotsPage').then((m) => ({ default: m.WeakSpotsPage })));
const FixMistakesPage = lazy(() => import('./pages/FixMistakesPage').then((m) => ({ default: m.FixMistakesPage })));
const SingingPage = lazy(() => import('./pages/SingingPage').then((m) => ({ default: m.SingingPage })));

function PageLoader() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
    </div>
  );
}

function SuspenseWrapper({ children }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

function OnboardingGuard({ children }) {
  const hasCompletedOnboarding = useAppStore((s) => s.hasCompletedOnboarding);
  if (!hasCompletedOnboarding) {
    return <Navigate to="/onboarding" replace />;
  }
  return children;
}

function RouteError() {
  const error = useRouteError();
  if (typeof console !== 'undefined') console.error('Route error:', error);
  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-8 text-center bg-background">
      <div className="text-5xl mb-4">😕</div>
      <h1 className="text-xl font-bold text-content mb-2">Something went wrong</h1>
      <p className="text-sm text-content-subtle mb-6 max-w-sm">
        The app hit an unexpected error. Your progress is saved — try reloading.
      </p>
      <div className="flex gap-3">
        <button
          onClick={() => window.location.assign('/')}
          className="px-5 py-3 rounded-btn bg-primary text-on-primary font-semibold active:scale-[0.98]"
        >
          Go home
        </button>
        <button
          onClick={() => window.location.reload()}
          className="px-5 py-3 rounded-btn bg-surface-sunken text-content-muted font-semibold active:scale-[0.98]"
        >
          Reload
        </button>
      </div>
    </div>
  );
}

export const router = createBrowserRouter([
  {
    path: '/onboarding',
    element: (
      <SuspenseWrapper>
        <OnboardingPage />
      </SuspenseWrapper>
    ),
  },
  {
    // Lesson routes (no bottom tab bar)
    element: <LessonLayout />,
    errorElement: <RouteError />,
    children: [
      {
        path: '/lesson/:skillId/:lessonIndex',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <LessonPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/lesson-complete',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <LessonCompletePage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
    ],
  },
  {
    // Main app routes (with bottom tab bar)
    element: (
      <OnboardingGuard>
        <AppLayout />
      </OnboardingGuard>
    ),
    errorElement: <RouteError />,
    children: [
      {
        index: true,
        element: (
          <SuspenseWrapper>
            <HomePage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/review',
        element: (
          <SuspenseWrapper>
            <ReviewPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/flashcards',
        element: (
          <SuspenseWrapper>
            <FlashcardPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/flashcards/:chapter',
        element: (
          <SuspenseWrapper>
            <CardListPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/flashcards/:chapter/study',
        element: (
          <SuspenseWrapper>
            <FlashcardPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/tutor',
        element: (
          <SuspenseWrapper>
            <TutorPage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/exam',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <ExamPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/tips/:skillId',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <GrammarPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/weak-spots',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <WeakSpotsPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/fix-mistakes',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <FixMistakesPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/sing',
        element: (
          <SuspenseWrapper>
            <OnboardingGuard>
              <SingingPage />
            </OnboardingGuard>
          </SuspenseWrapper>
        ),
      },
      {
        path: '/profile',
        element: (
          <SuspenseWrapper>
            <ProfilePage />
          </SuspenseWrapper>
        ),
      },
      {
        path: '/settings',
        element: (
          <SuspenseWrapper>
            <SettingsPage />
          </SuspenseWrapper>
        ),
      },
    ],
  },
  // Catch-all: unknown/stale routes go home instead of white-screening.
  { path: '*', element: <Navigate to="/" replace /> },
]);
