import { NavLink } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Home, Dumbbell, Layers, Sparkles, User } from 'lucide-react';

const tabs = [
  { to: '/', icon: Home, label: 'Home' },
  { to: '/review', icon: Dumbbell, label: 'Review' },
  { to: '/flashcards', icon: Layers, label: 'Flashcards' },
  { to: '/tutor', icon: Sparkles, label: 'Tutor' },
  { to: '/profile', icon: User, label: 'Profile' },
];

export function BottomTabBar() {
  return (
    <nav className="fixed bottom-0 left-0 right-0 z-50 frosted border-t border-border safe-area-bottom">
      <div className="max-w-2xl mx-auto flex items-stretch justify-around min-h-tab px-1">
        {tabs.map(({ to, icon: Icon, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className="relative flex-1 flex flex-col items-center justify-center gap-1 py-2 min-h-tab select-none outline-none"
          >
            {({ isActive }) => (
              <>
                {/* Active pill highlight — slides between tabs */}
                {isActive && (
                  <motion.span
                    layoutId="tab-active-pill"
                    transition={{ type: 'spring', stiffness: 500, damping: 34 }}
                    className="absolute inset-x-2 top-1.5 bottom-1.5 rounded-2xl bg-primary/10"
                    aria-hidden="true"
                  />
                )}
                <motion.span
                  className="relative z-10 flex items-center justify-center"
                  animate={isActive ? { y: -1, scale: 1.06 } : { y: 0, scale: 1 }}
                  transition={{ type: 'spring', stiffness: 520, damping: 26 }}
                >
                  <Icon
                    size={24}
                    strokeWidth={isActive ? 2.6 : 2}
                    className={
                      isActive
                        ? 'text-primary'
                        : 'text-content-faint transition-colors duration-200'
                    }
                  />
                </motion.span>
                <span
                  className={`relative z-10 text-caption leading-none transition-colors duration-200 ${
                    isActive ? 'text-primary font-extrabold' : 'text-content-faint font-semibold'
                  }`}
                >
                  {label}
                </span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
