import { Outlet } from 'react-router-dom';

export function LessonLayout() {
  return (
    <div className="min-h-screen bg-background text-content safe-area-top safe-area-bottom">
      <Outlet />
    </div>
  );
}
