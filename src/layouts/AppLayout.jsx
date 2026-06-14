import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { BottomTabBar } from '../components/navigation/BottomTabBar';
import { useAchievementChecker } from '../hooks/useAchievementChecker';
import { useRewardChecker } from '../hooks/useRewardChecker';
import { AchievementToast } from '../components/gamification/AchievementToast';

export function AppLayout() {
  // Global achievement watcher → toast. Catches Review-driven unlocks too.
  const [unlockedId, setUnlockedId] = useState(null);
  useAchievementChecker((id) => setUnlockedId(id));
  // Global reward-moment watcher → sound + confetti. Fires daily-goal and
  // streak-milestone celebrations wherever they're crossed (e.g. mid-Review),
  // not only on the lesson-complete screen.
  useRewardChecker();

  return (
    <div className="min-h-screen bg-background text-content safe-area-top">
      <div className="pb-20">
        <Outlet />
      </div>
      <BottomTabBar />
      <AchievementToast achievementId={unlockedId} onDone={() => setUnlockedId(null)} />
    </div>
  );
}
