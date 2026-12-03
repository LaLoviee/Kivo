import { useCallback, useEffect, useRef, useState } from 'react';

export type MouthShape = 'closed' | 'small' | 'round' | 'open' | 'wide' | 'teeth';

function amplitudeToMouthShape(avgAmplitude: number, tick: number): MouthShape {
  if (avgAmplitude < 12) return 'closed';
  if (avgAmplitude < 32) return 'small';
  if (avgAmplitude < 62) return tick % 2 === 0 ? 'round' : 'teeth';
  if (avgAmplitude < 95) return 'open';
  return tick % 3 === 0 ? 'wide' : 'open';
}

export function useLipSyncPlayer() {
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [mouthShape, setMouthShape] = useState<MouthShape>('closed');

  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const tickRef = useRef(0);

  const cleanupTimers = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
  }, []);

  /**
   * Menghentikan pemutaran audio/TTS seketika (hook untuk Phase 2 barge-in).
   */
  const stopPlayback = useCallback(() => {
    cleanupTimers();
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current.currentTime = 0;
      audioElRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setIsSpeaking(false);
    setMouthShape('closed');
  }, [cleanupTimers]);

  /**
   * Membuka AudioContext dari gestur user (penting untuk iOS Safari).
   */
  const unlockAudio = useCallback(async () => {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtxRef.current) {
      audioCtxRef.current = new AudioCtx();
    }
    if (audioCtxRef.current.state === 'suspended') {
      await audioCtxRef.current.resume();
    }
  }, []);

  /**
   * Memutar teks lewat window.speechSynthesis dengan modulasi mulut ritmis.
   */
  const playWithBrowserSpeech = useCallback(
    (text: string, language: 'id' | 'en'): Promise<void> => {
      return new Promise((resolve) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
          resolve();
          return;
        }

        stopPlayback();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = language === 'id' ? 'id-ID' : 'en-US';
        utterance.rate = 1.02;

        const cycle: MouthShape[] = ['small', 'open', 'round', 'teeth', 'wide', 'small'];
        let step = 0;

        utterance.onstart = () => {
          setIsSpeaking(true);
          synthTimerRef.current = window.setInterval(() => {
            step = (step + 1) % cycle.length;
            setMouthShape(cycle[step] ?? 'small');
          }, 115);
        };

        utterance.onboundary = () => {
          step = (step + 1) % cycle.length;
          setMouthShape(cycle[step] ?? 'open');
        };

        const finish = () => {
          cleanupTimers();
          setIsSpeaking(false);
          setMouthShape('closed');
          resolve();
        };

        utterance.onend = finish;
        utterance.onerror = finish;

        window.speechSynthesis.speak(utterance);
      });
    },
    [cleanupTimers, stopPlayback],
  );

  /**
   * Memutar audio MP3 dari URL (ElevenLabs / tts_cache) dengan Web Audio AnalyserNode lip-sync.
   * Otomatis fallback ke speechSynthesis jika gagal memutar URL.
   */
  const playAudio = useCallback(
    async (
      audioUrl: string | null,
      text: string,
      language: 'id' | 'en',
    ): Promise<void> => {
      if (!audioUrl) {
        return playWithBrowserSpeech(text, language);
      }

      stopPlayback();

      try {
        await unlockAudio();
        const ctx = audioCtxRef.current!;

        const audio = new Audio();
        audio.crossOrigin = 'anonymous';
        audio.src = audioUrl;
        audioElRef.current = audio;

        const source = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        analyser.connect(ctx.destination);

        const dataArray = new Uint8Array(analyser.frequencyBinCount);

        return await new Promise<void>((resolve) => {
          const updateMouth = () => {
            if (!audioElRef.current || audioElRef.current.paused || audioElRef.current.ended) {
              return;
            }
            analyser.getByteFrequencyData(dataArray);
            // Ambil rentang frekuensi vokal manusia (bin 2..36)
            let sum = 0;
            const startBin = 2;
            const endBin = Math.min(36, dataArray.length);
            for (let i = startBin; i < endBin; i++) {
              sum += dataArray[i] ?? 0;
            }
            const avg = sum / Math.max(1, endBin - startBin);
            tickRef.current += 1;
            setMouthShape(amplitudeToMouthShape(avg, tickRef.current));
            rafRef.current = requestAnimationFrame(updateMouth);
          };

          audio.onplay = () => {
            setIsSpeaking(true);
            rafRef.current = requestAnimationFrame(updateMouth);
          };

          const done = () => {
            cleanupTimers();
            setIsSpeaking(false);
            setMouthShape('closed');
            resolve();
          };

          audio.onended = done;
          audio.onerror = async () => {
            cleanupTimers();
            await playWithBrowserSpeech(text, language);
            resolve();
          };

          audio.play().catch(async () => {
            cleanupTimers();
            await playWithBrowserSpeech(text, language);
            resolve();
          });
        });
      } catch {
        return playWithBrowserSpeech(text, language);
      }
    },
    [cleanupTimers, playWithBrowserSpeech, stopPlayback, unlockAudio],
  );

  useEffect(() => stopPlayback, [stopPlayback]);

  return {
    isSpeaking,
    mouthShape,
    playAudio,
    stopPlayback,
    unlockAudio,
  };
}
