import { supabase } from '../config/supabase.js';
import { AppError } from '../utils/errors.js';
import { decryptText } from './cryptoService.js';
import { generateScorecardWithLLM } from './llmService.js';

const FILLER_REGEX = /\b(eh+|e+m+|u+m+|u+h+|anu|sebenernya|kayaknya|you know|basically|literally)\b/gi;

function countFillers(text: string): number {
  const matches = text.match(FILLER_REGEX);
  return matches ? matches.length : 0;
}

function computeTurnDeliveryMetrics(
  text: string,
  durationMs: number,
): { wpm: number; filler_per_100w: number; answer_sec: number; score: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const answerSec = Math.max(1, Math.round(durationMs / 1000));
  const minutes = Math.max(0.1, durationMs / 60_000);
  const wpm = Math.round(wordCount / minutes);

  const fillers = countFillers(text);
  const fillerPer100w =
    wordCount > 0 ? Math.round((fillers / wordCount) * 1000) / 10 : 0;

  // Skor kecepatan bicara (acuan ideal PRD 5.4: 110–160 kata/menit)
  let paceScore = 100;
  if (wpm < 110) {
    paceScore = Math.max(45, 100 - (110 - wpm) * 0.9);
  } else if (wpm > 160) {
    paceScore = Math.max(45, 100 - (wpm - 160) * 0.8);
  }

  // Skor durasi ideal (30–120 detik)
  let durationScore = 100;
  if (answerSec < 20) {
    durationScore = Math.max(40, 100 - (20 - answerSec) * 2.5);
  } else if (answerSec > 120) {
    durationScore = Math.max(60, 100 - (answerSec - 120) * 0.5);
  }

  // Penalti filler
  const fillerPenalty = Math.min(25, fillerPer100w * 3);
  const score = Math.round(
    Math.max(0, Math.min(100, paceScore * 0.5 + durationScore * 0.5 - fillerPenalty)),
  );

  return { wpm, filler_per_100w: fillerPer100w, answer_sec: answerSec, score };
}

function computeWeights(hasDelivery: boolean, hasCvOrJd: boolean) {
  if (hasDelivery && hasCvOrJd) return { content: 0.4, delivery: 0.3, fit: 0.3 };
  if (hasDelivery && !hasCvOrJd) return { content: 0.6, delivery: 0.4, fit: null };
  if (!hasDelivery && hasCvOrJd) return { content: 0.6, delivery: null, fit: 0.4 };
  return { content: 1.0, delivery: null, fit: null };
}

