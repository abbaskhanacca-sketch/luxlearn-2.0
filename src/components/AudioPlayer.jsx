import { useState, useCallback } from 'react';
import { Volume2, VolumeX, Loader2 } from 'lucide-react';
import { playPhraseAudio, stopAudio } from '../utils/audioUtils';

/**
 * Audio player component for pronunciation playback
 * Supports sequential playback for multi-word phrases
 */
export function AudioPlayer({ phrase, size = 'md' }) {
    const [state, setState] = useState('idle'); // idle, loading, playing, error

    const handlePlay = useCallback(async () => {
        if (state === 'playing') {
            stopAudio();
            setState('idle');
            return;
        }

        if (!phrase) {
            setState('error');
            return;
        }

        setState('loading');

        const success = await playPhraseAudio(phrase, {
            onStart: () => setState('playing'),
            onEnd: () => setState('idle'),
            onError: () => setState('error')
        });

        if (!success) {
            setState('error');
        }
    }, [phrase, state]);

    const sizeClasses = {
        sm: 'w-10 h-10',
        md: 'w-12 h-12',
        lg: 'w-14 h-14'
    };

    const iconSizes = {
        sm: 18,
        md: 22,
        lg: 26
    };

    return (
        <button
            onClick={handlePlay}
            disabled={state === 'loading'}
            className={`
        ${sizeClasses[size]}
        flex items-center justify-center
        rounded-full
        transition-all duration-200
        ${state === 'error'
                    ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                    : state === 'playing'
                        ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/30'
                        : 'bg-blue-50 text-blue-500 hover:bg-blue-100 active:scale-95'
                }
      `}
            aria-label={state === 'error' ? 'No audio available' : 'Play pronunciation'}
        >
            {state === 'loading' ? (
                <Loader2 size={iconSizes[size]} className="animate-spin" />
            ) : state === 'error' ? (
                <VolumeX size={iconSizes[size]} />
            ) : (
                <Volume2 size={iconSizes[size]} />
            )}
        </button>
    );
}
