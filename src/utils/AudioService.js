/**
 * robust Audio Service handling caching, concurrency, and playback
 */
class AudioService {
    constructor() {
        this.cacheName = 'luxlearn-audio-v1';
        this.currentAudio = null;
        this.abortController = null;
        this.isPlaying = false;

        // Queue for phrase playback
        this.playQueue = [];
        this.isProcessingQueue = false;
    }

    /**
     * Stop all current playback and cancel pending fetches
     */
    stop() {
        // 1. Abort any network requests
        if (this.abortController) {
            this.abortController.abort();
            this.abortController = null;
        }

        // 2. Stop current audio element
        if (this.currentAudio) {
            this.currentAudio.pause();
            this.currentAudio.currentTime = 0;
            this.currentAudio = null;
        }

        // 3. Clear queue
        this.playQueue = [];
        this.isProcessingQueue = false;
        this.isPlaying = false;
    }

    /**
     * Normalize text for audio URL construction (same as original utils)
     */
    _normalize(word) {
        return word
            .toLowerCase()
            .replace(/ë/g, 'e')
            .replace(/é/g, 'e')
            .replace(/è/g, 'e')
            .replace(/ê/g, 'e')
            .replace(/ä/g, 'a')
            .replace(/à/g, 'a')
            .replace(/â/g, 'a')
            .replace(/ü/g, 'u')
            .replace(/ù/g, 'u')
            .replace(/û/g, 'u')
            .replace(/ö/g, 'o')
            .replace(/ô/g, 'o')
            .replace(/î/g, 'i')
            .replace(/ï/g, 'i')
            .replace(/ç/g, 'c')
            .replace(/[''`]/g, '')
            .replace(/[^a-z]/g, '');
    }

    /**
     * Get candidates for a single word
     */
    _getCandidates(word) {
        const normalized = this._normalize(word);
        if (!normalized || normalized.length < 2) return [];

        const candidates = [];
        for (let i = 1; i <= 3; i++) {
            candidates.push(`https://lod.lu/uploads/AAC/${normalized}${i}.m4a`);
            candidates.push(`https://lod.lu/uploads/OGG/${normalized}${i}.ogg`);
        }
        return candidates;
    }

    /**
     * Cache a URL (opaque response)
     */
    async _cacheUrl(url) {
        try {
            const cache = await caches.open(this.cacheName);
            // Check if already cached to avoid duplicate fetches
            const match = await cache.match(url);
            if (match) return;

            // Fetch with no-cors to get opaque response
            const response = await fetch(url, { mode: 'no-cors' });
            // Look - we can't check .ok, but we rely on the caller 
            // verifying existence via Audio element first
            await cache.put(url, response);
            console.log('Cached:', url);
        } catch (e) {
            console.warn('Failed to cache', url, e);
        }
    }

    /**
     * Play an already-fetched blob URL (from the audio cache).
     * Returns true on successful playback. (This method was referenced but
     * never defined — its absence broke the cache path entirely, incl. offline.)
     */
    _playBlob(blobUrl, callbacks) {
        return new Promise((resolve) => {
            const audio = new Audio(blobUrl);
            this.currentAudio = audio;
            audio.onplay = () => {
                this.isPlaying = true;
                if (callbacks.onWordStart) callbacks.onWordStart();
            };
            audio.onended = () => {
                this.isPlaying = false;
                this.currentAudio = null;
                URL.revokeObjectURL(blobUrl);
                resolve(true);
            };
            audio.onerror = () => {
                this.isPlaying = false;
                this.currentAudio = null;
                URL.revokeObjectURL(blobUrl);
                resolve(false);
            };
            const p = audio.play();
            if (p) p.catch(() => { URL.revokeObjectURL(blobUrl); resolve(false); });
        });
    }

    /**
     * Play a candidate safely
     * Returns true if successful
     */
    async _tryPlayCandidate(url, signal, callbacks) {
        // 1. Check Cache first
        try {
            const cache = await caches.open(this.cacheName);
            const cached = await cache.match(url);

            if (cached) {
                const blob = await cached.blob();
                const blobUrl = URL.createObjectURL(blob);
                const success = await this._playBlob(blobUrl, callbacks);

                // If blob fails (e.g. cached 404), delete it and fall back to remote
                if (!success) {
                    await cache.delete(url);
                    // Fall through to remote attempt below
                } else {
                    return true;
                }
            }
        } catch (e) {
            console.warn('Cache read error', e);
        }

        // 2. Play Remote (Directly)
        // This bypasses CORS issues for playback
        return new Promise((resolve) => {
            const audio = new Audio(url);
            this.currentAudio = audio;

            audio.onplay = () => {
                this.isPlaying = true;
                if (callbacks.onWordStart) callbacks.onWordStart();
                // If it works, cache it for next time!
                this._cacheUrl(url);
            };

            audio.onended = () => {
                this.isPlaying = false;
                this.currentAudio = null;
                resolve(true);
            };

            audio.onerror = () => {
                this.isPlaying = false;
                this.currentAudio = null;
                resolve(false);
            };

            const playPromise = audio.play();
            if (playPromise) {
                playPromise.catch(() => {
                    resolve(false);
                });
            }
        });
    }

    /**
     * Improved play logic that iterates candidates correctly
     */
    async _playWordSafely(word, signal, callbacks) {
        const candidates = this._getCandidates(word);
        for (const url of candidates) {
            if (signal.aborted) return false;

            const success = await this._tryPlayCandidate(url, signal, callbacks);
            if (success) return true;
        }
        return false;
    }

    /**
     * Clean a phrase for TTS: first of "A / B" alternatives, drop "(wgl.)" and
     * fill-in placeholders.
     */
    _ttsText(text) {
        return (text || '')
            .split('/')[0]
            .replace(/\([^)]*\)/g, '')
            .replace(/\.\.\.|…/g, '')
            .replace(/\s+/g, ' ')
            .trim();
    }

