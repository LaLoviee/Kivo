import { useCallback, useEffect, useRef, useState } from 'react';
import {
  api,
  ApiError,
  type BackendMascotExpression,
  type InterviewTurnRecord,
  type TtsResponse,
} from '../api/client';
import type { MascotExpression } from '../components/mascot/MascotAnimal';
import { useAudioRecorder } from './useAudioRecorder';
import { useLipSyncPlayer } from './useLipSyncPlayer';
import { useSpeechRecognition } from './useSpeechRecognition';

export type TurnState =
  | 'IDLE'
  | 'AI_SPEAKING'
  | 'USER_LISTENING'
  | 'PROCESSING'
  | 'ENDED';

function mapExpression(
  backendExp: BackendMascotExpression | null | undefined,
  turnState: TurnState,
): MascotExpression {
  if (turnState === 'USER_LISTENING') return 'listening';
  if (turnState === 'PROCESSING') return 'thinking';

  switch (backendExp) {
    case 'smiling':
      return 'greeting';
    case 'appreciating':
      return 'impressed';
    case 'curious':
      return 'skeptical';
    case 'listening':
      return 'listening';
    case 'thinking':
      return 'thinking';
    case 'neutral':
    default:
      return 'neutral';
  }
}

interface UseInterviewTurnOptions {
  sessionId: string;
  language: 'id' | 'en';
  initialInputMode: 'voice' | 'text';
  audioConsentGranted: boolean;
  onFinished: () => void;
}

