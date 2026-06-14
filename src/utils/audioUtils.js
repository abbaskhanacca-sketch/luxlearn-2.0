/**
 * Audio utilities adapter
 * Delegates to AudioService for robust playback and caching
 */
import { audioService } from './AudioService';

// Re-export constants if needed by other components (though they shouldn't be using them directly)
export const STOP_WORDS = ['de', 'den', 'dem', 'der', "d'", 'eng', 'engem', 'enger', 'een', 'e', 'an', 'am', 'op', 'bei', 'zu', 'mat', 'fir', 'vun', 'vu'];

/**
 * Play audio for a phrase using AudioService
 */
export async function playPhraseAudio(phrase, callbacks = {}) {
    return audioService.play(phrase, callbacks);
}

/**
 * Play audio - Legacy Adapter
 * Ignores audioUrls and uses phrase to look up via AudioService
 */
export async function playAudio(audioUrls, callbacks = {}, phrase = null) {
    if (phrase) {
        return audioService.play(phrase, callbacks);
    }

    console.warn("playAudio called without phrase. AudioService requires text for robust playback.");
    if (callbacks.onError) callbacks.onError(new Error("Text required for audio"));
    return false;
}

/**
 * Stop currently playing audio
 */
export function stopAudio() {
    audioService.stop();
}

/**
 * Check if audio is currently playing
 */
export function isAudioPlaying() {
    return audioService.isPlaying;
}
