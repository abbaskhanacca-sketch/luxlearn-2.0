import { Frown, Meh, Smile, SkipForward } from 'lucide-react';

/**
 * SRS rating controls (Hard/Good/Easy) with Skip option
 */
export function SRSControls({ onRate, onSkip, disabled = false }) {
    const buttons = [
        {
            rating: 'hard',
            icon: Frown,
            label: 'Hard',
            color: 'text-orange-500 bg-orange-50 hover:bg-orange-100 active:bg-orange-200',
            description: 'Review in 15 min'
        },
        {
            rating: 'good',
            icon: Meh,
            label: 'Good',
            color: 'text-blue-500 bg-blue-50 hover:bg-blue-100 active:bg-blue-200',
            description: 'Review tomorrow'
        },
        {
            rating: 'easy',
            icon: Smile,
            label: 'Easy',
            color: 'text-green-500 bg-green-50 hover:bg-green-100 active:bg-green-200',
            description: 'Review in 3 days'
        }
    ];

    return (
        <div className="flex flex-col items-center gap-3">
            <div className="flex justify-center gap-4">
                {buttons.map(({ rating, icon: Icon, label, color, description }) => (
                    <button
                        key={rating}
                        onClick={() => onRate(rating)}
                        disabled={disabled}
                        className={`
              flex flex-col items-center gap-1 p-3 rounded-xl
              transition-all duration-200
              ${color}
              ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
            `}
                        style={{ transition: 'transform 0.15s ease' }}
                        onMouseDown={(e) => e.currentTarget.style.transform = 'scale(0.95)'}
                        onMouseUp={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                        aria-label={`Rate as ${label}`}
                    >
                        <Icon size={28} />
                        <span className="text-sm font-medium">{label}</span>
                        <span className="text-[10px] opacity-70">{description}</span>
                    </button>
                ))}
            </div>

            {/* Skip button */}
            {onSkip && (
                <button
                    onClick={onSkip}
                    disabled={disabled}
                    className={`
            flex items-center gap-2 px-4 py-2 rounded-lg
            text-gray-500 hover:text-gray-700 hover:bg-gray-100
            transition-all duration-200
            ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
          `}
                    aria-label="Skip this card"
                >
                    <SkipForward size={16} />
                    <span className="text-sm">Skip</span>
                </button>
            )}
        </div>
    );
}