export async function generateAndSaveScorecard(sessionId: string, inviteCodeId: string) {
  // 1. Ambil sesi & pastikan milik invite_code_id
  const { data: session, error: sessErr } = await supabase
    .from('interview_sessions')
    .select('*')
    .eq('id', sessionId)
    .eq('invite_code_id', inviteCodeId)
    .is('deleted_at', null)
    .maybeSingle();

  if (sessErr || !session) {
    throw new AppError(404, 'SESSION_NOT_FOUND', 'Sesi wawancara tidak ditemukan.');
  }

  // Idempoten: jika scorecard sudah ada, langsung kembalikan
  const { data: existingScorecard } = await supabase
    .from('scorecards')
    .select('*')
    .eq('session_id', sessionId)
    .maybeSingle();

  if (existingScorecard) {
    const { data: existingFeedback } = await supabase
      .from('turn_feedback')
      .select('*')
      .eq('scorecard_id', existingScorecard.id);
    return { scorecard: existingScorecard, turnFeedback: existingFeedback ?? [] };
  }

  // 2. Ambil turns & inputs
  const [{ data: turns }, { data: inputs }] = await Promise.all([
    supabase
      .from('interview_turns')
      .select('*')
      .eq('session_id', sessionId)
      .order('turn_index', { ascending: true }),
    supabase
      .from('session_inputs')
      .select('cv_text_enc, jd_text_enc')
      .eq('session_id', sessionId)
      .maybeSingle(),
  ]);

  const allTurns = turns ?? [];
  const qaPairs: Array<{
    turnId: string;
    questionText: string;
    answerText: string;
    inputType: 'voice' | 'text';
    durationMs: number;
  }> = [];

  let lastAiQuestion = '';
  for (const t of allTurns) {
    if (t.speaker === 'ai') {
      lastAiQuestion = t.text;
    } else if (t.speaker === 'user') {
      qaPairs.push({
        turnId: t.id,
        questionText: lastAiQuestion || 'Pertanyaan wawancara',
        answerText: t.text,
        inputType: (t.input_type as 'voice' | 'text') ?? 'text',
        durationMs: t.duration_ms ?? 0,
      });
    }
  }

  if (qaPairs.length === 0) {
    throw new AppError(
      400,
      'NO_ANSWERS_TO_SCORE',
      'Belum ada jawaban kandidat untuk dinilai.',
    );
  }

  const cvText = inputs?.cv_text_enc ? decryptText(inputs.cv_text_enc) : '';
  const jdText = inputs?.jd_text_enc ? decryptText(inputs.jd_text_enc) : '';
  const hasCvOrJd = Boolean(cvText.trim() || jdText.trim());

  const voiceTurns = qaPairs.filter((q) => q.inputType === 'voice');
  const hasDelivery = voiceTurns.length >= 3; // PRD 5.4
  const weights = computeWeights(hasDelivery, hasCvOrJd);

  // 3. Panggil LLM penilai
  const llmResult = await generateScorecardWithLLM({
    interviewType: session.interview_type,
    roleTitle: session.role_title,
    language: session.language,
    hasCvOrJd,
    cvText,
    jdText,
    turns: qaPairs.map((q) => ({
      turnId: q.turnId,
      questionText: q.questionText,
      answerText: q.answerText,
      inputType: q.inputType,
    })),
  });

  // 4. Hitung skor agregat per dimensi
  const evalMap = new Map(
    llmResult.data.turn_evaluations.map((e) => [e.turn_id, e]),
  );

  let contentSum = 0;
  let fitSum = 0;
  let fitCount = 0;
  let deliverySum = 0;
  let deliveryCount = 0;

  const feedbackRows = qaPairs.map((pair) => {
    const evalItem = evalMap.get(pair.turnId);
    const contentScore = evalItem?.content_score ?? 70;
    const fitScore = hasCvOrJd ? (evalItem?.fit_score ?? 70) : null;

    contentSum += contentScore;
    if (fitScore !== null) {
      fitSum += fitScore;
      fitCount++;
    }

    const deliveryMetrics =
      pair.inputType === 'voice'
        ? computeTurnDeliveryMetrics(pair.answerText, pair.durationMs)
        : null;

    if (deliveryMetrics && hasDelivery) {
      deliverySum += deliveryMetrics.score;
      deliveryCount++;
    }

    return {
      turn_id: pair.turnId,
      content_score: contentScore,
      delivery_score: deliveryMetrics && hasDelivery ? deliveryMetrics.score : null,
      fit_score: fitScore,
      feedback:
        evalItem?.feedback ??
        'Jawaban sudah relevan, tambahkan contoh spesifik dengan hasil terukur.',
      improved_answer:
        evalItem?.improved_answer ??
        'Gunakan kerangka STAR dengan menjelaskan situasi, tindakan spesifikmu, dan dampak terukur [isi metrik].',
      metrics: {
        ...(deliveryMetrics
          ? {
              wpm: deliveryMetrics.wpm,
              filler_per_100w: deliveryMetrics.filler_per_100w,
              answer_sec: deliveryMetrics.answer_sec,
            }
          : {}),
        star_coverage: evalItem?.star_coverage ?? 'not_applicable',
      },
    };
  });

  const avgContent = Math.round((contentSum / qaPairs.length) * 100) / 100;
  const avgFit =
    hasCvOrJd && fitCount > 0
      ? Math.round((fitSum / fitCount) * 100) / 100
      : null;
  const avgDelivery =
    hasDelivery && deliveryCount > 0
      ? Math.round((deliverySum / deliveryCount) * 100) / 100
      : null;

  const overallScore =
    Math.round(
      (avgContent * weights.content +
        (avgDelivery ?? 0) * (weights.delivery ?? 0) +
        (avgFit ?? 0) * (weights.fit ?? 0)) *
        100,
    ) / 100;

  const confidenceNote =
    qaPairs.length < 3
      ? session.language === 'id'
        ? 'Sampel jawaban sedikit (< 3 jawaban); skor bersifat indikatif untuk latihan.'
        : 'Small sample size (< 3 answers); score is indicative for practice only.'
      : null;

  // 5. Simpan scorecard & turn_feedback
  const { data: scorecard, error: scErr } = await supabase
    .from('scorecards')
    .insert({
      session_id: sessionId,
      overall_score: overallScore,
      content_score: avgContent,
      delivery_score: avgDelivery,
      fit_score: avgFit,
      weights,
      summary: llmResult.data.summary,
      strengths: llmResult.data.strengths,
      improvements: llmResult.data.improvements,
      rubric_version: 'v1.0',
      model_name: llmResult.modelName,
      confidence_note: confidenceNote,
    })
    .select('*')
    .single();

  if (scErr || !scorecard) {
    throw new AppError(500, 'DB_ERROR', 'Gagal menyimpan Scorecard.');
  }

  const { data: savedFeedback, error: fbErr } = await supabase
    .from('turn_feedback')
    .insert(
      feedbackRows.map((row) => ({
        ...row,
        scorecard_id: scorecard.id,
      })),
    )
    .select('*');

  if (fbErr) {
    console.warn('[Scorecard] Gagal menyimpan turn_feedback:', fbErr.message);
  }

  // 6. Tandai sesi selesai & catat usage_events
  const endedAt = new Date();
  const startedAtMs = session.started_at
    ? new Date(session.started_at).getTime()
    : endedAt.getTime();
  const durationSec = Math.max(0, Math.round((endedAt.getTime() - startedAtMs) / 1000));

  await Promise.all([
    supabase
      .from('interview_sessions')
      .update({
        status: 'completed',
        ended_at: endedAt.toISOString(),
        duration_sec: durationSec,
        llm_tokens_in: (session.llm_tokens_in ?? 0) + llmResult.tokensIn,
        llm_tokens_out: (session.llm_tokens_out ?? 0) + llmResult.tokensOut,
        updated_at: endedAt.toISOString(),
      })
      .eq('id', sessionId),
    supabase.from('usage_events').insert([
      {
        session_id: sessionId,
        provider: 'llm',
        metric: 'tokens_in',
        quantity: llmResult.tokensIn,
      },
      {
        session_id: sessionId,
        provider: 'llm',
        metric: 'tokens_out',
        quantity: llmResult.tokensOut,
      },
    ]),
  ]);

  return { scorecard, turnFeedback: savedFeedback ?? [] };
}
