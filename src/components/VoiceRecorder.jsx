import { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, Square, Play } from 'lucide-react';

/**
 * Voice recorder component for pronunciation practice
 * Hold to record, release to playback
 */
export function VoiceRecorder({ onRecordingComplete }) {
    const [state, setState] = useState('idle'); // idle, recording, playing
    const [recordedUrl, setRecordedUrl] = useState(null);
    const mediaRecorderRef = useRef(null);
    const chunksRef = useRef([]);
    const audioRef = useRef(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (recordedUrl) {
                URL.revokeObjectURL(recordedUrl);
            }
        };
    }, [recordedUrl]);

    const startRecording = useCallback(async () => {
        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            const mediaRecorder = new MediaRecorder(stream);
            mediaRecorderRef.current = mediaRecorder;
            chunksRef.current = [];

            mediaRecorder.ondataavailable = (e) => {
                if (e.data.size > 0) {
                    chunksRef.current.push(e.data);
                }
            };

            mediaRecorder.onstop = () => {
                const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
                const url = URL.createObjectURL(blob);

                // Cleanup old URL
                if (recordedUrl) {
                    URL.revokeObjectURL(recordedUrl);
                }

                setRecordedUrl(url);

                // Stop all tracks
                stream.getTracks().forEach(track => track.stop());

                // Auto-play the recording
                playRecording(url);

                if (onRecordingComplete) {
                    onRecordingComplete(blob);
                }
            };

            mediaRecorder.start();
            setState('recording');
        } catch (err) {
            console.error('Failed to start recording:', err);
            setState('idle');
        }
    }, [recordedUrl, onRecordingComplete]);

    const stopRecording = useCallback(() => {
        if (mediaRecorderRef.current && state === 'recording') {
            mediaRecorderRef.current.stop();
        }
    }, [state]);

    const playRecording = useCallback((url) => {
        const urlToPlay = url || recordedUrl;
        if (!urlToPlay) return;

        if (audioRef.current) {
            audioRef.current.pause();
        }

        const audio = new Audio(urlToPlay);
        audioRef.current = audio;

        audio.onplay = () => setState('playing');
        audio.onended = () => setState('idle');
        audio.onerror = () => setState('idle');

        audio.play().catch(() => setState('idle'));
    }, [recordedUrl]);

    const handleMouseDown = () => {
        startRecording();
    };

    const handleMouseUp = () => {
        stopRecording();
    };

    const handleTouchStart = (e) => {
        e.preventDefault();
        startRecording();
    };

    const handleTouchEnd = (e) => {
        e.preventDefault();
        stopRecording();
    };

    return (
        <div className="flex flex-col items-center gap-2">
            <button
                onMouseDown={handleMouseDown}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                className={`
          relative w-14 h-14
          flex items-center justify-center
          rounded-full
          transition-all duration-200
          ${state === 'recording'
                        ? 'bg-red-500 text-white scale-110 recording-pulse'
                        : state === 'playing'
                            ? 'bg-green-500 text-white'
                            : 'bg-gray-100 text-gray-600 hover:bg-gray-200 active:scale-95'
                    }
        `}
                aria-label="Hold to record"
            >
                {state === 'recording' ? (
                    <Square size={22} className="fill-current" />
                ) : state === 'playing' ? (
                    <Play size={22} className="fill-current" />
                ) : (
                    <Mic size={22} />
                )}
            </button>
            <span className="text-xs text-gray-400">
                {state === 'recording' ? 'Recording...' : state === 'playing' ? 'Playing...' : 'Hold to record'}
            </span>

            {recordedUrl && state === 'idle' && (
                <button
                    onClick={() => playRecording()}
                    className="text-xs text-blue-500 hover:text-blue-600"
                >
                    Replay recording
                </button>
            )}
        </div>
    );
}