    /**
     * Speak a whole phrase via the local backend TTS (correct connected speech).
     * Returns true on success; false (e.g. backend down) so callers can fall back.
     */
    async _playViaTTS(text, signal, callbacks) {
        try {
            const res = await fetch('/api/tts', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ text }),
                signal,
            });
            if (!res.ok) return false;
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            return await this._playBlob(url, callbacks);
        } catch {
            return false;
        }
    }

    /**
     * Main Public API: Play a phrase or word
     */
    async play(text, callbacks = {}) {
        this.stop(); // Stop previous

        this.abortController = new AbortController();
        const signal = this.abortController.signal;

        if (callbacks.onStart) callbacks.onStart();

        // Multi-word phrases → local TTS (one correct utterance) instead of
        // stitching single-word LOD clips. Falls back to stitching if TTS fails.
        const ttsText = this._ttsText(text);
        if (/\s/.test(ttsText)) {
            const ok = await this._playViaTTS(ttsText, signal, callbacks);
            if (ok) {
                if (callbacks.onEnd && !signal.aborted) callbacks.onEnd();
                this.isPlaying = false;
                return true;
            }
            if (signal.aborted) return false;
        }

        // 1. Parse text
        const words = this._extractWords(text);
        if (words.length === 0) {
            if (callbacks.onError) callbacks.onError(new Error('No words found'));
            return false;
        }

        // 2. Play sequence
        let anySuccess = false;
        for (const [index, word] of words.entries()) {
            if (signal.aborted) break;

            const success = await this._playWordSafely(word, signal, callbacks);
            if (success) anySuccess = true;

            // Pause between words
            if (success && index < words.length - 1 && !signal.aborted) {
                await new Promise(r => setTimeout(r, 150));
            }
        }

        if (!anySuccess && callbacks.onError && !signal.aborted) {
            callbacks.onError(new Error('Audio unavailable'));
        }

        if (callbacks.onEnd && !signal.aborted) {
            callbacks.onEnd();
        }

        this.isPlaying = false;
        return anySuccess;
    }

    /**
     * Pre-fetch audio for upcoming words
     * Uses "Probe" strategy to avoid caching 404s
     */
    async prefetch(texts) {
        const queue = [].concat(texts);

        const doWork = () => this._doPrefetch(queue);

        if ('requestIdleCallback' in window) {
            window.requestIdleCallback(doWork);
        } else {
            setTimeout(doWork, 1000);
        }
    }

    async _doPrefetch(texts) {
        const cache = await caches.open(this.cacheName);

        for (const text of texts) {
            const words = this._extractWords(text);
            for (const word of words) {
                const candidates = this._getCandidates(word);

                // Try to find ONE working candidate
                for (const url of candidates.slice(0, 2)) {
                    // Check cache first
                    const match = await cache.match(url);
                    if (match) break; // Already have it

                    // Probe!
                    const works = await this._probeUrl(url);
                    if (works) {
                        await this._cacheUrl(url);
                        break; // Done for this word
                    }
                }
            }
        }
    }

    /**
     * Probe a URL using Audio element to check if it exists (CORS-safe detection)
     */
    _probeUrl(url) {
        return new Promise(resolve => {
            const audio = new Audio(url);
            audio.muted = true;
            audio.preload = 'metadata'; // minimal load

            // If we get metadata (duration), it exists
            audio.onloadedmetadata = () => resolve(true);
            audio.onerror = () => resolve(false);

            // Set src last
            audio.src = url;
            // Cleanup memory leak? simple detected audio usually GC'd but good to clear
            // But we rely on events.
        });
    }

    _extractWords(phrase) {
        const SKIP_WORDS = ['de', 'den', 'dem', 'der', "d'", 'eng', 'engem', 'enger', 'een', 'e', 'an', 'am', 'op', 'bei', 'zu', 'mat', 'fir', 'vun', 'vu'];

        const tokens = phrase.split(/[\s,\/\(\)\?\!\.]+/).filter(w => w.length > 0);
        const words = [];

        for (const token of tokens) {
            const lowerToken = token.toLowerCase();
            if (lowerToken.startsWith("d'") || lowerToken.startsWith("d’")) {
                const withoutPrefix = token.substring(2);
                if (withoutPrefix.length > 1) {
                    words.push(withoutPrefix);
                    continue;
                }
            }
            if (SKIP_WORDS.includes(lowerToken)) continue;
            if (token.length < 2) continue;
            words.push(token);
        }
        return words;
    }
}

export const audioService = new AudioService();
