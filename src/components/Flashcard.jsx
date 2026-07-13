import { useState, useCallback } from 'react';
import { AudioPlayer } from './AudioPlayer';
import { VoiceRecorder } from './VoiceRecorder';
import { playPhraseAudio } from '../utils/audioUtils';
import cardImages from '../data/cardImages.json';

/**
 * Memorable image shown on the front (English) side as a retrieval cue.
 * Degrades gracefully: if the card has no manifest entry, or the image file
 * hasn't been generated yet, it renders nothing and the card looks unchanged.
 */
function CardImage({ image }) {
    const [failed, setFailed] = useState(false);
    if (!image || failed) return null;
    return (
        <img
            src={image.file}
            alt={image.alt || ''}
            loading="lazy"
            onError={() => setFailed(true)}
            className="w-36 h-36 md:w-44 md:h-44 mb-5 rounded-2xl object-cover shadow-md bg-gray-50"
        />
    );
}

/**
 * Flashcard component with flip animation
 */
export function Flashcard({ card, autoPlayAudio = true, onFlip }) {
    const [flipState, setFlipState] = useState({ cardId: card.id, isFlipped: false });
    const isFlipped = flipState.cardId === card.id ? flipState.isFlipped : false;
    const image = cardImages.cards[String(card.id)];

    const handleFlip = useCallback(() => {
        const newFlipped = !isFlipped;
        setFlipState({ cardId: card.id, isFlipped: newFlipped });

        if (onFlip) {
            onFlip(newFlipped);
        }

        // Auto-play audio when flipping to back
        if (newFlipped && autoPlayAudio && card.luxembourgish) {
            // Small delay for flip animation
            setTimeout(() => {
                playPhraseAudio(card.luxembourgish);
            }, 300);
        }
    }, [isFlipped, autoPlayAudio, card.id, card.luxembourgish, onFlip]);

    return (
        <div
            className="flip-card w-full aspect-[3/4] max-w-sm mx-auto cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 rounded-3xl"
            onClick={handleFlip}
            role="button"
            tabIndex={0}
            aria-pressed={isFlipped}
            aria-label={isFlipped ? 'Flashcard, showing Luxembourgish. Press to flip back.' : 'Flashcard, showing English. Press to flip and reveal the Luxembourgish.'}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleFlip();
                }
            }}
        >
            <div className={`flip-card-inner w-full h-full ${isFlipped ? 'flipped' : ''}`}>
                {/* Front - English */}
                <div className="flip-card-front">
                    <div className="w-full h-full bg-white rounded-3xl shadow-xl border border-gray-100 flex flex-col items-center justify-center p-8">
                        <span className="text-xs font-medium text-gray-400 uppercase tracking-wider mb-4">
                            English
                        </span>
                        <CardImage key={image?.file} image={image} />
                        <h2 className="text-2xl md:text-3xl font-semibold text-gray-800 text-center leading-relaxed">
                            {card.english}
                        </h2>
                        {image?.kind === 'mnemonic' && image.anchor && (
                            <p className="mt-3 max-w-[16rem] text-center text-xs text-amber-700 bg-amber-50 rounded-xl px-3 py-2 leading-snug">
                                💡 {image.anchor}
                            </p>
                        )}
                        <span className="mt-8 text-sm text-gray-400">
                            Tap to flip
                        </span>
                    </div>
                </div>

                {/* Back - Luxembourgish */}
                <div className="flip-card-back">
                    <div
                        className="w-full h-full bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl shadow-xl flex flex-col items-center justify-center p-8"
                        onClick={(e) => e.stopPropagation()} // Prevent flip when interacting with buttons
                    >
                        <span className="text-xs font-medium text-blue-200 uppercase tracking-wider mb-4">
                            Lëtzebuergesch
                        </span>
                        <h2 lang="lb" className={`text-2xl md:text-3xl font-semibold text-white text-center leading-relaxed ${card.sentence ? 'mb-4' : 'mb-8'}`}>
                            {card.luxembourgish}
                        </h2>

                        {card.sentence && (
                            <div className="mb-7 max-w-[18rem] text-center">
                                <p lang="lb" className="text-base md:text-lg font-semibold text-white leading-snug">
                                    {card.sentence.lb}
                                </p>
                                <p className="mt-2 text-sm text-blue-100 leading-snug">
                                    {card.sentence.en}
                                </p>
                            </div>
                        )}

                        {/* Audio and Voice Controls */}
                        <div className="flex items-center gap-6" onClick={(e) => e.stopPropagation()}>
                            <AudioPlayer phrase={card.luxembourgish} size="lg" />
                            <VoiceRecorder />
                        </div>

                        <button
                            className="mt-8 text-sm text-blue-200 hover:text-white transition-colors"
                            onClick={(e) => {
                                e.stopPropagation();
                                handleFlip();
                            }}
                        >
                            Tap to flip back
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
