const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:4000/api';

export interface QuotaInfo {
  codeHint: string;
  unlimited?: boolean;
  maxSessions: number;
  sessionsUsed: number;
  remainingSessions: number;
  maxSessionMinutes: number;
}

export interface ConsentStatus {
  dataProcessing: boolean;
  audioRecording: boolean;
}

export interface AuthMeResponse {
  authenticated: boolean;
  quota: QuotaInfo;
  consent: ConsentStatus;
}

export type InterviewType =
  | 'hr_behavioral'
  | 'technical'
  | 'case_study'
  | 'startup_pitching';

export type BackendMascotExpression =
  | 'neutral'
  | 'smiling'
  | 'listening'
  | 'thinking'
  | 'curious'
  | 'appreciating';

export interface CreateSessionPayload {
  interview_type: InterviewType;
  role_title: string;
  language: 'id' | 'en';
  length_mode: 'short' | 'standard';
  input_mode_initial: 'voice' | 'text';
  cv_text?: string;
  jd_text?: string;
}

export interface SessionSummary {
  id: string;
  interviewType: InterviewType;
  roleTitle: string;
  language: 'id' | 'en';
  lengthMode: 'short' | 'standard';
  inputModeInitial: 'voice' | 'text';
  status: string;
  hasCv: boolean;
  hasJd: boolean;
  maxSessionMinutes: number;
  createdAt: string;
}

export interface InterviewTurnRecord {
  id: string;
  session_id: string;
  turn_index: number;
  speaker: 'ai' | 'user';
  intent: 'greeting' | 'question' | 'follow_up' | 'closing' | null;
  input_type: 'voice' | 'text' | null;
  text: string;
  mascot_expression: BackendMascotExpression | null;
  tts_provider: string | null;
  duration_ms: number;
  word_count: number;
  started_at: string;
}

export interface TtsResponse {
  audioUrl: string | null;
  ttsProvider: 'elevenlabs' | 'cache' | 'browser' | 'static' | 'none';
  ttsCacheId: string | null;
  charCount: number;
}

export interface InterviewStartResponse {
  sessionStatus: string;
  turn: InterviewTurnRecord;
  tts: TtsResponse;
  progress: {
    currentQuestion: number;
    totalQuestions: number;
    shouldEndSession: boolean;
  };
}

export interface InterviewTurnResponse {
  userTurn: InterviewTurnRecord;
  aiTurn: InterviewTurnRecord;
  tts: TtsResponse;
  progress: {
    currentQuestion: number;
    totalQuestions: number;
    shouldEndSession: boolean;
  };
}

export interface ScorecardRecord {
  id: string;
  session_id: string;
  overall_score: number;
  content_score: number | null;
  delivery_score: number | null;
  fit_score: number | null;
  weights: {
    content: number;
    delivery: number | null;
    fit: number | null;
  };
  summary: string;
  strengths: Array<{ point: string; evidence_quote: string }>;
  improvements: Array<{ point: string; evidence_quote: string }>;
  rubric_version: string;
  model_name: string;
  confidence_note: string | null;
  created_at: string;
}

export interface TurnFeedbackRecord {
  id: string;
  scorecard_id: string;
  turn_id: string;
  content_score: number | null;
  delivery_score: number | null;
  fit_score: number | null;
  feedback: string;
  improved_answer: string;
  metrics: {
    wpm?: number;
    filler_per_100w?: number;
    answer_sec?: number;
    star_coverage?: string;
  };
}

export interface SessionListItem {
  id: string;
  interview_type: InterviewType;
  role_title: string;
  language: 'id' | 'en';
  length_mode: 'short' | 'standard';
  status: string;
  duration_sec: number;
  created_at: string;
  scorecards: Array<{
    overall_score: number;
    content_score: number | null;
    delivery_score: number | null;
    fit_score: number | null;
  }> | null;
}

export interface SessionDetailResponse {
  session: {
    id: string;
    interview_type: InterviewType;
    role_title: string;
    language: 'id' | 'en';
    length_mode: 'short' | 'standard';
    input_mode_initial: 'voice' | 'text';
    status: string;
    current_q_index: number;
    duration_sec: number;
    max_session_minutes: number;
    created_at: string;
  };
  turns: InterviewTurnRecord[];
  scorecard: ScorecardRecord | null;
  turnFeedback: TurnFeedbackRecord[];
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers: HeadersInit = isFormData
    ? { ...(init?.headers ?? {}) }
    : { 'Content-Type': 'application/json', ...(init?.headers ?? {}) };

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers,
  });

  const payload = (await res.json().catch(() => null)) as
    | { error?: { code?: string; message?: string } }
    | null;

  if (!res.ok) {
    throw new ApiError(
      res.status,
      payload?.error?.code ?? 'API_ERROR',
      payload?.error?.message ?? 'Terjadi kesalahan saat menghubungi server.',
    );
  }

  return payload as T;
}

export const api = {
  verifyInviteCode: (code: string) =>
    request<AuthMeResponse>('/auth/verify-code', {
      method: 'POST',
      body: JSON.stringify({ code }),
    }),

  submitConsent: (dataProcessing: true, audioRecording: boolean) =>
    request<{ ok: boolean; policyVersion: string; consent: ConsentStatus }>(
      '/auth/consent',
      {
        method: 'POST',
        body: JSON.stringify({
          data_processing: dataProcessing,
          audio_recording: audioRecording,
        }),
      },
    ),

  getMe: () => request<AuthMeResponse>('/auth/me'),

  parseCvFile: (file: File) => {
    const form = new FormData();
    form.append('cv_file', file);
    return request<{ fileName: string; charCount: number; text: string }>(
      '/sessions/parse-cv',
      {
        method: 'POST',
        body: form,
      },
    );
  },

  createSession: (payload: CreateSessionPayload) =>
    request<{ session: SessionSummary }>('/sessions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listSessions: () => request<{ sessions: SessionListItem[] }>('/sessions'),

  getSessionDetail: (sessionId: string) =>
    request<SessionDetailResponse>(`/sessions/${sessionId}`),

  deleteSession: (sessionId: string) =>
    request<{ deleted: boolean; sessionId: string }>(`/sessions/${sessionId}`, {
      method: 'DELETE',
    }),

  startInterview: (sessionId: string) =>
    request<InterviewStartResponse>(`/interview/${sessionId}/start`, {
      method: 'POST',
    }),

  submitInterviewTurn: (
    sessionId: string,
    payload: {
      text: string;
      input_type: 'voice' | 'text';
      duration_ms: number;
      audioBlob?: Blob | null;
    },
  ) => {
    if (payload.audioBlob) {
      const form = new FormData();
      form.append('text', payload.text);
      form.append('input_type', payload.input_type);
      form.append('duration_ms', String(payload.duration_ms));
      const ext = payload.audioBlob.type.includes('mp4') ? 'm4a' : 'webm';
      form.append('audio', payload.audioBlob, `answer.${ext}`);
      return request<InterviewTurnResponse>(`/interview/${sessionId}/turn`, {
        method: 'POST',
        body: form,
      });
    }

    return request<InterviewTurnResponse>(`/interview/${sessionId}/turn`, {
      method: 'POST',
      body: JSON.stringify({
        text: payload.text,
        input_type: payload.input_type,
        duration_ms: payload.duration_ms,
      }),
    });
  },

  finishInterview: (sessionId: string) =>
    request<{ scorecard: ScorecardRecord; turnFeedback: TurnFeedbackRecord[] }>(
      `/interview/${sessionId}/finish`,
      { method: 'POST' },
    ),
};
