import { useCallback, useEffect, useRef, useState } from 'react';
import { countChantOccurrences, normalizeChantText } from '@ramakoti/shared';

type SpeechRecognitionLike = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives?: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionEventLike = {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }> & { length: number };
};

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  const w = window as Window & {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export type SpeechSupport = 'supported' | 'unsupported';
export type MatchHandler = (count: number) => void;

export function useSpeechCounter(phrases: string[]) {
  const [support] = useState<SpeechSupport>(() =>
    getSpeechRecognitionCtor() ? 'supported' : 'unsupported'
  );
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const wantListenRef = useRef(false);
  const onMatchRef = useRef<MatchHandler | null>(null);
  const phrasesRef = useRef(phrases);
  /** Matches already applied from the cumulative transcript (prevents double-count on revisions). */
  const countedFromFinalsRef = useRef(0);
  const finalTranscriptRef = useRef('');

  phrasesRef.current = phrases;

  const setOnMatch = useCallback((fn: MatchHandler | null) => {
    onMatchRef.current = fn;
  }, []);

  const stop = useCallback(() => {
    wantListenRef.current = false;
    setListening(false);
    recognitionRef.current?.stop();
  }, []);

  const start = useCallback(async () => {
    setMicError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setMicError('Speech recognition is not supported in this browser. Use manual +1 / −1.');
      return false;
    }

    try {
      await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      setMicError(
        'Microphone permission is blocked. Enable mic for this site in your browser settings, then try again.'
      );
      return false;
    }

    recognitionRef.current?.abort();
    countedFromFinalsRef.current = 0;
    finalTranscriptRef.current = '';

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = 'en-IN';
    if (typeof recognition.maxAlternatives === 'number') {
      recognition.maxAlternatives = 1;
    }

    recognition.onresult = (event) => {
      let interim = '';
      let newFinals = '';

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const piece = event.results[i]![0]!.transcript;
        if (event.results[i]!.isFinal) {
          newFinals += `${piece} `;
        } else {
          interim += piece;
        }
      }

      const display = normalizeChantText(`${finalTranscriptRef.current} ${newFinals} ${interim}`);
      if (display) setHeard(display);

      if (!newFinals.trim()) return;

      finalTranscriptRef.current = `${finalTranscriptRef.current} ${newFinals}`.replace(/\s+/g, ' ').trim();

      // Count ALL repetitions in the full final transcript so far, then apply only the delta.
      // "rama rama rama" → 3; next final "rama" → total 4 → +1.
      const total = countChantOccurrences(finalTranscriptRef.current, phrasesRef.current);
      const delta = total - countedFromFinalsRef.current;
      if (delta > 0) {
        countedFromFinalsRef.current = total;
        onMatchRef.current?.(delta);
      }

      // Keep the rolling final buffer from growing forever (memory + speed)
      if (finalTranscriptRef.current.split(/\s+/).length > 80) {
        const words = finalTranscriptRef.current.split(/\s+/);
        const kept = words.slice(-40).join(' ');
        // Re-base counted amount to matches still present in the kept window
        finalTranscriptRef.current = kept;
        countedFromFinalsRef.current = countChantOccurrences(kept, phrasesRef.current);
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        setMicError(
          'Microphone permission denied. Enable mic in browser settings to use speech counting.'
        );
        wantListenRef.current = false;
        setListening(false);
      } else if (event.error !== 'aborted' && event.error !== 'no-speech') {
        setMicError(`Speech error: ${event.error}. You can continue with manual counting.`);
      }
    };

    recognition.onend = () => {
      if (wantListenRef.current) {
        // Chrome often ends continuous recognition; restart promptly for mala-style chanting
        window.setTimeout(() => {
          if (!wantListenRef.current) return;
          try {
            recognition.start();
            setListening(true);
          } catch {
            setListening(false);
            wantListenRef.current = false;
          }
        }, 120);
      } else {
        setListening(false);
      }
    };

    recognitionRef.current = recognition;
    wantListenRef.current = true;
    setListening(true);
    recognition.start();
    return true;
  }, []);

  useEffect(() => {
    return () => {
      wantListenRef.current = false;
      recognitionRef.current?.abort();
    };
  }, []);

  return {
    support,
    listening,
    heard,
    micError,
    start,
    stop,
    setOnMatch,
    clearHeard: () => setHeard(''),
  };
}