export function useInterviewTurn({
  sessionId,
  language,
  initialInputMode,
  audioConsentGranted,
  onFinished,
}: UseInterviewTurnOptions) {
  const [turnState, setTurnState] = useState<TurnState>('IDLE');
  const [turns, setTurns] = useState<InterviewTurnRecord[]>([]);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(4);
  const [inputMode, setInputMode] = useState<'voice' | 'text'>(initialInputMode);
  const [backendExpression, setBackendExpression] =
    useState<BackendMascotExpression>('smiling');
  const [usingBrowserFallback, setUsingBrowserFallback] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isFinishing, setIsFinishing] = useState(false);

  const inputModeRef = useRef(inputMode);
  const turnStateRef = useRef(turnState);
  useEffect(() => {
    inputModeRef.current = inputMode;
  }, [inputMode]);
  useEffect(() => {
    turnStateRef.current = turnState;
  }, [turnState]);

  const { isSpeaking, mouthShape, playAudio, stopPlayback, unlockAudio } =
    useLipSyncPlayer();
  const recorder = useAudioRecorder();

  const submitAnswerRef = useRef<
    (textOverride?: string, modeOverride?: 'voice' | 'text') => Promise<void>
  >(async () => {});

  const speech = useSpeechRecognition({
    language,
    onAutoPause: (detectedText) => {
      if (turnStateRef.current === 'USER_LISTENING') {
        void submitAnswerRef.current(detectedText, 'voice');
      }
    },
  });

  const enterUserListening = useCallback(
    async (mode: 'voice' | 'text') => {
      setTurnState('USER_LISTENING');
      if (mode === 'voice' && speech.isSupported) {
        speech.startListening();
        if (audioConsentGranted) {
          await recorder.startRecording();
        }
      } else if (mode === 'voice' && !speech.isSupported) {
        setInputMode('text');
      }
    },
    [audioConsentGranted, recorder, speech],
  );

  const playAiTurn = useCallback(
    async (aiTurn: InterviewTurnRecord, tts: TtsResponse, shouldEnd: boolean) => {
      setBackendExpression(aiTurn.mascot_expression ?? 'smiling');
      if (tts.ttsProvider === 'browser') {
        setUsingBrowserFallback(true);
      }

      setTurnState('AI_SPEAKING');
      await playAudio(tts.audioUrl, aiTurn.text, language);

      // Jika user sudah menginterupsi secara manual saat audio diputar, jangan timpa state
      if (turnStateRef.current !== 'AI_SPEAKING') {
        return;
      }

      if (shouldEnd) {
        setIsFinishing(true);
        setTurnState('PROCESSING');
        try {
          await api.finishInterview(sessionId);
          setTurnState('ENDED');
          onFinished();
        } catch (err) {
          setError(
            err instanceof ApiError
              ? err.message
              : 'Gagal menyusun Scorecard. Coba klik Akhiri Sesi.',
          );
          setTurnState('ENDED');
        } finally {
          setIsFinishing(false);
        }
        return;
      }

      await enterUserListening(inputModeRef.current);
    },
    [enterUserListening, language, onFinished, playAudio, sessionId],
  );

  const startSession = useCallback(async () => {
    setError(null);
    setTurnState('PROCESSING');
    try {
      await unlockAudio();
      const res = await api.startInterview(sessionId);
      setTurns([res.turn]);
      setCurrentQuestion(res.progress.currentQuestion);
      setTotalQuestions(res.progress.totalQuestions);
      await playAiTurn(res.turn, res.tts, res.progress.shouldEndSession);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Gagal memulai wawancara.',
      );
      setTurnState('IDLE');
    }
  }, [playAiTurn, sessionId, unlockAudio]);

  const submitAnswer = useCallback(
    async (textOverride?: string, modeOverride?: 'voice' | 'text') => {
      if (turnStateRef.current === 'PROCESSING' || turnStateRef.current === 'ENDED') {
        return;
      }

      const activeMode = modeOverride ?? inputModeRef.current;
      const capturedSpeech = speech.stopListening();
      const { blob, durationMs } = await recorder.stopRecording();

      const finalText = (textOverride ?? capturedSpeech).trim();
      if (!finalText) {
        setError('Jawaban masih kosong. Silakan ucapkan atau ketik jawabanmu.');
        await enterUserListening(activeMode);
        return;
      }

      setError(null);
      setTurnState('PROCESSING');

      try {
        const res = await api.submitInterviewTurn(sessionId, {
          text: finalText,
          input_type: activeMode,
          duration_ms: durationMs,
          audioBlob: activeMode === 'voice' && audioConsentGranted ? blob : null,
        });

        setTurns((prev) => [...prev, res.userTurn, res.aiTurn]);
        setCurrentQuestion(res.progress.currentQuestion);
        setTotalQuestions(res.progress.totalQuestions);

        await playAiTurn(res.aiTurn, res.tts, res.progress.shouldEndSession);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Gagal mengirim jawaban. Coba kirim ulang.',
        );
        await enterUserListening(activeMode);
      }
    },
    [audioConsentGranted, enterUserListening, playAiTurn, recorder, sessionId, speech],
  );

  useEffect(() => {
    submitAnswerRef.current = submitAnswer;
  }, [submitAnswer]);

  const interruptAi = useCallback(async () => {
    if (turnStateRef.current !== 'AI_SPEAKING') return;
    stopPlayback();
    await enterUserListening(inputModeRef.current);
  }, [enterUserListening, stopPlayback]);

  const switchInputMode = useCallback(
    async (nextMode: 'voice' | 'text') => {
      setInputMode(nextMode);
      if (turnStateRef.current !== 'USER_LISTENING') return;

      if (nextMode === 'text') {
        speech.stopListening();
        await recorder.stopRecording();
      } else {
        if (speech.isSupported) {
          speech.startListening();
          if (audioConsentGranted) {
            await recorder.startRecording();
          }
        }
      }
    },
    [audioConsentGranted, recorder, speech],
  );

  const finishEarly = useCallback(async () => {
    stopPlayback();
    speech.stopListening();
    await recorder.stopRecording();
    setIsFinishing(true);
    setTurnState('PROCESSING');
    try {
      await api.finishInterview(sessionId);
      setTurnState('ENDED');
      onFinished();
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Gagal menyusun Scorecard. Pastikan minimal ada 1 jawaban.',
      );
      setTurnState('USER_LISTENING');
    } finally {
      setIsFinishing(false);
    }
  }, [onFinished, recorder, sessionId, speech, stopPlayback]);

  const mascotExpression = mapExpression(backendExpression, turnState);

  return {
    turnState,
    turns,
    currentQuestion,
    totalQuestions,
    inputMode,
    mascotExpression,
    mouthShape,
    isSpeaking,
    usingBrowserFallback,
    isFinishing,
    error,
    speech,
    recorder,
    startSession,
    submitAnswer,
    interruptAi,
    switchInputMode,
    finishEarly,
    setTurns,
    setTotalQuestions,
  };
}
