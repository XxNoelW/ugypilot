export type Caps = {
  analyses: number;
  analysesHard: number;
  questions: number;
  questionsHard: number;
  drafts: number;
  draftsHard: number;
};

export type UsageRow = { analyses: number; questions: number; drafts: number; storage_bytes: number };

function num(value: string | undefined, fallback: number): number {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function capsFromEnv(env: {
  USAGE_CAP_ANALYSES?: string;
  USAGE_HARD_ANALYSES?: string;
  USAGE_CAP_QUESTIONS?: string;
  USAGE_HARD_QUESTIONS?: string;
  USAGE_CAP_DRAFTS?: string;
  USAGE_HARD_DRAFTS?: string;
}): Caps {
  const analyses = num(env.USAGE_CAP_ANALYSES, 150);
  const questions = num(env.USAGE_CAP_QUESTIONS, 600);
  const drafts = num(env.USAGE_CAP_DRAFTS, 150);
  return {
    analyses,
    analysesHard: num(env.USAGE_HARD_ANALYSES, analyses * 2),
    questions,
    questionsHard: num(env.USAGE_HARD_QUESTIONS, questions * 2),
    drafts,
    draftsHard: num(env.USAGE_HARD_DRAFTS, drafts * 2),
  };
}

export function overHard(usage: UsageRow, caps: Caps, kind: "analyses" | "questions" | "drafts"): boolean {
  if (kind === "analyses") return usage.analyses >= caps.analysesHard;
  if (kind === "questions") return usage.questions >= caps.questionsHard;
  return usage.drafts >= caps.draftsHard;
}

export function overFair(usage: UsageRow, caps: Caps, kind: "analyses" | "questions" | "drafts"): boolean {
  if (kind === "analyses") return usage.analyses >= caps.analyses;
  if (kind === "questions") return usage.questions >= caps.questions;
  return usage.drafts >= caps.drafts;
}
