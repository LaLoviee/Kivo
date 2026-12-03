import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const DEFAULT_SILENCE_MS = Number(import.meta.env.VITE_DEFAULT_SILENCE_MS || 1600);
const MIN_SPEECH_DURATION_MS = 400;

interface UseSpeechRecognitionOptions {
  language: 'id' | 'en';
  silenceMs?: number;
  onAutoPause: (transcript: string) => void;
}

export function useSpeechRecognition({
  language,
  silenceMs = DEFAULT_SILENCE_MS,
  onAutoPause,
}: UseSpeechRecognitionOptions) {
  const isSupported = getSpeechRecognitionCtor() !== null;

  const [isListening, setIsListening] = useState(false);
  const [finalTranscript, setFinalTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [isHoldPaused, setIsHoldPaused] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const finalRef = useRef('');
  const interimRef = useRef('');
  const firstSpeechAtRef = useRef<number | null>(null);
  const activeSessionRef = useRef(false);
  const holdPausedRef = useRef(false);
  const onAutoPauseRef = useRef(onAutoPause);

  useEffect(() => {
    onAutoPauseRef.current = onAutoPause;
  }, [onAutoPause]);

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const scheduleAutoPause = useCallback(() => {
    clearSilenceTimer();
    if (holdPausedRef.current || !activeSessionRef.current) return;

    const combined = `${finalRef.current} ${interimRef.current}`.trim();
    if (!combined) return;

    silenceTimerRef.current = window.setTimeout(() => {
      if (!activeSessionRef.current || holdPausedRef.current) return;
      const speechDuration = firstSpeechAtRef.current
        ? Date.now() - firstSpeechAtRef.current
        : 0;
      const textToSend = `${finalRef.current} ${interimRef.current}`.trim();

      if (textToSend && speechDuration >= MIN_SPEECH_DURATION_MS) {
        activeSessionRef.current = false;
        recognitionRef.current?.stop();
        setIsListening(false);
        onAutoPauseRef.current(textToSend);
      }
    }, silenceMs);
  }, [clearSilenceTimer, silenceMs]);

  const setHoldPaused = useCallback(
    (paused: boolean) => {
      holdPausedRef.current = paused;
      setIsHoldPaused(paused);
      if (paused) {
        clearSilenceTimer();
      } else {
        scheduleAutoPause();
      }
    },
    [clearSilenceTimer, scheduleAutoPause],
  );

  const stopListening = useCallback((): string => {
    activeSessionRef.current = false;
    holdPausedRef.current = false;
    setIsHoldPaused(false);
    clearSilenceTimer();

    if (recognitionRef.current) {
      recognitionRef.current.onend = null;
      try {
        recognitionRef.current.stop();
      } catch {
        // Abaikan jika sudah berhenti
      }
      recognitionRef.current = null;
    }

    setIsListening(false);
    return `${finalRef.current} ${interimRef.current}`.trim();
  }, [clearSilenceTimer]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setSpeechError('Browser tidak mendukung Web Speech API. Gunakan Mode Teks.');
      return false;
    }

    stopListening();
    setSpeechError(null);
    finalRef.current = '';
    interimRef.current = '';
    firstSpeechAtRef.current = null;
    setFinalTranscript('');
    setInterimTranscript('');

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language === 'id' ? 'id-ID' : 'en-US';

    recognition.onresult = (event) => {
      if (!firstSpeechAtRef.current) {
        firstSpeechAtRef.current = Date.now();
      }

      let nextFinal = finalRef.current;
      let nextInterim = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const piece = result?.[0]?.transcript ?? '';
        if (result?.isFinal) {
          nextFinal = `${nextFinal} ${piece}`.trim();
        } else {
          nextInterim = `${nextInterim} ${piece}`.trim();
        }
      }

      finalRef.current = nextFinal;
      interimRef.current = nextInterim;
      setFinalTranscript(nextFinal);
      setInterimTranscript(nextInterim);

      scheduleAutoPause();
    };

    recognition.onerror = (ev) => {
      if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') {
        setSpeechError('Izin mikrofon ditolak untuk Speech Recognition. Gunakan Mode Teks.');
        activeSessionRef.current = false;
        setIsListening(false);
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setSpeechError(`Gangguan Speech API (${ev.error}). Anda bisa beralih ke Mode Teks.`);
      }
    };

    recognition.onend = () => {
      // Restart otomatis selama sesi mendengar masih aktif (Chrome sering berhenti setelah jeda singkat)
      if (activeSessionRef.current) {
        try {
          recognition.start();
        } catch {
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    try {
      activeSessionRef.current = true;
      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);
      return true;
    } catch {
      activeSessionRef.current = false;
      setSpeechError('Gagal memulai Speech Recognition.');
      return false;
    }
  }, [language, scheduleAutoPause, stopListening]);

  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    isSupported,
    isListening,
    transcript: `${finalTranscript} ${interimTranscript}`.trim(),
    isHoldPaused,
    speechError,
    startListening,
    stopListening,
    setHoldPaused,
  };
}
