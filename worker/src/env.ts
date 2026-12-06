export interface Env {
  DB: D1Database;
  FILES?: R2Bucket;
  AI?: Ai;
  EMAIL?: { send(message: EmailMessageLike): Promise<void> };
  APP_ORIGIN: string;
  DEV?: string;
  /** "1" enables POST /api/auth/guest. Any other value leaves that route as 404. */
  TEST_MODE?: string;
  MOCK_AI?: string;
  MOCK_EMAIL?: string;
  IP_HASH_SALT?: string;
  TURNSTILE_SECRET?: string;
  TURNSTILE_SITE_KEY?: string;
  EMAIL_HTTP_URL?: string;
  EMAIL_HTTP_TOKEN?: string;
  EMAIL_FROM?: string;
  AI_TEXT_MODEL?: string;
  AI_TEXT_MODEL_FAST?: string;
  AI_VISION_MODEL?: string;
  USAGE_CAP_ANALYSES?: string;
  USAGE_HARD_ANALYSES?: string;
  USAGE_CAP_QUESTIONS?: string;
  USAGE_HARD_QUESTIONS?: string;
  USAGE_CAP_DRAFTS?: string;
  USAGE_HARD_DRAFTS?: string;
  RP_ID?: string;
  RP_NAME?: string;
}

export type EmailMessageLike = { from: string; to: string; raw: string };

export const ALLOWED_ORIGIN = "https://xxnoelw.github.io";

export const TEXT_MODEL = "@cf/meta/llama-3.3-70b-instruct-fp8-fast";
export const FAST_MODEL = "@cf/meta/llama-3.1-8b-instruct-fast";
export const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";
